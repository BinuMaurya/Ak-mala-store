// Run: node --experimental-strip-types --test src/server/security.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  DELIVERY_OTP_MAX_ATTEMPTS,
  checkDeliveryOtp,
  checkOwnerMfaSession,
  checkReviewEligibility,
  decodeJwtPayload,
  generateDeliveryOtp,
  hashDeliveryOtp,
  isGenericOrderStatus,
  isUuid,
  parseAdminEmails,
  resolveDeliveryOtpSecret
} from './security.ts';

const SECRET = 'x'.repeat(32);
const ORDER_ID = '7d4c2b1a-0e9f-4a3b-8c2d-1f2e3d4c5b6a';
const NOW = Date.parse('2026-12-28T10:00:00.000Z');
const future = new Date(NOW + 5 * 60 * 1000).toISOString();
const past = new Date(NOW - 1000).toISOString();

function otpInput(overrides: Partial<Parameters<typeof checkDeliveryOtp>[0]> = {}) {
  return {
    secret: SECRET,
    orderId: ORDER_ID,
    otp: '123456',
    storedHash: hashDeliveryOtp(SECRET, ORDER_ID, '123456'),
    expiresAt: future,
    attempts: 0,
    now: NOW,
    ...overrides
  };
}

// ---- Delivery OTP secret: fail closed ----
test('OTP secret: no literal fallback, throws when nothing is configured', () => {
  assert.throws(() => resolveDeliveryOtpSecret({}), /not configured/);
  assert.throws(() => resolveDeliveryOtpSecret({ DELIVERY_OTP_SECRET: '   ' }), /not configured/);
  assert.throws(() => resolveDeliveryOtpSecret({ DELIVERY_OTP_SECRET: 'short' }), /not configured/);
});

test('OTP secret: prefers DELIVERY_OTP_SECRET, then Supabase secret keys', () => {
  assert.equal(resolveDeliveryOtpSecret({ DELIVERY_OTP_SECRET: 'a'.repeat(20), SUPABASE_SECRET_KEY: 'b'.repeat(20) }), 'a'.repeat(20));
  assert.equal(resolveDeliveryOtpSecret({ SUPABASE_SECRET_KEY: 'b'.repeat(20) }), 'b'.repeat(20));
  assert.equal(resolveDeliveryOtpSecret({ SUPABASE_SERVICE_ROLE_KEY: 'c'.repeat(20) }), 'c'.repeat(20));
});

test('OTP generation: six digits, zero-padded range', () => {
  for (let i = 0; i < 200; i += 1) assert.match(generateDeliveryOtp(), /^\d{6}$/);
});

test('OTP hash is bound to the order id (same code, other order fails)', () => {
  assert.notEqual(hashDeliveryOtp(SECRET, ORDER_ID, '123456'), hashDeliveryOtp(SECRET, 'other', '123456'));
});

// ---- Delivery OTP verification ----
test('OTP: correct code within expiry verifies', () => {
  assert.deepEqual(checkDeliveryOtp(otpInput()), { ok: true });
});

test('OTP: wrong code is a mismatch', () => {
  assert.deepEqual(checkDeliveryOtp(otpInput({ otp: '654321' })), { ok: false, code: 'mismatch' });
});

test('OTP: malformed input is rejected without counting as a comparison', () => {
  assert.deepEqual(checkDeliveryOtp(otpInput({ otp: '12ab56' })), { ok: false, code: 'invalid_format' });
  assert.deepEqual(checkDeliveryOtp(otpInput({ otp: '' })), { ok: false, code: 'invalid_format' });
});

test('OTP: expired code is rejected even if the digits are correct', () => {
  assert.deepEqual(checkDeliveryOtp(otpInput({ expiresAt: past })), { ok: false, code: 'expired' });
  assert.deepEqual(checkDeliveryOtp(otpInput({ expiresAt: null })), { ok: false, code: 'expired' });
  assert.deepEqual(checkDeliveryOtp(otpInput({ expiresAt: 'not-a-date' })), { ok: false, code: 'expired' });
});

test('OTP: no stored hash means no active OTP', () => {
  assert.deepEqual(checkDeliveryOtp(otpInput({ storedHash: null })), { ok: false, code: 'no_active_otp' });
});

test('OTP: locked after the maximum number of attempts, even with the correct code', () => {
  assert.equal(DELIVERY_OTP_MAX_ATTEMPTS, 5);
  assert.deepEqual(checkDeliveryOtp(otpInput({ attempts: 4 })), { ok: true });
  assert.deepEqual(
    checkDeliveryOtp(otpInput({ attempts: DELIVERY_OTP_MAX_ATTEMPTS })),
    { ok: false, code: 'locked' }
  );
  assert.deepEqual(
    checkDeliveryOtp(otpInput({ attempts: DELIVERY_OTP_MAX_ATTEMPTS, otp: '000000' })),
    { ok: false, code: 'locked' }
  );
});

test('OTP: brute force across all 5 attempts is cut off before the 6th guess', () => {
  let attempts = 0;
  let lockedAt = -1;
  for (let guess = 0; guess < 50; guess += 1) {
    const otp = String(guess).padStart(6, '0');
    const verdict = checkDeliveryOtp(otpInput({ otp: otp === '123456' ? '000001' : otp, attempts }));
    if (!verdict.ok && verdict.code === 'locked') {
      lockedAt = guess;
      break;
    }
    attempts += 1; // every real comparison is counted by the server
  }
  assert.equal(attempts, DELIVERY_OTP_MAX_ATTEMPTS);
  assert.equal(lockedAt, DELIVERY_OTP_MAX_ATTEMPTS);
});

// ---- Owner MFA session ----
function jwt(claims: Record<string, unknown>): string {
  const enc = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${enc({ alg: 'HS256' })}.${enc(claims)}.sig`;
}

test('JWT payload decodes base64url claims and rejects malformed tokens', () => {
  assert.equal(decodeJwtPayload(jwt({ aal: 'aal2' }))?.aal, 'aal2');
  assert.equal(decodeJwtPayload('abc'), null);
  assert.equal(decodeJwtPayload('a.!!!.c'), null);
});

const OWNER = 'owner@example.com';
const ALLOW = parseAdminEmails(` ${OWNER.toUpperCase()} , other@example.com `);
const TOTP_AAL2 = { aal: 'aal2', amr: [{ method: 'otp' }, { method: 'totp' }] };

test('owner: AAL2 + TOTP + allow-listed email is authorized', () => {
  assert.deepEqual(checkOwnerMfaSession(TOTP_AAL2, OWNER, ALLOW), { ok: true });
});

test('owner: AAL1 (email OTP only) is refused even for the owner email', () => {
  const verdict = checkOwnerMfaSession({ aal: 'aal1', amr: [{ method: 'otp' }] }, OWNER, ALLOW);
  assert.equal(verdict.ok, false);
  assert.match((verdict as { message: string }).message, /Authenticator-app verification is required/);
});

test('owner: AAL2 without a TOTP factor is refused (phone-only MFA does not satisfy the policy)', () => {
  const verdict = checkOwnerMfaSession({ aal: 'aal2', amr: [{ method: 'otp' }, { method: 'sms' }] }, OWNER, ALLOW);
  assert.equal(verdict.ok, false);
});

test('owner: a non-owner email is refused even with AAL2 + TOTP', () => {
  assert.equal(checkOwnerMfaSession(TOTP_AAL2, 'customer@example.com', ALLOW).ok, false);
  assert.equal(checkOwnerMfaSession(TOTP_AAL2, undefined, ALLOW).ok, false);
});

test('owner: refused when ADMIN_EMAILS is empty (fail closed)', () => {
  assert.equal(checkOwnerMfaSession(TOTP_AAL2, OWNER, []).ok, false);
});

test('owner: missing or unreadable token claims are refused', () => {
  assert.equal(checkOwnerMfaSession(null, OWNER, ALLOW).ok, false);
});

// ---- Order status rules ----
test('generic status endpoint may never set delivered or out_for_delivery', () => {
  assert.equal(isGenericOrderStatus('delivered'), false);
  assert.equal(isGenericOrderStatus('out_for_delivery'), false);
  assert.equal(isGenericOrderStatus('shipped'), true);
  assert.equal(isGenericOrderStatus('refunded'), false);
  assert.equal(isGenericOrderStatus(undefined), false);
});

test('isUuid accepts only canonical UUIDs', () => {
  assert.equal(isUuid(ORDER_ID), true);
  assert.equal(isUuid("1' or '1'='1"), false);
  assert.equal(isUuid(crypto.randomUUID()), true);
});

// ---- Review eligibility ----
test('reviews: delivered + paid is eligible', () => {
  assert.deepEqual(
    checkReviewEligibility({ order_status: 'delivered', payment_status: 'paid', payment_method: 'upi' }),
    { ok: true }
  );
});

test('reviews: delivered COD is eligible', () => {
  assert.deepEqual(
    checkReviewEligibility({ order_status: 'delivered', payment_status: 'pending', payment_method: 'cod' }),
    { ok: true }
  );
});

test('reviews: paid but not yet delivered is refused', () => {
  assert.equal(checkReviewEligibility({ order_status: 'out_for_delivery', payment_status: 'paid', payment_method: 'card' }).ok, false);
  assert.equal(checkReviewEligibility({ order_status: 'confirmed', payment_status: 'paid', payment_method: 'card' }).ok, false);
});

test('reviews: COD delivered-less order is refused', () => {
  assert.equal(checkReviewEligibility({ order_status: 'confirmed', payment_status: 'pending', payment_method: 'cod' }).ok, false);
});

test('reviews: delivered but unpaid online order is refused', () => {
  assert.equal(
    checkReviewEligibility({ order_status: 'delivered', payment_status: 'pending_verification', payment_method: 'upi_qr (UTR: X)' }).ok,
    false
  );
});

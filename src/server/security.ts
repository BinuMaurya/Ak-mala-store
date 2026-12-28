// Dependency-free security rules shared by server.ts and the unit tests.
// Keep this file free of imports from express, supabase or any other package so that
// `node --experimental-strip-types --test` can exercise it directly.
import crypto from 'node:crypto';

export const DELIVERY_OTP_MAX_ATTEMPTS = 5;
export const DELIVERY_OTP_TTL_MS = 10 * 60 * 1000;
const MIN_SECRET_LENGTH = 16;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class AdminAuthError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export class DatabaseConflictError extends Error {}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

export function parseAdminEmails(raw: string | undefined): string[] {
  return (raw || '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

// ---------- Delivery OTP ----------

/**
 * Returns the HMAC key for delivery OTPs. Fails closed: there is no literal fallback.
 * Preference: a dedicated DELIVERY_OTP_SECRET, then the server-only Supabase secret keys.
 */
export function resolveDeliveryOtpSecret(env: Record<string, string | undefined>): string {
  const candidates = [env.DELIVERY_OTP_SECRET, env.SUPABASE_SECRET_KEY, env.SUPABASE_SERVICE_ROLE_KEY];
  for (const candidate of candidates) {
    const value = typeof candidate === 'string' ? candidate.trim() : '';
    if (value.length >= MIN_SECRET_LENGTH) return value;
  }
  throw new Error('Delivery OTP secret is not configured. Delivery verification is disabled until it is set.');
}

export function generateDeliveryOtp(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function hashDeliveryOtp(secret: string, orderId: string, otp: string): string {
  return crypto.createHmac('sha256', secret).update(`${orderId}:${otp}`).digest('hex');
}

export type DeliveryOtpVerdict =
  | { ok: true }
  | { ok: false; code: 'invalid_format' | 'no_active_otp' | 'expired' | 'locked' | 'mismatch' };

export function checkDeliveryOtp(input: {
  secret: string;
  orderId: string;
  otp: string;
  storedHash: string | null;
  expiresAt: string | null;
  attempts: number;
  now: number;
}): DeliveryOtpVerdict {
  if (!/^\d{6}$/.test(input.otp)) return { ok: false, code: 'invalid_format' };
  if (!input.storedHash) return { ok: false, code: 'no_active_otp' };
  const expiresAt = input.expiresAt ? Date.parse(input.expiresAt) : NaN;
  if (!Number.isFinite(expiresAt) || expiresAt <= input.now) return { ok: false, code: 'expired' };
  if (input.attempts >= DELIVERY_OTP_MAX_ATTEMPTS) return { ok: false, code: 'locked' };

  const submitted = Buffer.from(hashDeliveryOtp(input.secret, input.orderId, input.otp), 'hex');
  const stored = Buffer.from(input.storedHash, 'hex');
  const matches = submitted.length === stored.length && crypto.timingSafeEqual(submitted, stored);
  return matches ? { ok: true } : { ok: false, code: 'mismatch' };
}

// ---------- Owner session (Supabase JWT with mandatory TOTP) ----------

export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const json = Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    const payload = JSON.parse(json) as unknown;
    return payload && typeof payload === 'object' && !Array.isArray(payload) ? (payload as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export type OwnerSessionVerdict =
  | { ok: true }
  | { ok: false; status: 403; message: string };

/**
 * Call only after the token has been validated by Supabase (/auth/v1/user).
 * Requires: an allow-listed owner email AND an AAL2 session produced by a TOTP factor.
 */
export function checkOwnerMfaSession(
  payload: Record<string, unknown> | null,
  email: string | undefined,
  adminEmails: string[]
): OwnerSessionVerdict {
  if (adminEmails.length === 0) {
    return { ok: false, status: 403, message: 'Owner access is not configured.' };
  }
  if (!email || !adminEmails.includes(email.toLowerCase())) {
    return { ok: false, status: 403, message: 'This account is not authorized to access owner data.' };
  }
  if (!payload || payload.aal !== 'aal2') {
    return { ok: false, status: 403, message: 'Authenticator-app verification is required for owner access.' };
  }
  const methods = Array.isArray(payload.amr)
    ? payload.amr.map((entry) => (entry && typeof entry === 'object' ? (entry as { method?: unknown }).method : undefined))
    : [];
  if (!methods.includes('totp')) {
    return { ok: false, status: 403, message: 'Owner access requires a code from your authenticator app.' };
  }
  return { ok: true };
}

// ---------- Order status rules ----------

/** Statuses the generic admin status endpoint may set. 'delivered' and 'out_for_delivery' have their own guarded flows. */
export const GENERIC_ORDER_STATUSES = ['confirmed', 'packed', 'shipped'] as const;

export function isGenericOrderStatus(value: unknown): value is (typeof GENERIC_ORDER_STATUSES)[number] {
  return typeof value === 'string' && (GENERIC_ORDER_STATUSES as readonly string[]).includes(value);
}

// ---------- Review eligibility ----------

export function checkReviewEligibility(order: {
  order_status: string | null;
  payment_status: string | null;
  payment_method: string | null;
}): { ok: true } | { ok: false; message: string } {
  if (order.order_status !== 'delivered') {
    return { ok: false, message: 'Reviews open after your order is delivered.' };
  }
  if (order.payment_status !== 'paid' && order.payment_method !== 'cod') {
    return { ok: false, message: 'Only confirmed purchases can be reviewed.' };
  }
  return { ok: true };
}

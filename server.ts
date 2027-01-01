import {withPrices,validProductPrices} from './src/data/sizePricing.js';
import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { GoogleGenAI } from '@google/genai';
import { products } from './src/data/products.js';
import type { StoreContent } from './src/types/index.js';

const app = express();
const port = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const freeDeliveryThreshold = 200;
const deliveryFee = 60;
const festivalCouponCode = 'FEST15';
const festivalDiscountPercent = 15;
const maxCartItems = 50;

class GatewayError extends Error {}
class ReviewVerificationError extends Error {}
class CustomerAuthError extends Error {}

interface CartLineInput {
  productId: string;
  selectedSize: string;
  quantity: number;
}

interface PaymentQuote {
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  total: number;
}

interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  notes: Record<string, string>;
}

interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  method: 'upi' | 'card' | 'netbanking' | 'wallet';
}

interface ShippingAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
}

interface CheckoutCustomer {
  name: string;
  phone: string;
  email: string | null;
  address: ShippingAddress;
}

interface StoredOrder {
  id: string;
  customer_user_id: string | null;
  order_number: string;
  razorpay_order_id: string | null;
  visitor_id: string | null;
  customer_name: string;
  phone: string;
  email: string | null;
  shipping_address: ShippingAddress;
  items: Array<{
    productId: string;
    productName: string;
    selectedSize: string;
    quantity: number;
    pricePerUnit: number;
  }>;
  subtotal: number;
  discount: number;
  delivery_charge: number;
  total: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  delivery_otp_hash: string | null;
  delivery_otp_expires_at: string | null;
  delivery_otp_attempts: number;
  created_at: string;
}

interface StoredReview {
  id: string;
  product_id: string;
  author: string;
  city: string;
  rating: number;
  title: string;
  comment: string;
  photo_url: string | null;
  photo_urls?: string[] | null;
  verified_purchase: boolean;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

interface StoredReviewSummary {
  product_id: string;
  average_rating: number;
  review_count: number;
}

interface OfferConfig {
  enabled: boolean;
  code: string;
  discountPercent: number;
  minOrder: number;
  startDate: string;
  endDate: string;
  freeDeliveryThreshold: number;
}

app.use(express.json({ limit: '4mb' }));

const trackingAttempts = new Map<string, { count: number; resetAt: number }>();
const trackingAttemptLimit = 10;
const trackingAttemptWindowMs = 15 * 60 * 1000;
const reviewAttempts = new Map<string, { count: number; resetAt: number }>();

// ==================== SYSTEM STATUS ====================
app.get('/api/plugins/status', (_request: Request, response: Response) => {
  response.json({
    gemini: Boolean(process.env.GEMINI_API_KEY),
    supabase: Boolean(
      process.env.SUPABASE_URL &&
      (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY) &&
      (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)
    ),
    razorpay: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
  });
});

// Safe connectivity check: never returns database credentials or response payloads.
app.get('/api/health/database', async (_request: Request, response: Response) => {
  try {
    const { url, serviceRoleKey } = getSupabaseCredentials();
    const parsedUrl = new URL(url);
    const expectedHost = 'uwkyutbjnhqxfphpxbuv.supabase.co';
    const result = await fetch(`${url}/rest/v1/store_content?select=id&limit=1`, {
      headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` },
      signal: AbortSignal.timeout(10000)
    });
    response.status(result.ok ? 200 : 503).json({
      configured: true,
      reachable: result.ok,
      httpStatus: result.status,
      projectHostMatches: parsedUrl.hostname === expectedHost,
      issue: result.ok ? null : result.status === 401 || result.status === 403
        ? 'Database API rejected the server credential.'
        : result.status === 404
          ? 'Database API is reachable, but the store_content resource was not found.'
          : 'Database API returned an unsuccessful response.'
    });
  } catch (error) {
    const cause = error instanceof Error && 'cause' in error
      ? (error as Error & { cause?: unknown }).cause
      : undefined;
    const causeCode = cause && typeof cause === 'object' && 'code' in cause
      ? String((cause as { code?: unknown }).code).slice(0, 80)
      : undefined;
    response.status(503).json({
      configured: Boolean(process.env.SUPABASE_URL && (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)),
      reachable: false,
      projectHostMatches: (() => {
        try { return new URL(process.env.SUPABASE_URL || '').hostname === 'uwkyutbjnhqxfphpxbuv.supabase.co'; }
        catch { return false; }
      })(),
      networkErrorName: error instanceof Error ? error.name : 'UnknownError',
      networkErrorCode: causeCode || null
    });
  }
});

// ==================== STORE ASSISTANT ====================
app.post('/api/assistant/chat', async (request: Request, response: Response) => {
  response.setHeader('Cache-Control', 'no-store');
  const messages = request.body?.messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 10) {
    response.status(400).json({ error: 'Please send a valid chat message.' });
    return;
  }
  const safeMessages: Array<{ role: 'user' | 'assistant'; text: string }> = [];
  for (const message of messages) {
    if (
      !message ||
      (message.role !== 'user' && message.role !== 'assistant') ||
      typeof message.text !== 'string' ||
      !message.text.trim() ||
      message.text.length > 1000
    ) {
      response.status(400).json({ error: 'Invalid chat message.' });
      return;
    }
    safeMessages.push({ role: message.role, text: message.text.trim() });
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    response.status(503).json({ error: 'Store assistant is not configured on this deployment.' });
    return;
  }
  try {
    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.models.generateContent({
      model: 'gemini-flash-latest',
      contents: safeMessages.map((message) => ({
        role: message.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: message.text }]
      })),
      config: {
        systemInstruction: [
          "You are AK MALA Store's helpful shopping assistant.",
          'Reply in simple Hindi or Hinglish, matching the customer language.',
          'Help with mala selection, colors, designs, product descriptions, store offers, delivery, and order questions.',
          'Only make claims supported by information in the conversation. Never invent product materials, stock, discounts, delivery dates, reviews, or guarantees.',
          'If you do not know something, say so and direct the customer to store support.',
          'Never ask for payment credentials, passwords, or OTPs.'
        ].join(' ')
      }
    });
    const reply = result.text?.trim();
    if (!reply) {
      response.status(502).json({ error: 'Assistant returned an empty reply. Please try again.' });
      return;
    }
    response.status(200).json({ reply });
  } catch {
    response.status(502).json({
      error: 'Gemini service did not return a response. Please check the API configuration and try again.'
    });
  }
});

// ==================== SUPABASE HELPERS ====================
function getSupabaseCredentials() {
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey || !serviceRoleKey) {
    throw new Error('Supabase is not configured.');
  }
  return { url: url.replace(/\/$/, ''), anonKey, serviceRoleKey };
}

async function supabaseRequest<T>(
  tablePath: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  body?: unknown,
  prefer?: string
): Promise<T> {
  const { url, serviceRoleKey } = getSupabaseCredentials();
  let result: globalThis.Response;
  try {
    result = await fetch(`${url}/rest/v1/${tablePath}`, {
      method,
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(prefer ? { Prefer: prefer } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(10000)
    });
  } catch (error) {
    const cause = error instanceof Error && 'cause' in error
      ? (error as Error & { cause?: unknown }).cause
      : undefined;
    const causeCode = cause && typeof cause === 'object' && 'code' in cause
      ? String((cause as { code?: unknown }).code).slice(0, 80)
      : undefined;
    console.error('Supabase network request failed:', {
      errorName: error instanceof Error ? error.name : 'UnknownError',
      causeName: cause instanceof Error ? cause.name : undefined,
      causeCode
    });
    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new GatewayError('Database is taking too long to respond. Please try again in a moment.');
    }
    throw new GatewayError('Could not reach the database. Please try again.');
  }

  if (!result.ok) {
    const details = await result.text();
    console.error('Supabase request failed:', result.status, details);
    throw new GatewayError('Database operation failed.');
  }
  const responseText = await result.text();
  if (!responseText) return undefined as T;
  try {
    return JSON.parse(responseText) as T;
  } catch {
    return undefined as T;
  }
}

// ==================== ADMIN AUTH ====================
async function requireAdmin(request: Request): Promise<void> {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    throw new Error('Please sign in with the authorized owner account and complete authenticator verification.');
  }

  const accessToken = authorization.slice('Bearer '.length).trim();
  if (!accessToken || accessToken.length > 8192) {
    throw new Error('Your owner session is invalid. Please sign in again.');
  }

  const { url, anonKey } = getSupabaseCredentials();
  const authClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });

  // Supabase validates this JWT and resolves its current assurance level.
  // Never trust an unverified JWT payload or a browser-supplied AAL value.
  const { data: assurance, error: assuranceError } =
    await authClient.auth.mfa.getAuthenticatorAssuranceLevel(accessToken);
  if (assuranceError || !assurance || assurance.currentLevel !== 'aal2') {
    throw new Error('Authenticator App verification is required before opening the owner dashboard.');
  }

  const adminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  if (adminEmails.length === 0) {
    throw new Error('Owner access is not configured.');
  }

  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: authorization },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error('Your owner sign-in has expired. Please sign in again.');
  const authenticatedUser = (await response.json()) as { email?: string };
  if (!authenticatedUser.email || !adminEmails.includes(authenticatedUser.email.toLowerCase())) {
    throw new Error('This account is not authorized to access owner data.');
  }
}


async function getCustomerUserId(request: Request, optional = false): Promise<string | null> {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    if (optional) return null;
    throw new CustomerAuthError('Sign in to access your customer account.');
  }
  const { url, anonKey } = getSupabaseCredentials();
  let response: globalThis.Response;
  try {
    response = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: authorization },
      signal: AbortSignal.timeout(10000)
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new GatewayError('Customer account verification timed out. Please try COD again.');
    }
    throw new GatewayError('Could not verify the customer account. Please try again.');
  }
  if (!response.ok) throw new CustomerAuthError('Your customer sign-in has expired. Please sign in again.');
  const authenticatedUser = (await response.json()) as { id?: string };
  if (!authenticatedUser.id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(authenticatedUser.id)) {
    throw new CustomerAuthError('The signed-in customer account is invalid.');
  }
  return authenticatedUser.id;
}

// ==================== RAZORPAY HELPERS ====================
function getRazorpayCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error('Payment gateway is not configured.');
  }
  return { keyId, keySecret };
}

async function razorpayRequest<T>(
  endpoint: string,
  method: 'GET' | 'POST',
  body?: Record<string, unknown>
): Promise<T> {
  const { keyId, keySecret } = getRazorpayCredentials();
  let response: globalThis.Response;
  try {
    response = await fetch(`https://api.razorpay.com/v1${endpoint}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
  } catch {
    throw new GatewayError('Could not reach Razorpay.');
  }

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => ({}))) as { error?: { description?: string } };
    throw new GatewayError(errorBody.error?.description || 'Razorpay request failed.');
  }
  return (await response.json()) as T;
}

// ==================== VALIDATION & PARSING HELPERS ====================
function getRequestBody(request: Request): Record<string, unknown> {
  if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) {
    throw new Error('Invalid request body.');
  }
  return request.body as Record<string, unknown>;
}

function parseCartLines(input: unknown): CartLineInput[] {
  if (!Array.isArray(input) || input.length === 0 || input.length > maxCartItems) {
    throw new Error('Your cart is empty or contains too many items.');
  }
  return input.map((line: unknown) => {
    if (!line || typeof line !== 'object') throw new Error('Invalid cart item.');
    const item = line as Record<string, unknown>;
    const { productId, selectedSize, quantity } = item;
    if (
      typeof productId !== 'string' ||
      typeof selectedSize !== 'string' ||
      !Number.isInteger(quantity) ||
      (quantity as number) < 1 ||
      (quantity as number) > 50
    ) {
      throw new Error('Invalid cart item details.');
    }
    return { productId, selectedSize, quantity: quantity as number };
  });
}

function parseCheckoutCustomer(input: unknown): CheckoutCustomer {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Please provide your delivery details.');
  }
  const customer = input as Record<string, unknown>;
  const address = customer.address;
  if (!address || typeof address !== 'object' || Array.isArray(address)) {
    throw new Error('Please provide your complete delivery address.');
  }
  const shippingAddress = address as Record<string, unknown>;
  const name = customer.name;
  const phone = customer.phone;
  const email = customer.email;
  const line1 = shippingAddress.line1;
  const line2 = shippingAddress.line2;
  const city = shippingAddress.city;
  const state = shippingAddress.state;
  const pincode = shippingAddress.pincode;
  if (
    typeof name !== 'string' || !name.trim() || name.length > 120 ||
    typeof phone !== 'string' || !/^\+?\d[\d\s()-]{8,}\d$/.test(phone) ||
    typeof line1 !== 'string' || !line1.trim() || line1.length > 300 ||
    (line2 !== undefined && (typeof line2 !== 'string' || line2.length > 200)) ||
    typeof city !== 'string' || !city.trim() || city.length > 100 ||
    typeof state !== 'string' || !state.trim() || state.length > 100 ||
    typeof pincode !== 'string' || !/^\d{6}$/.test(pincode)
  ) {
    throw new Error('Please provide a valid name, phone number, and delivery address.');
  }
  return {
    name: name.trim(),
    phone: phone.trim(),
    email: typeof email === 'string' ? email.trim() : null,
    address: {
      line1: line1.trim(),
      ...(typeof line2 === 'string' && line2.trim() ? { line2: line2.trim() } : {}),
      city: city.trim(),
      state: state.trim(),
      pincode
    }
  };
}

function parseVisitorId(input: unknown): string | null {
  if (input === null || input === undefined || input === '') return null;
  if (typeof input !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input)) {
    throw new Error('Invalid visitor identifier.');
  }
  return input;
}

async function getOfferConfig(): Promise<OfferConfig> {
  const rows = await supabaseRequest<Array<{ content: StoreContent }>>(
    'store_content?id=eq.main&select=content',
    'GET'
  );
  const assets = rows[0]?.content?.siteAssets;
  const configuredDiscount = assets?.offerDiscountPercent;
  const configuredMinimum = assets?.offerMinOrder;
  const configuredDeliveryMinimum = assets?.freeDeliveryThreshold;
  return {
    enabled: assets?.offerEnabled === undefined || assets.offerEnabled === true,
    code: typeof assets?.offerCode === 'string' && assets.offerCode.trim() ? assets.offerCode.trim() : festivalCouponCode,
    discountPercent: typeof configuredDiscount === 'number' && Number.isFinite(configuredDiscount) && configuredDiscount >= 1 && configuredDiscount <= 90
      ? configuredDiscount
      : festivalDiscountPercent,
    minOrder: typeof configuredMinimum === 'number' && Number.isSafeInteger(configuredMinimum) && configuredMinimum >= 0
      ? configuredMinimum
      : 0,
    startDate: typeof assets?.offerStartDate === 'string' ? assets.offerStartDate : '',
    endDate: typeof assets?.offerEndDate === 'string' ? assets.offerEndDate : '',
    freeDeliveryThreshold
  };
}

function isOfferConfigActive(offer: OfferConfig): boolean {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  return offer.enabled && (!offer.startDate || today >= offer.startDate) && (!offer.endDate || today <= offer.endDate);
}

async function getProductCatalog(): Promise<StoreContent['products']> {
  const rows = await supabaseRequest<Array<{ content: StoreContent }>>(
    'store_content?id=eq.main&select=content',
    'GET'
  );
  const storedProducts = rows[0]?.content?.products;
  return (Array.isArray(storedProducts) ? storedProducts : products).map(withPrices);
}

async function createPaymentQuote(
  cartLines: CartLineInput[],
  couponCode: unknown,
  catalog: StoreContent['products']
): Promise<PaymentQuote> {
  const requestedQuantity = new Map<string, number>();
  for (const line of cartLines) {
    requestedQuantity.set(line.productId, (requestedQuantity.get(line.productId) || 0) + line.quantity);
  }
  for (const [productId, quantity] of requestedQuantity) {
    const product = catalog.find((candidate) => candidate.id === productId);
    if (!product || !product.inStock || (typeof product.stockQuantity === 'number' && quantity > product.stockQuantity)) {
      throw new Error('A cart item is unavailable or the requested quantity exceeds current stock.');
    }
  }

  const subtotal = cartLines.reduce((total, line) => {
    const product = catalog.find((candidate) => candidate.id === line.productId);
    if (!product || !product.inStock) {
      throw new Error('A cart item is unavailable for payment.');
    }
    const size = product.availableSizes.find((option) => option.size === line.selectedSize);
    if (!size) throw new Error('A selected product size is invalid.');
    return total + (product.price + size.extraPrice) * line.quantity;
  }, 0);

  const offer = await getOfferConfig();
  const normalizedCode = typeof couponCode === 'string' ? couponCode.trim().toUpperCase() : '';
  const couponApplied = Boolean(normalizedCode);
  if (couponApplied && (
    !isOfferConfigActive(offer) ||
    normalizedCode !== offer.code.toUpperCase() ||
    subtotal < offer.minOrder
  )) {
    throw new Error('This coupon is invalid, inactive, or the minimum order is not met.');
  }

  const discount = couponApplied ? Math.round(subtotal * (offer.discountPercent / 100)) : 0;
  const deliveryCharge = subtotal >= offer.freeDeliveryThreshold ? 0 : deliveryFee;
  const total = Math.max(0, subtotal - discount + deliveryCharge);
  if (!Number.isSafeInteger(total) || total < 1) throw new Error('The payment amount is invalid.');
  return { subtotal, discount, deliveryCharge, total };
}

async function createStoredOrderFields(
  cartLines: CartLineInput[],
  customer: CheckoutCustomer,
  couponCode: unknown,
  visitorId: string | null,
  customerUserId: string | null
): Promise<{
  customer_user_id: string | null;
  visitor_id: string | null;
  customer_name: string;
  phone: string;
  email: string | null;
  shipping_address: ShippingAddress;
  items: Array<{ productId: string; productName: string; selectedSize: string; quantity: number; pricePerUnit: number }>;
  subtotal: number;
  discount: number;
  delivery_charge: number;
  total: number;
}> {
  const catalog = await getProductCatalog();
  const quote = await createPaymentQuote(cartLines, couponCode, catalog);
  const items = cartLines.map((line) => {
    const product = catalog.find((candidate) => candidate.id === line.productId);
    const size = product?.availableSizes.find((option) => option.size === line.selectedSize);
    if (!product || !size) throw new Error('A cart item is unavailable.');
    return {
      productId: product.id,
      productName: product.name,
      selectedSize: size.size,
      quantity: line.quantity,
      pricePerUnit: product.price + size.extraPrice
    };
  });
  return {
    customer_user_id: customerUserId,
    visitor_id: visitorId,
    customer_name: customer.name,
    phone: customer.phone,
    email: customer.email,
    shipping_address: customer.address,
    items,
    subtotal: quote.subtotal,
    discount: quote.discount,
    delivery_charge: quote.deliveryCharge,
    total: quote.total
  };
}

function createOrderNumber(): string {
  return `AKM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

// ==================== TWILIO & DELIVERY OTP ====================
function normalizePhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const international = digits.length === 10 ? `91${digits}` : digits;
  if (international.length < 11 || international.length > 15) {
    throw new Error('Enter a valid phone number.');
  }
  return `+${international}`;
}

function getTwilioCredentials() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_FROM_NUMBER;
  if (!accountSid || !authToken || !fromNumber) {
    throw new Error('Delivery SMS is not configured.');
  }
  return { accountSid, authToken, fromNumber };
}

async function sendDeliveryOtp(phone: string, orderNumber: string, otp: string): Promise<void> {
  const { accountSid, authToken, fromNumber } = getTwilioCredentials();
  const body = new URLSearchParams({
    To: normalizePhoneNumber(phone),
    From: fromNumber,
    Body: `Your AK MALA delivery verification code for order ${orderNumber} is ${otp}. It expires in 10 minutes.`
  });
  const result = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body
  });
  if (!result.ok) {
    throw new GatewayError('Twilio could not send the delivery code.');
  }
}

function hashDeliveryOtp(orderId: string, otp: string): string {
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || 'secret';
  return crypto.createHmac('sha256', secret).update(`${orderId}:${otp}`).digest('hex');
}

async function sendAndStoreDeliveryOtp(order: StoredOrder): Promise<StoredOrder> {
  const otp = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const updated = await supabaseRequest<StoredOrder[]>(
    `orders?id=eq.${encodeURIComponent(order.id)}&select=*`,
    'PATCH',
    {
      order_status: 'out_for_delivery',
      delivery_otp_hash: hashDeliveryOtp(order.id, otp),
      delivery_otp_expires_at: expiresAt,
      delivery_otp_attempts: 0
    },
    'return=representation'
  );
  if (updated.length === 0) throw new Error('Order not found.');
  await sendDeliveryOtp(order.phone, order.order_number, otp);
  return updated[0];
}

function isDeliveryOtpValid(orderId: string, otp: string, expectedHash: string): boolean {
  const submittedHash = Buffer.from(hashDeliveryOtp(orderId, otp), 'hex');
  const storedHash = Buffer.from(expectedHash, 'hex');
  return submittedHash.length === storedHash.length && crypto.timingSafeEqual(submittedHash, storedHash);
}

function withoutDeliveryOtp(order: StoredOrder) {
  const { delivery_otp_hash: _h, delivery_otp_expires_at: _e, delivery_otp_attempts: _a, ...safe } = order;
  return safe;
}

// ==================== GEMINI ASSISTANT ====================
const productSuggestionIntent = /\b(image|images|photo|photos|picture|pictures|show|display|recommend|suggest|product|products|mala|malas|garland|garlands|flowers?|dikhao|dikhaiye|dikhaye|tasveer|tasveerein|chahiye)\b|फोटो|तस्वीर|माला|हार|दिखाओ|दिखाइए|चाहिए/i;

function getSuggestedProducts(query: string) {
  return products.filter(p => p.inStock).slice(0, 3).map(p => ({
    id: p.id, name: p.name, image: p.image, price: p.price, category: p.category
  }));
}

app.post('/api/assistant/chat', async (request: Request, response: Response) => {
  try {
    const body = request.body as { messages?: any[]; context?: any };
    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      response.status(400).json({ error: 'Invalid message.' });
      return;
    }
    const latestMessage = body.messages[body.messages.length - 1];
    const suggestsProducts = productSuggestionIntent.test(latestMessage.text);
    if (suggestsProducts) {
      response.json({ reply: 'आपके लिए माला के कुछ विकल्प नीचे दिए गए हैं। तस्वीर और कीमत देखकर पसंद की माला चुनें।', products: getSuggestedProducts(latestMessage.text) });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      response.status(503).json({ error: 'Store assistant is not configured.' });
      return;
    }

    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.models.generateContent({
      model: 'gemini-flash-latest',
      contents: body.messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text.trim() }]
      })),
      config: { systemInstruction: 'You are AK MALA Store\'s helpful shopping assistant. Reply in simple Hindi or Hinglish, matching the customer\'s language. Be warm, clear, and respectful. Help customers compare malas, colors, designs, product descriptions, store offers, delivery, and order questions. Only make product claims supported by the product information available in the conversation or catalog; never invent handmade details, materials, freshness, stock, discounts, delivery dates, reviews, or guarantees. If you do not know something, say so and guide the customer to the product page or store support. Do not ask for sensitive payment credentials or OTPs.' }
    });
    response.json({ reply: result.text?.trim() || 'Hello! How can I help you?' });
  } catch (error) {
    response.status(502).json({ error: 'Assistant is temporarily unavailable.' });
  }
});

// ==================== SHARED STORE CONTENT (CMS) ====================
app.get('/api/store/content', async (_request: Request, response: Response) => {
  try {
    const rows = await supabaseRequest<Array<{ content: StoreContent }>>(
      'store_content?id=eq.main&select=content',
      'GET'
    );
    const store=rows[0]?.content;
    response.json({content:store && Array.isArray(store.products)?{...store,products:store.products.map(withPrices)}:store||null});
  } catch (error) {
    response.status(502).json({ error: 'Shared store content could not be loaded.' });
  }
});

app.put('/api/admin/content', async (request: Request, response: Response) => {
  try {
    await requireAdmin(request);
    const body = getRequestBody(request);
    const content = body.content as Partial<StoreContent> | undefined;
    if (!content || !Array.isArray(content.products) || !content.siteAssets || !Array.isArray(content.galleryItems) || !Array.isArray(content.videosList)) {
      response.status(400).json({ error: 'Invalid store content format.' });
      return;
    }
    if(!content.products.every(validProductPrices)){
      response.status(400).json({error:'Check all nine size prices before saving.'});
      return;
    }
    await supabaseRequest(
      'store_content',
      'POST',
      [{ id: 'main', content, updated_at: new Date().toISOString() }],
      'resolution=merge-duplicates,return=minimal'
    );
    response.json({ saved: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to save store content.';
    response.status(400).json({ error: message });
  }
});

function consumeReviewLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const current = reviewAttempts.get(key);
  if (!current || current.resetAt <= now) {
    reviewAttempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

function presentReview(review: StoredReview) {
  return {
    id: review.id,
    productId: review.product_id,
    author: review.author,
    city: review.city,
    rating: review.rating,
    title: review.title,
    comment: review.comment,
    photoUrl: review.photo_url || review.photo_urls?.[0] || undefined,
    photoUrls: review.photo_urls?.length ? review.photo_urls : review.photo_url ? [review.photo_url] : [],
    verifiedDevotee: review.verified_purchase,
    status: review.status,
    date: review.created_at
  };
}

async function verifyReviewPurchase(orderNumber: string, phone: string, productId: string) {
  const orders = await supabaseRequest<Array<Pick<
    StoredOrder,
    'id' | 'order_number' | 'phone' | 'email' | 'customer_name' | 'shipping_address' | 'items' | 'payment_method' | 'payment_status' | 'order_status'
  >>>(
    `orders?order_number=eq.${encodeURIComponent(orderNumber)}&select=id,order_number,phone,email,customer_name,shipping_address,items,payment_method,payment_status,order_status&limit=1`,
    'GET'
  );
  const order = orders[0];
  if (!order || order.phone.replace(/\D/g, '') !== phone) {
    throw new ReviewVerificationError('Order number and phone do not match a purchase.');
  }
  const orderStatus = String(order.order_status || '').trim().toLowerCase();
  const isDeliveredCod = order.payment_method === 'cod' && ['delivered', 'completed'].includes(orderStatus);
  if (order.payment_status !== 'paid' && !isDeliveredCod) {
    throw new ReviewVerificationError('A review can be submitted after prepaid payment is confirmed or a COD order is delivered.');
  }
  if (!order.items.some((item) => item.productId === productId)) {
    throw new ReviewVerificationError('This product is not on the verified order.');
  }
  return order;
}

app.get('/api/reviews', async (request: Request, response: Response) => {
  try {
    const productId = typeof request.query.productId === 'string' ? request.query.productId.trim() : '';
    const filter = productId ? `&product_id=eq.${encodeURIComponent(productId)}` : '';
    const [rows, summaries] = await Promise.all([
      supabaseRequest<StoredReview[]>(
        `product_reviews?status=eq.approved${filter}&select=id,product_id,author,city,rating,title,comment,photo_url,photo_urls,verified_purchase,status,created_at&order=created_at.desc&limit=100`,
        'GET'
      ).catch((error) => {
        console.error('Customer reviews table query failed:', error);
        throw error;
      }),
      supabaseRequest<StoredReviewSummary[]>('product_review_summaries?select=product_id,average_rating,review_count', 'GET')
        .catch((error) => {
          console.error('Customer review summaries query failed:', error);
          throw error;
        })
    ]);
    response.json({
      reviews: rows.map(presentReview),
      summaries: summaries.map((summary) => ({
        productId: summary.product_id,
        averageRating: summary.average_rating,
        reviewCount: summary.review_count
      }))
    });
  } catch (error) {
    console.error('Customer reviews endpoint failed:', error);
    response.status(502).json({ error: 'Customer reviews could not be loaded.' });
  }
});

app.post('/api/reviews/photo-upload-url', async (request: Request, response: Response) => {
  try {
    const body = getRequestBody(request);
    const orderNumber = typeof body.orderNumber === 'string' ? body.orderNumber.trim().toUpperCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.replace(/\D/g, '') : '';
    const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
    const contentType = body.contentType;
    const size = body.size;
    const extensionByType: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp'
    };
    if (
      typeof contentType !== 'string' ||
      !extensionByType[contentType] ||
      typeof size !== 'number' ||
      size < 1 ||
      size > 5 * 1024 * 1024
    ) {
      response.status(400).json({ error: 'Choose a JPEG, PNG, or WebP photo smaller than 5 MB.' });
      return;
    }
    if (!/^AKM-[A-Z0-9]{5,12}$/.test(orderNumber) || phone.length < 10 || phone.length > 15 || !productId || productId.length > 120) {
      response.status(400).json({ error: 'Enter valid order details before uploading a review photo.' });
      return;
    }
    if (!consumeReviewLimit(`photo:${request.ip}`, 10, 15 * 60 * 1000)) {
      response.status(429).json({ error: 'Too many photo uploads. Please try again later.' });
      return;
    }

    await verifyReviewPurchase(orderNumber, phone, productId);
    const { url, serviceRoleKey } = getSupabaseCredentials();
    const objectPath = `reviews/${crypto.randomUUID()}${extensionByType[contentType]}`;
    const storageResponse = await fetch(`${url}/storage/v1/object/upload/sign/ak-mala-media/${objectPath}`, {
      method: 'POST',
      headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ upsert: false })
    });
    const storageResult = await storageResponse.json() as { url?: string; signedUrl?: string };
    if (!storageResponse.ok || !(storageResult.url || storageResult.signedUrl)) {
      response.status(502).json({ error: 'Photo storage could not prepare the upload.' });
      return;
    }

    const signedPath = storageResult.url || storageResult.signedUrl!;
    const uploadUrl = signedPath.startsWith('http') ? signedPath : `${url}/storage/v1${signedPath.startsWith('/') ? signedPath : `/${signedPath}`}`;
    response.json({
      uploadUrl,
      publicUrl: `${url}/storage/v1/object/public/ak-mala-media/${objectPath}`
    });
  } catch (error) {
    response.status(error instanceof ReviewVerificationError ? 403 : 502).json({
      error: error instanceof Error ? error.message : 'Unable to prepare review photo upload.'
    });
  }
});

app.post('/api/reviews', async (request: Request, response: Response) => {
  try {
    if (!consumeReviewLimit(`review:${request.ip}`, 5, 60 * 60 * 1000)) {
      response.status(429).json({ error: 'Too many review submissions. Please try again later.' });
      return;
    }

    const body = getRequestBody(request);
    const orderNumber = typeof body.orderNumber === 'string' ? body.orderNumber.trim().toUpperCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.replace(/\D/g, '') : '';
    const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
    const rating = body.rating;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const comment = typeof body.comment === 'string' ? body.comment.trim() : '';
    const photoUrl = typeof body.photoUrl === 'string' ? body.photoUrl.trim() : '';
    const photoUrls = Array.isArray(body.photoUrls) ? body.photoUrls.filter((value): value is string => typeof value === 'string').map((value) => value.trim()) : (photoUrl ? [photoUrl] : []);
    if (
      !/^AKM-[A-Z0-9]{5,12}$/.test(orderNumber) ||
      phone.length < 10 ||
      phone.length > 15 ||
      !productId ||
      productId.length > 120 ||
      typeof rating !== 'number' ||
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5 ||
      !title ||
      title.length > 120 ||
      !comment ||
      comment.length > 2000 ||
      photoUrls.length > 5
    ) {
      response.status(400).json({ error: 'Enter valid order details and a rating, title, and review.' });
      return;
    }

    const order = await verifyReviewPurchase(orderNumber, phone, productId);

    const { url } = getSupabaseCredentials();
    if (photoUrls.some((value) => !value.startsWith(`${url.replace(/\/$/, '')}/storage/v1/object/public/ak-mala-media/reviews/`))) {
      response.status(400).json({ error: 'Use a photo uploaded with this review.' });
      return;
    }
    const priorReviews = await supabaseRequest<StoredReview[]>(
      `product_reviews?order_id=eq.${encodeURIComponent(order.id)}&product_id=eq.${encodeURIComponent(productId)}&select=id&limit=1`,
      'GET'
    );
    if (priorReviews.length) {
      response.status(409).json({ error: 'A review has already been submitted for this product and order.' });
      return;
    }

    const [savedReview] = await supabaseRequest<StoredReview[]>(
      'product_reviews',
      'POST',
      [{
        order_id: order.id,
        product_id: productId,
        author: order.customer_name,
        city: order.shipping_address.city,
        rating,
        title,
        comment,
        photo_url: photoUrls[0] || null,
        photo_urls: photoUrls,
        verified_purchase: true,
        status: 'pending'
      }],
      'return=representation'
    );
    response.status(201).json({ review: presentReview(savedReview), pendingApproval: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Review could not be submitted.';
    response.status(error instanceof ReviewVerificationError ? 403 : 502).json({ error: message });
  }
});

app.get('/api/admin/reviews', async (request: Request, response: Response) => {
  try {
    await requireAdmin(request);
    const status = request.query.status === 'pending' ? '&status=eq.pending' : '';
    const rows = await supabaseRequest<StoredReview[]>(
      `product_reviews?select=id,product_id,author,city,rating,title,comment,photo_url,photo_urls,verified_purchase,status,created_at&order=created_at.desc&limit=200${status}`,
      'GET'
    );
    response.json({ reviews: rows.map(presentReview) });
  } catch (error) {
    response.status(403).json({ error: error instanceof Error ? error.message : 'Unable to load reviews.' });
  }
});

app.patch('/api/admin/reviews/:id', async (request: Request, response: Response) => {
  try {
    await requireAdmin(request);
    const id = request.params.id;
    const status = getRequestBody(request).status;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) || !['approved', 'rejected'].includes(status as string)) {
      response.status(400).json({ error: 'Choose approve or reject for a valid review.' });
      return;
    }
    const [review] = await supabaseRequest<StoredReview[]>(
      `product_reviews?id=eq.${encodeURIComponent(id)}&select=id,product_id,author,city,rating,title,comment,photo_url,photo_urls,verified_purchase,status,created_at`,
      'PATCH',
      { status },
      'return=representation'
    );
    if (!review) {
      response.status(404).json({ error: 'Review not found.' });
      return;
    }
    response.json({ review: presentReview(review) });
  } catch (error) {
    response.status(403).json({ error: error instanceof Error ? error.message : 'Review moderation failed.' });
  }
});

// ==================== MEDIA UPLOAD (CMS) ====================
app.post('/api/admin/media/upload-url', async (request: Request, response: Response) => {
  try {
    await requireAdmin(request);
    const body = getRequestBody(request);
    const contentType = body.contentType;
    const size = body.size;
    const extensionByType: Record<string, string> = {
      'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif',
      'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov'
    };
    if (typeof contentType !== 'string' || !extensionByType[contentType] || typeof size !== 'number' || size < 1 || size > 50 * 1024 * 1024) {
      response.status(400).json({ error: 'Choose a supported image or video smaller than 50 MB.' });
      return;
    }

    const { url, serviceRoleKey } = getSupabaseCredentials();
    const objectPath = `uploads/${crypto.randomUUID()}${extensionByType[contentType]}`;
    const storageResponse = await fetch(`${url}/storage/v1/object/upload/sign/ak-mala-media/${objectPath}`, {
      method: 'POST',
      headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ upsert: false })
    });
    const storageResult = await storageResponse.json() as { url?: string; signedUrl?: string };
    if (!storageResponse.ok || !(storageResult.url || storageResult.signedUrl)) {
      response.status(502).json({ error: 'Supabase Storage could not prepare upload.' });
      return;
    }

    const signedPath = storageResult.url || storageResult.signedUrl!;
    const uploadUrl = signedPath.startsWith('http') ? signedPath : `${url}/storage/v1${signedPath.startsWith('/') ? signedPath : `/${signedPath}`}`;
    response.json({
      uploadUrl,
      publicUrl: `${url}/storage/v1/object/public/ak-mala-media/${objectPath}`
    });
  } catch (error) {
    response.status(502).json({ error: 'Unable to prepare media upload.' });
  }
});

// ==================== PAYMENTS & ORDERS ====================

// ==================== CUSTOMER PROFILE, WISHLIST & ACTIVITY ====================
const customerUuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

app.post('/api/customer/avatar-upload-url', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to upload a profile photo.');
    const body = getRequestBody(request);
    const extensionByType: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
    if (typeof body.contentType !== 'string' || !extensionByType[body.contentType] ||
      typeof body.size !== 'number' || body.size < 1 || body.size > 5 * 1024 * 1024) {
      response.status(400).json({ error: 'Choose a JPG, PNG or WebP photo under 5 MB.' });
      return;
    }
    const { url, serviceRoleKey } = getSupabaseCredentials();
    const objectPath = `customer-avatars/${userId}/${crypto.randomUUID()}${extensionByType[body.contentType]}`;
    const storageResponse = await fetch(`${url}/storage/v1/object/upload/sign/ak-mala-media/${objectPath}`, {
      method: 'POST',
      headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ upsert: false })
    });
    const storageResult = await storageResponse.json() as { url?: string; signedUrl?: string };
    if (!storageResponse.ok || !(storageResult.url || storageResult.signedUrl)) {
      response.status(502).json({ error: 'Profile photo storage could not prepare the upload.' });
      return;
    }
    const signedPath = storageResult.url || storageResult.signedUrl!;
    const uploadUrl = signedPath.startsWith('http') ? signedPath : `${url}/storage/v1${signedPath.startsWith('/') ? signedPath : `/${signedPath}`}`;
    response.json({ uploadUrl, publicUrl: `${url}/storage/v1/object/public/ak-mala-media/${objectPath}` });
  } catch (error) {
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: error instanceof Error ? error.message : 'Profile photo upload could not be prepared.' });
  }
});

app.get('/api/customer/profile', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to access your profile.');
    const rows = await supabaseRequest<Array<{ user_id: string; full_name: string; phone: string; avatar_url: string | null; city: string; state: string; preferred_language: string }>>(
      `customer_profiles?user_id=eq.${encodeURIComponent(userId)}&select=user_id,full_name,phone,avatar_url,city,state,preferred_language&limit=1`, 'GET'
    );
    response.json({ profile: rows[0] || null });
  } catch (error) {
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: error instanceof Error ? error.message : 'Profile could not be loaded.' });
  }
});

app.put('/api/customer/profile', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to update your profile.');
    const body = getRequestBody(request);
    const text = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';
    const fullName = text(body.fullName, 100);
    const phone = text(body.phone, 24);
    const city = text(body.city, 100);
    const state = text(body.state, 100);
    const avatarUrlProvided = Object.prototype.hasOwnProperty.call(body, 'avatarUrl');
    const avatarUrl = text(body.avatarUrl, 500);
    const language = body.preferredLanguage;
    if (!fullName || (phone && phone.replace(/\D/g, '').length < 10) ||
      (language !== undefined && !['en', 'hi', 'mr', 'gu'].includes(String(language))) ||
      (avatarUrlProvided && avatarUrl && !/^https:\/\//i.test(avatarUrl))) {
      response.status(400).json({ error: 'Enter valid profile details.' });
      return;
    }
    // Profile edits such as name/language must not erase an existing avatar.
    const existingProfiles = avatarUrlProvided ? [] : await supabaseRequest<Array<{ avatar_url: string | null; preferred_language: string | null }>>(
      `customer_profiles?user_id=eq.${encodeURIComponent(userId)}&select=avatar_url,preferred_language&limit=1`,
      'GET'
    );
    const savedAvatarUrl = avatarUrlProvided
      ? (avatarUrl || null)
      : (existingProfiles[0]?.avatar_url || null);
    const savedLanguage = language !== undefined
      ? language
      : (existingProfiles[0]?.preferred_language || 'en');
    const rows = await supabaseRequest<Array<Record<string, unknown>>>(
      'customer_profiles?on_conflict=user_id',
      'POST',
      [{
        user_id: userId, full_name: fullName, phone, city, state,
        avatar_url: savedAvatarUrl,
        preferred_language: savedLanguage,
        updated_at: new Date().toISOString()
      }],
      'resolution=merge-duplicates,return=representation'
    );
    response.json({ profile: rows[0] || null, saved: true });
  } catch (error) {
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: error instanceof Error ? error.message : 'Profile could not be saved.' });
  }
});

app.get('/api/customer/wishlist', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to access your wishlist.');
    const rows = await supabaseRequest<Array<{ product_id: string; created_at: string }>>(
      `customer_wishlist?user_id=eq.${encodeURIComponent(userId)}&select=product_id,created_at&order=created_at.desc`, 'GET'
    );
    response.json({ items: rows });
  } catch (error) {
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: error instanceof Error ? error.message : 'Wishlist could not be loaded.' });
  }
});

app.put('/api/customer/wishlist', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to update your wishlist.');
    const body = getRequestBody(request);
    const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
    const action = body.action;
    if (!productId || productId.length > 120 || !['add', 'remove'].includes(String(action))) {
      response.status(400).json({ error: 'Invalid wishlist change.' });
      return;
    }
    if (action === 'add') {
      await supabaseRequest('customer_wishlist?on_conflict=user_id,product_id', 'POST',
        [{ user_id: userId, product_id: productId }],
        'resolution=ignore-duplicates,return=minimal');
    } else {
      await supabaseRequest(
        `customer_wishlist?user_id=eq.${encodeURIComponent(userId)}&product_id=eq.${encodeURIComponent(productId)}`,
        'DELETE'
      );
    }
    response.json({ saved: true });
  } catch (error) {
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: error instanceof Error ? error.message : 'Wishlist could not be updated.' });
  }
});

app.get('/api/customer/shared-products', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to view shared products.');
    const items = await supabaseRequest<Array<{ product_id: string; shared_at: string }>>(
      `customer_shared_products?user_id=eq.${encodeURIComponent(userId)}&select=product_id,shared_at&order=shared_at.desc&limit=50`, 'GET'
    );
    response.json({ items });
  } catch (error) {
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: error instanceof Error ? error.message : 'Shared products could not be loaded.' });
  }
});

app.post('/api/customer/shared-products', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to save shared activity.');
    const body = getRequestBody(request);
    const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
    if (!productId || productId.length > 120) {
      response.status(400).json({ error: 'Invalid product.' });
      return;
    }
    await supabaseRequest('customer_shared_products?on_conflict=user_id,product_id', 'POST',
      [{ user_id: userId, product_id: productId, shared_at: new Date().toISOString() }],
      'resolution=merge-duplicates,return=minimal');
    response.status(204).end();
  } catch (error) {
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: error instanceof Error ? error.message : 'Share activity could not be saved.' });
  }
});

app.post('/api/customer/account-deletion-request', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to request account deletion.');
    const existing = await supabaseRequest<Array<{ id: string }>>(
      `customer_account_deletion_requests?user_id=eq.${encodeURIComponent(userId)}&status=in.(pending,reviewing)&select=id&limit=1`, 'GET'
    );
    if (existing.length) {
      response.json({ requested: true, alreadyPending: true });
      return;
    }
    await supabaseRequest('customer_account_deletion_requests', 'POST',
      [{ user_id: userId, status: 'pending' }], 'return=minimal');
    response.status(201).json({ requested: true });
  } catch (error) {
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: error instanceof Error ? error.message : 'Deletion request could not be submitted.' });
  }
});

app.get('/api/customer/activity', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to access your activity.');
    const rows = await supabaseRequest<Array<{ product_id: string; last_viewed_at: string }>>(
      `customer_product_activity?user_id=eq.${encodeURIComponent(userId)}&select=product_id,last_viewed_at&order=last_viewed_at.desc&limit=30`, 'GET'
    );
    response.json({ items: rows });
  } catch (error) {
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: error instanceof Error ? error.message : 'Activity could not be loaded.' });
  }
});

app.post('/api/customer/activity', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to save activity.');
    const body = getRequestBody(request);
    const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
    if (!productId || productId.length > 120) {
      response.status(400).json({ error: 'Invalid product.' });
      return;
    }
    await supabaseRequest('customer_product_activity?on_conflict=user_id,product_id', 'POST',
      [{ user_id: userId, product_id: productId, last_viewed_at: new Date().toISOString() }],
      'resolution=merge-duplicates,return=minimal');
    response.status(204).end();
  } catch (error) {
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: error instanceof Error ? error.message : 'Activity could not be saved.' });
  }
});

app.post('/api/reviews/:id/helpful', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to mark a review helpful.');
    const reviewId = request.params.id;
    if (!customerUuidPattern.test(reviewId)) {
      response.status(400).json({ error: 'Invalid review.' });
      return;
    }
    const reviews = await supabaseRequest<Array<{ id: string }>>(
      `product_reviews?id=eq.${encodeURIComponent(reviewId)}&status=eq.approved&select=id&limit=1`, 'GET'
    );
    if (!reviews.length) {
      response.status(404).json({ error: 'Approved review not found.' });
      return;
    }
    const prior = await supabaseRequest<Array<{ review_id: string }>>(
      `product_review_helpful_votes?review_id=eq.${encodeURIComponent(reviewId)}&user_id=eq.${encodeURIComponent(userId)}&select=review_id&limit=1`, 'GET'
    );
    if (prior.length) {
      response.status(409).json({ error: 'You have already marked this review helpful.' });
      return;
    }
    await supabaseRequest('product_review_helpful_votes', 'POST',
      [{ review_id: reviewId, user_id: userId }], 'return=minimal');
    const votes = await supabaseRequest<Array<{ review_id: string }>>(
      `product_review_helpful_votes?review_id=eq.${encodeURIComponent(reviewId)}&select=review_id`, 'GET'
    );
    response.json({ helpfulCount: votes.length, helpful: true });
  } catch (error) {
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: error instanceof Error ? error.message : 'Vote could not be saved.' });
  }
});

app.get('/api/customer/account', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to access your customer account.');
    const encodedUserId = encodeURIComponent(userId);
    const [addresses, orders, profiles, wishlist, activity] = await Promise.all([
      supabaseRequest<Array<{
        id: string; label: string; recipient_name: string; phone: string; line1: string;
        line2: string | null; city: string; state: string; pincode: string; is_default: boolean;
      }>>(
        `customer_addresses?user_id=eq.${encodedUserId}&select=id,label,recipient_name,phone,line1,line2,city,state,pincode,is_default&order=is_default.desc,created_at.desc`, 'GET'
      ),
      supabaseRequest<StoredOrder[]>(
        `orders?customer_user_id=eq.${encodedUserId}&select=id,order_number,customer_name,phone,created_at,items,subtotal,discount,delivery_charge,total,payment_method,payment_status,order_status,shipping_address&order=created_at.desc&limit=100`, 'GET'
      ),
      supabaseRequest<Array<{ user_id: string; full_name: string; phone: string; avatar_url: string | null; city: string; state: string; preferred_language: string }>>(
        `customer_profiles?user_id=eq.${encodedUserId}&select=user_id,full_name,phone,avatar_url,city,state,preferred_language&limit=1`, 'GET'
      ).catch(() => []),
      supabaseRequest<Array<{ product_id: string; created_at: string }>>(
        `customer_wishlist?user_id=eq.${encodedUserId}&select=product_id,created_at&order=created_at.desc`, 'GET'
      ).catch(() => []),
      supabaseRequest<Array<{ product_id: string; last_viewed_at: string }>>(
        `customer_product_activity?user_id=eq.${encodedUserId}&select=product_id,last_viewed_at&order=last_viewed_at.desc&limit=30`, 'GET'
      ).catch(() => [])
    ]);

    response.json({
      addresses: addresses.map((address) => ({
        id: address.id,
        label: address.label,
        recipientName: address.recipient_name,
        phone: address.phone,
        line1: address.line1,
        line2: address.line2 || '',
        city: address.city,
        state: address.state,
        pincode: address.pincode,
        isDefault: address.is_default
      })),
      orders: orders.map((order) => ({
        id: order.id, orderNumber: order.order_number, customerName: order.customer_name,
        createdAt: order.created_at, items: order.items, subtotal: order.subtotal,
        discount: order.discount, deliveryCharge: order.delivery_charge, total: order.total,
        paymentMethod: order.payment_method, paymentStatus: order.payment_status,
        orderStatus: order.order_status, phone: order.phone, address: order.shipping_address
      })),
      profile: profiles[0] || null,
      wishlist: wishlist.map((item) => ({ productId: item.product_id, createdAt: item.created_at })),
      recentActivity: activity.map((item) => ({ productId: item.product_id, lastViewedAt: item.last_viewed_at })),
      paymentHistory: orders.map((order) => ({
        orderNumber: order.order_number, amount: order.total, method: order.payment_method,
        status: order.payment_status, refundStatus: null, createdAt: order.created_at
      }))
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Customer account could not be loaded.';
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: message });
  }
});

app.put('/api/customer/addresses', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to save a delivery address.');
    const body = getRequestBody(request);
    const text = (value: unknown, maxLength: number): string =>
      typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
    const label = text(body.label, 32) || 'Home';
    const recipientName = text(body.recipientName, 100);
    const phone = text(body.phone, 24);
    const line1 = text(body.line1, 200);
    const line2 = text(body.line2, 200);
    const city = text(body.city, 100);
    const state = text(body.state, 100);
    const pincode = text(body.pincode, 6);
    const isDefault = body.isDefault === true;
    const id = body.id;
    if (
      !recipientName ||
      phone.replace(/\D/g, '').length < 10 ||
      !line1 ||
      !city ||
      !state ||
      !/^\d{6}$/.test(pincode) ||
      (id !== undefined && (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)))
    ) {
      response.status(400).json({ error: 'Enter a name, valid phone number, complete address, and 6-digit PIN code.' });
      return;
    }

    const encodedUserId = encodeURIComponent(userId);
    if (typeof id === 'string') {
      const ownedAddress = await supabaseRequest<Array<{ id: string }>>(
        `customer_addresses?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodedUserId}&select=id`,
        'GET'
      );
      if (!ownedAddress.length) {
        response.status(404).json({ error: 'Delivery address not found.' });
        return;
      }
    }
    if (isDefault) {
      await supabaseRequest(
        `customer_addresses?user_id=eq.${encodedUserId}&is_default=eq.true`,
        'PATCH',
        { is_default: false }
      );
    }
    const address = {
      user_id: userId,
      label,
      recipient_name: recipientName,
      phone,
      line1,
      line2: line2 || null,
      city,
      state,
      pincode,
      is_default: isDefault
    };

    if (typeof id === 'string') {
      const updated = await supabaseRequest<Array<{ id: string }>>(
        `customer_addresses?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodedUserId}&select=id`,
        'PATCH',
        address,
        'return=representation'
      );
      if (!updated.length) {
        response.status(404).json({ error: 'Delivery address not found.' });
        return;
      }
    } else {
      await supabaseRequest('customer_addresses', 'POST', [address]);
    }
    response.status(200).json({ saved: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Delivery address could not be saved.';
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: message });
  }
});

app.delete('/api/customer/addresses/:id', async (request: Request, response: Response) => {
  try {
    const userId = await getCustomerUserId(request);
    if (!userId) throw new CustomerAuthError('Sign in to remove a delivery address.');
    const id = request.params.id;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      response.status(400).json({ error: 'Delivery address ID is invalid.' });
      return;
    }
    const removed = await supabaseRequest<Array<{ id: string }>>(
      `customer_addresses?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&select=id`,
      'DELETE',
      undefined,
      'return=representation'
    );
    if (!removed.length) {
      response.status(404).json({ error: 'Delivery address not found.' });
      return;
    }
    response.json({ removed: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Delivery address could not be removed.';
    response.status(error instanceof CustomerAuthError ? 401 : 502).json({ error: message });
  }
});

app.post('/api/payments/create-order', async (request: Request, response: Response) => {
  try {
    getSupabaseCredentials();
    const body = getRequestBody(request);
    const cartLines = parseCartLines(body.cart);
    const customer = parseCheckoutCustomer(body.customer);
    const visitorId = parseVisitorId(body.visitorId);
    const paymentMethod = body.paymentMethod;
    if (!['upi', 'card', 'netbanking', 'wallet'].includes(paymentMethod as string)) {
      throw new Error('Choose a supported payment method.');
    }
    const customerUserId = await getCustomerUserId(request);
    const orderFields = await createStoredOrderFields(cartLines, customer, body.couponCode, visitorId, customerUserId);
    const order = await razorpayRequest<RazorpayOrder>('/orders', 'POST', {
      amount: orderFields.total * 100,
      currency: 'INR',
      receipt: `akm-${crypto.randomBytes(8).toString('hex')}`,
      notes: {
        store: 'AK MALA',
        subtotal: String(orderFields.subtotal),
        discount: String(orderFields.discount),
        deliveryCharge: String(orderFields.delivery_charge),
        total: String(orderFields.total)
      }
    });
    const [storedOrder] = await supabaseRequest<StoredOrder[]>(
      'orders',
      'POST',
      [{
        ...orderFields,
        order_number: createOrderNumber(),
        razorpay_order_id: order.id,
        payment_method: paymentMethod,
        payment_status: 'pending',
        order_status: 'confirmed'
      }],
      'return=representation'
    );

    response.json({
      keyId: getRazorpayCredentials().keyId,
      order: { id: order.id, amount: order.amount, currency: order.currency },
      quote: { subtotal: orderFields.subtotal, discount: orderFields.discount, deliveryCharge: orderFields.delivery_charge, total: orderFields.total },
      storeOrderId: storedOrder.id,
      orderNumber: storedOrder.order_number
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unable to start payment.';
    const status = error instanceof CustomerAuthError ? 401 : error instanceof GatewayError ? 502 : msg.includes('not configured') ? 503 : 400;
    response.status(status).json({ error: status >= 500 ? 'Payment service is temporarily unavailable. Please try again later.' : msg });
  }
});

app.post('/api/payments/verify', async (request: Request, response: Response) => {
  try {
    const customerUserId = await getCustomerUserId(request);
    const body = getRequestBody(request);
    const orderId = body.razorpay_order_id;
    const paymentId = body.razorpay_payment_id;
    const signature = body.razorpay_signature;
    if (typeof orderId !== 'string' || typeof paymentId !== 'string' || typeof signature !== 'string') {
      response.status(400).json({ error: 'Payment response is incomplete.' });
      return;
    }

    const { keySecret } = getRazorpayCredentials();
    const expectedSignature = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest();
    const providedSignature = Buffer.from(signature, 'hex');
    if (providedSignature.length !== expectedSignature.length || !crypto.timingSafeEqual(providedSignature, expectedSignature)) {
      response.status(400).json({ error: 'Payment verification failed.' });
      return;
    }

    const order = await razorpayRequest<RazorpayOrder & { amount_paid: number }>(`/orders/${encodeURIComponent(orderId)}`, 'GET');
    const payment = await razorpayRequest<RazorpayPayment>(`/payments/${encodeURIComponent(paymentId)}`, 'GET');
    if (
      payment.status !== 'captured' ||
      payment.order_id !== orderId ||
      payment.amount !== order.amount ||
      payment.currency !== 'INR'
    ) {
      response.status(400).json({ error: 'Payment is not complete or its details do not match the order.' });
      return;
    }

    const matchingOrders = await supabaseRequest<Array<StoredOrder & { razorpay_payment_id?: string }>>(
      `orders?razorpay_order_id=eq.${encodeURIComponent(orderId)}&select=*&limit=1`,
      'GET'
    );
    const storedOrder = matchingOrders[0];
    if (!storedOrder || storedOrder.customer_user_id !== customerUserId || order.amount !== Math.round(storedOrder.total * 100)) {
      response.status(404).json({ error: 'The matching store order could not be verified.' });
      return;
    }
    if (storedOrder.payment_status === 'paid') {
      if (storedOrder.razorpay_payment_id !== payment.id) {
        response.status(409).json({ error: 'This order already has a different confirmed payment.' });
        return;
      }
      response.json({ verified: true, paymentMethod: payment.method, orderNumber: storedOrder.order_number });
      return;
    }

    const savedOrders = await supabaseRequest<StoredOrder[]>(
      `orders?id=eq.${encodeURIComponent(storedOrder.id)}&select=*`,
      'PATCH',
      { payment_status: 'paid', payment_method: payment.method, razorpay_payment_id: payment.id },
      'return=representation'
    );
    if (!savedOrders[0]) {
      response.status(502).json({ error: 'Payment was verified, but the store order could not be updated. Please contact support.' });
      return;
    }
    response.json({ verified: true, paymentMethod: payment.method, orderNumber: savedOrders[0].order_number });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to verify payment.';
    console.error('Payment verification failed:', message);
    const status = error instanceof CustomerAuthError
      ? 401
      : message.includes('not configured')
        ? 503
        : error instanceof GatewayError
          ? 502
          : 400;
    response.status(status).json({ error: message });
  }
});

app.post('/api/orders/upi-qr', async (request: Request, response: Response) => {
  try {
    const body = getRequestBody(request);
    const cartLines = parseCartLines(body.cart);
    const customer = parseCheckoutCustomer(body.customer);
    const visitorId = parseVisitorId(body.visitorId);
    const utrNumber = typeof body.utrNumber === 'string' ? body.utrNumber.trim() : '';

    if (!/^[a-zA-Z0-9]{10,22}$/.test(utrNumber)) {
      response.status(400).json({ error: 'Please enter a valid 12-digit UPI UTR / Transaction ID.' });
      return;
    }

    const customerUserId = await getCustomerUserId(request);
    const orderFields = await createStoredOrderFields(cartLines, customer, body.couponCode, visitorId, customerUserId);
    const [order] = await supabaseRequest<StoredOrder[]>(
      'orders',
      'POST',
      [{
        ...orderFields,
        order_number: createOrderNumber(),
        payment_method: `upi_qr (UTR: ${utrNumber})`,
        payment_status: 'pending_verification',
        order_status: 'confirmed'
      }],
      'return=representation'
    );

    response.status(201).json({ order });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unable to save UPI order.';
    const status = error instanceof CustomerAuthError ? 401 : error instanceof GatewayError ? 502 : msg.includes('not configured') ? 503 : 400;
    response.status(status).json({ error: status >= 500 ? 'Order service is temporarily unavailable. Please try again later.' : msg });
  }
});

app.post('/api/orders/cod', async (request: Request, response: Response) => {
  try {
    const body = getRequestBody(request);
    const cartLines = parseCartLines(body.cart);
    const customer = parseCheckoutCustomer(body.customer);
    const visitorId = parseVisitorId(body.visitorId);
    const customerUserId = await getCustomerUserId(request);
    const orderFields = await createStoredOrderFields(cartLines, customer, body.couponCode, visitorId, customerUserId);
    const [order] = await supabaseRequest<StoredOrder[]>(
      'orders',
      'POST',
      [{
        ...orderFields,
        order_number: createOrderNumber(),
        payment_method: 'cod',
        payment_status: 'pending',
        order_status: 'confirmed'
      }],
      'return=representation'
    );
    response.status(201).json({ order });
  } catch (error) {
    console.error('COD order creation failed:', error);
    const msg = error instanceof Error ? error.message : 'Unable to save order.';
    const status = error instanceof CustomerAuthError
      ? 401
      : error instanceof GatewayError
        ? 502
        : msg.includes('not configured')
          ? 503
          : 400;
    response.status(status).json({
      error: status >= 500
        ? 'Order save service is temporarily unavailable. Please retry in a moment. If it continues, contact AK MALA support.'
        : msg
    });
  }
});

app.post('/api/orders/track', async (request: Request, response: Response) => {
  try {
    const body = getRequestBody(request);
    const orderNumber = typeof body.orderNumber === 'string' ? body.orderNumber.trim().toUpperCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.replace(/\D/g, '') : '';
    if (!/^AKM-[0-9A-F]{8}$/.test(orderNumber) || phone.length < 10) {
      response.status(404).json({ error: 'Order not found.' });
      return;
    }
    const orders = await supabaseRequest<StoredOrder[]>(
      `orders?order_number=eq.${encodeURIComponent(orderNumber)}&select=id,order_number,phone,created_at,total,payment_status,order_status&limit=1`,
      'GET'
    );
    const order = orders[0];
    if (!order || order.phone.replace(/\D/g, '') !== phone) {
      response.status(404).json({ error: 'Order not found.' });
      return;
    }
    response.json({
      order: {
        orderNumber: order.order_number,
        createdAt: order.created_at,
        total: order.total,
        paymentStatus: order.payment_status,
        orderStatus: order.order_status
      }
    });
  } catch (error) {
    response.status(400).json({ error: 'Unable to track order.' });
  }
});

app.post('/api/analytics/events', async (request: Request, response: Response) => {
  try {
    const body = getRequestBody(request);
    const visitorId = parseVisitorId(body.visitorId);
    const eventType = body.eventType;
    if (!visitorId || typeof eventType !== 'string') {
      response.status(400).json({ error: 'Invalid analytics event.' });
      return;
    }
    const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
    const pagePath = typeof body.pagePath === 'string' ? body.pagePath.trim() : '';
    await supabaseRequest(
      'analytics_events',
      'POST',
      [
        {
          visitor_id: visitorId,
          event_type: eventType,
          event_name: eventType,
          metadata: {
            ...(productId ? { product_id: productId } : {}),
            ...(pagePath ? { page_path: pagePath } : {})
          }
        }
      ],
      'return=minimal'
    );
    response.status(204).end();
  } catch (error) {
    response.status(400).json({ error: 'Unable to record analytics.' });
  }
});

// ==================== ADMIN DASHBOARD & ORDERS ====================
app.post('/api/admin/unlock', (_request: Request, response: Response) => {
  response.status(410).json({ error: 'Admin Code login has been retired. Use owner email, password and authenticator verification.' });
});

app.get('/api/admin/access', async (request: Request, response: Response) => {
  try {
    await requireAdmin(request);
    response.json({ authorized: true });
  } catch (error) {
    response.status(401).json({ error: 'Unauthorized.' });
  }
});

app.get('/api/admin/data', async (request: Request, response: Response) => {
  try {
    await requireAdmin(request);

    // Orders are essential to the seller workspace. Analytics are optional and
    // must never prevent the owner from seeing or managing orders.
    let orders: StoredOrder[];
    try {
      orders = await supabaseRequest<StoredOrder[]>(
        'orders?select=*&order=created_at.desc&limit=500',
        'GET'
      );
    } catch (error) {
      console.error('Admin dashboard orders query failed:', error);
      response.status(503).json({
        error: 'Orders could not be loaded. Check the Supabase orders table and server database credentials.'
      });
      return;
    }

    let events: any[] = [];
    try {
      events = await supabaseRequest<any[]>(
        'analytics_events?select=*&order=created_at.desc&limit=2000',
        'GET'
      );
    } catch (error) {
      console.error('Admin dashboard analytics query failed:', error);
      // Keep the seller panel usable even if the optional analytics table is
      // missing or its schema is not up to date.
    }

    response.setHeader('Cache-Control', 'no-store');
    response.json({ orders, events });
  } catch (error) {
    console.error('Admin dashboard authorization/load failed:', error);
    response.status(403).json({ error: 'Owner authorization failed. Sign in again and retry.' });
  }
});

app.patch('/api/admin/orders/:id/status', async (request: Request, response: Response) => {
  try {
    await requireAdmin(request);
    const body = getRequestBody(request);
    const orderId = request.params.id;
    const orderStatus = body.orderStatus;

    if (orderStatus === 'out_for_delivery') {
      const currentOrders = await supabaseRequest<StoredOrder[]>(`orders?id=eq.${encodeURIComponent(orderId)}&select=*`, 'GET');
      const order = await sendAndStoreDeliveryOtp(currentOrders[0]);
      response.json({ order: withoutDeliveryOtp(order), message: 'Delivery OTP sent.' });
      return;
    }
app.patch('/api/admin/orders/:id/verify-utr', async (request: Request, response: Response) => {
  try {
    await requireAdmin(request);
    const orderId = request.params.id;
    const orders = await supabaseRequest<StoredOrder[]>(
      `orders?id=eq.${encodeURIComponent(orderId)}&select=*`,
      'PATCH',
      { payment_status: 'paid' },
      'return=representation'
    );
    if (!orders.length) {
      response.status(404).json({ error: 'Order not found.' });
      return;
    }
    response.json({ order: withoutDeliveryOtp(orders[0]), message: 'UTR payment marked as paid.' });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unable to verify UTR.';
    response.status(400).json({ error: msg });
  }
});
    const orders = await supabaseRequest<StoredOrder[]>(
      `orders?id=eq.${encodeURIComponent(orderId)}&select=*`,
      'PATCH',
      { order_status: orderStatus, delivery_otp_hash: null, delivery_otp_expires_at: null, delivery_otp_attempts: 0 },
      'return=representation'
    );
    response.json({ order: withoutDeliveryOtp(orders[0]) });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unable to update order.';
    response.status(400).json({ error: msg });
  }
});

app.post('/api/admin/orders/:id/deliver', async (request: Request, response: Response) => {
  try {
    await requireAdmin(request);
    const orderId = request.params.id;
    const body = getRequestBody(request);
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const orders = await supabaseRequest<StoredOrder[]>(`orders?id=eq.${encodeURIComponent(orderId)}&select=*`, 'GET');
    const order = orders[0];
    if (!order || !order.delivery_otp_hash) {
      response.status(400).json({ error: 'Active delivery OTP not found.' });
      return;
    }
    if (!isDeliveryOtpValid(order.id, code, order.delivery_otp_hash)) {
      response.status(400).json({ error: 'Incorrect delivery OTP.' });
      return;
    }
    const updated = await supabaseRequest<StoredOrder[]>(
      `orders?id=eq.${encodeURIComponent(order.id)}&select=*`,
      'PATCH',
      { order_status: 'delivered', delivery_otp_hash: null, delivery_otp_expires_at: null, delivery_otp_attempts: 0 },
      'return=representation'
    );
    response.json({ order: withoutDeliveryOtp(updated[0]), message: 'Delivery confirmed.' });
  } catch (error) {
    response.status(400).json({ error: 'Unable to confirm delivery.' });
  }
});

app.all('/api/*', (_request: Request, response: Response) => {
  response.status(404).json({ error: 'API route not found.' });
});

// ==================== SERVER START / VERCEL EXPORT ====================
if (process.env.VERCEL !== '1') {
  if (isProduction) {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get('*', (_request: Request, response: Response) => {
      response.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  }

  const server = app.listen(port, '0.0.0.0');
  let activePort = port;
  const maxPortAttempts = 20;

  server.on('listening', () => {
    console.log(`AK MALA server listening on http://localhost:${activePort}`);
  });

  server.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code !== 'EADDRINUSE' || isProduction || process.env.PORT) {
      console.error('Could not start the AK MALA server:', error);
      process.exitCode = 1;
      return;
    }

    if (activePort >= port + maxPortAttempts) {
      console.error(`Ports ${port}-${activePort} are already in use. Set PORT to an available port and retry.`);
      process.exitCode = 1;
      return;
    }

    activePort += 1;
    console.warn(`Port ${activePort - 1} is already in use; trying port ${activePort}.`);
    server.listen(activePort, '0.0.0.0');
  });
} else {
  const publicPath = path.resolve('public');

  // Keep the SPA entry point fresh so it never references chunks from an older
  // deployment. Vite's fingerprinted assets can safely be cached indefinitely.
  app.use(express.static(publicPath, {
    setHeaders(response, filePath) {
      if (path.basename(filePath) === 'index.html') {
        response.setHeader('Cache-Control', 'no-store, max-age=0, must-revalidate');
      } else if (filePath.includes(`${path.sep}_vercel${path.sep}`)) {
        response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    }
  }));

  // Only serve the SPA shell for browser page routes. A missing JS/CSS asset
  // must return 404, not index.html (which causes a module MIME-type error).
  app.get('*', (request: Request, response: Response, next) => {
    if (request.path.startsWith('/api/') || path.extname(request.path)) {
      response.status(404).end();
      return;
    }
    response.setHeader('Cache-Control', 'no-store, max-age=0, must-revalidate');
    response.sendFile(path.join(publicPath, 'index.html'), (error) => {
      if (error) next(error);
    });
  });
}

export default app;
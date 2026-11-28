import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Env } from "./env";

/**
 * Razorpay over its REST API (no SDK). Docs: Orders API, Standard Checkout,
 * payment signature verification, webhooks, refunds.
 */

type Keys = NonNullable<Env["razorpay"]>;

const hmac = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("hex");

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Checkout hands back razorpay_signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
export const verifyPaymentSignature = (orderId: string, paymentId: string, signature: string, keySecret: string) =>
  safeEqual(hmac(keySecret, `${orderId}|${paymentId}`), signature);

/** Webhooks carry X-Razorpay-Signature = HMAC_SHA256(raw body, webhook secret). */
export const verifyWebhookSignature = (rawBody: string, signature: string, webhookSecret: string) =>
  !!webhookSecret && safeEqual(hmac(webhookSecret, rawBody), signature);

async function call<T>(keys: Keys, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${keys.apiBase}/v1${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      authorization: `Basic ${Buffer.from(`${keys.keyId}:${keys.keySecret}`).toString("base64")}`,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as { error?: { description?: string } }).error?.description ?? res.statusText;
    throw new Error(`Razorpay ${path}: ${res.status} ${msg}`);
  }
  return data as T;
}

/** An order fixes the amount server-side; Checkout can only pay exactly this. */
export const createOrder = (
  keys: Keys,
  o: { amount: number; receipt: string; notes: Record<string, string> },
): Promise<{ id: string; amount: number; status: string }> =>
  call(keys, "/orders", { amount: o.amount, currency: "INR", receipt: o.receipt, notes: o.notes });

/** Full refund. Needs a captured payment (auto-capture is on for the account). */
export const refundPayment = (
  keys: Keys,
  paymentId: string,
  amount: number,
  notes: Record<string, string>,
): Promise<{ id: string; status: string }> =>
  call(keys, `/payments/${encodeURIComponent(paymentId)}/refund`, { amount, speed: "normal", notes });

export type WebhookEvent = {
  event: string;
  payload?: { payment?: { entity?: { id: string; order_id: string; amount: number; status: string } } };
};

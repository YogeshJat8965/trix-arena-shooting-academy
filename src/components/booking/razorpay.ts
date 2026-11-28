/**
 * Razorpay Standard Checkout in the browser: load checkout.js once, open it for an
 * order the server created, and resolve with what happened.
 */

type Success = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
type Failure = { error?: { description?: string; reason?: string } };

type RazorpayInstance = { open(): void; on(event: "payment.failed", cb: (r: Failure) => void): void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

const SRC = "https://checkout.razorpay.com/v1/checkout.js";
let loading: Promise<void> | null = null;

export function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      s.remove();
      reject(new Error("checkout.js failed to load"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export type CheckoutResult =
  | { kind: "paid"; orderId: string; paymentId: string; signature: string }
  /** Closed without paying. `failed` = at least one attempt was declined first. */
  | { kind: "dismissed"; failed: string | null };

export async function openCheckout(o: {
  keyId: string;
  orderId: string;
  amount: number; // paise
  description: string;
  prefill: { name: string; email: string; contact: string };
  /** Seconds until the hold runs out; checkout closes itself then. */
  timeout: number;
}): Promise<CheckoutResult> {
  await loadCheckout();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("Razorpay unavailable");

  return new Promise<CheckoutResult>((resolve) => {
    let failed: string | null = null;
    const rzp = new Razorpay({
      key: o.keyId,
      order_id: o.orderId,
      amount: o.amount,
      currency: "INR",
      name: "Trix Arena",
      description: o.description,
      image: `${location.origin}/apple-icon.png`,
      prefill: o.prefill,
      theme: { color: "#dc3128", backdrop_color: "#0b0b0d" },
      timeout: Math.max(60, Math.floor(o.timeout)),
      // UPI first (how most people here pay), everything else below
      config: {
        display: {
          blocks: { upi: { name: "Pay with UPI", instruments: [{ method: "upi" }] } },
          sequence: ["block.upi"],
          preferences: { show_default_blocks: true },
        },
      },
      handler: (r: Success) =>
        resolve({
          kind: "paid",
          orderId: r.razorpay_order_id,
          paymentId: r.razorpay_payment_id,
          signature: r.razorpay_signature,
        }),
      modal: {
        confirm_close: true,
        ondismiss: () => resolve({ kind: "dismissed", failed }),
      },
    });
    rzp.on("payment.failed", (r) => {
      failed = r.error?.description ?? "Payment failed";
    });
    rzp.open();
  });
}

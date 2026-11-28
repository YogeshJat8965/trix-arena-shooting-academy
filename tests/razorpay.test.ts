import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyPaymentSignature, verifyWebhookSignature } from "@/server/razorpay";

const sign = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("hex");

describe("Razorpay signatures", () => {
  it("accepts Checkout's signature over order_id|payment_id, rejects tampering", () => {
    const sig = sign("key_secret", "order_ABC|pay_XYZ");
    expect(verifyPaymentSignature("order_ABC", "pay_XYZ", sig, "key_secret")).toBe(true);
    expect(verifyPaymentSignature("order_ABC", "pay_OTHER", sig, "key_secret")).toBe(false);
    expect(verifyPaymentSignature("order_ABC", "pay_XYZ", sig, "wrong_secret")).toBe(false);
    expect(verifyPaymentSignature("order_ABC", "pay_XYZ", "short", "key_secret")).toBe(false);
  });

  it("checks webhook bodies byte for byte", () => {
    const body = JSON.stringify({ event: "payment.captured" });
    expect(verifyWebhookSignature(body, sign("whsec", body), "whsec")).toBe(true);
    expect(verifyWebhookSignature(`${body} `, sign("whsec", body), "whsec")).toBe(false);
    expect(verifyWebhookSignature(body, sign("", body), "")).toBe(false); // no secret configured
  });
});

import { razorpayWebhook } from "@/server/booking/service";
import { respond } from "@/server/http";

/**
 * POST /api/razorpay/webhook. Set up in the Razorpay dashboard for payment.captured and
 * order.paid, with RAZORPAY_WEBHOOK_SECRET. Backup confirmation for closed tabs.
 * A 5xx makes Razorpay retry, so only bad signatures get a 4xx.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  return respond(() => razorpayWebhook(raw, req.headers.get("x-razorpay-signature")));
}

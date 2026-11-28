import { formatINR } from "@/content/packages";

/**
 * Test checkout, used only when no payment gateway is configured (local development).
 * Walks both the success and the failure path against the real booking server. With
 * Razorpay keys set, Razorpay Checkout opens instead.
 */
export function MockCheckout({
  amount,
  busy,
  onPay,
  onFail,
  onCancel,
}: {
  amount: number;
  busy: boolean;
  onPay: (method: string) => void;
  onFail: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="rise absolute inset-0 z-20 flex flex-col justify-end bg-ink-0/80 backdrop-blur-sm"
      role="dialog"
      aria-label="Test payment"
    >
      <div className="border-t border-steel bg-ink-2 p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="eyebrow text-blue">Test payment · no real money</span>
            <p className="data mt-2 text-3xl text-bone">{formatINR(amount)}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="eyebrow text-mute underline underline-offset-4"
            disabled={busy}
          >
            Cancel
          </button>
        </div>
        <p className="mt-3 text-sm text-mute">
          Demo checkout. Razorpay&apos;s real checkout (UPI, cards, netbanking) replaces this screen.
        </p>
        <div className="mt-5 grid gap-2">
          {["UPI · success@razorpay", "Card · 4111 1111 1111 1111"].map((m) => (
            <button
              key={m}
              type="button"
              disabled={busy}
              onClick={() => onPay(m)}
              className="data flex items-center justify-between border border-steel bg-ink px-4 py-3.5 text-left text-sm text-bone transition-colors hover:border-bone/50 disabled:opacity-50"
            >
              {m}
              <span className="eyebrow text-blue">{busy ? "Processing…" : "Pay"}</span>
            </button>
          ))}
          <button
            type="button"
            disabled={busy}
            onClick={onFail}
            className="data border border-dashed border-steel px-4 py-3 text-left text-xs text-mute hover:text-bone disabled:opacity-50"
          >
            Simulate a failed payment
          </button>
        </div>
      </div>
    </div>
  );
}

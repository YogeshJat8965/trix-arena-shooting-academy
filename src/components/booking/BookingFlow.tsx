"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Button } from "@/components/ui/Button";
import { ArrowRightIcon, CloseIcon, PhoneIcon, WhatsAppIcon } from "@/components/ui/icons";
import { PACKAGES, formatINR } from "@/content/packages";
import { SITE } from "@/content/site";
import { bookingApi } from "@/lib/booking/api";
import { BOOKINGS_ENABLED } from "@/lib/booking/config";
import { detailsSchema, emptyForm, type Details, type FormState } from "@/lib/booking/schema";
import { dateLabel, timeLabel } from "@/lib/booking/slots";
import { BookingError, type Booking, type DayAvailability, type HoldResponse } from "@/lib/booking/types";
import { telHref, whatsappHref } from "@/lib/contact";
import { sfx } from "@/lib/sound/store";
import { MockCheckout } from "./MockCheckout";
import { openCheckout } from "./razorpay";
import { RangePass } from "./RangePass";
import { StepDetails, type DetailsErrors } from "./StepDetails";
import { StepExperience } from "./StepExperience";
import { StepPay } from "./StepPay";
import { StepSlot } from "./StepSlot";

type Step = "experience" | "slot" | "details" | "pay" | "done";
const STEPS: { id: Exclude<Step, "done">; label: string; title: string }[] = [
  { id: "experience", label: "Package", title: "Choose your experience" },
  { id: "slot", label: "Slot", title: "Pick your lane time" },
  { id: "details", label: "Details", title: "Who's shooting?" },
  { id: "pay", label: "Pay", title: "Review & pay" },
];
const LIVE = PACKAGES.filter((p) => p.active);

function firstOpenDate(days: DayAvailability[]) {
  return days.find((d) => !d.closed && d.slots.some((s) => s.status === "open" || s.status === "few"))?.date;
}

/** Shown while NEXT_PUBLIC_BOOKINGS=off (e.g. during payment-gateway KYC). */
function BookingsOff() {
  return (
    <div className="flex flex-col gap-5 p-6 sm:p-8">
      <span className="eyebrow text-red">Booking by phone for now</span>
      <p className="font-display text-4xl leading-none font-extrabold uppercase">Call or WhatsApp to book your lane.</p>
      <p className="text-mute">
        Online booking with instant payment is switching on shortly. The range will hold your slot today.
      </p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href={whatsappHref()} target="_blank" rel="noreferrer" icon="none">
          <span className="inline-flex items-center gap-2.5">
            <WhatsAppIcon className="size-5" /> WhatsApp
          </span>
        </ButtonLink>
        <ButtonLink href={telHref()} variant="secondary" icon="none">
          <span className="inline-flex items-center gap-2.5">
            <PhoneIcon className="size-5" /> {SITE.phone.primary}
          </span>
        </ButtonLink>
      </div>
    </div>
  );
}

/**
 * The booking flow: experience → slot → details → pay → Range Pass. Used in the drawer
 * (anywhere on the site) and on /book. Talks only to `bookingApi`, so the Phase 8 server
 * drops in without UI changes.
 */
export function BookingFlow({
  initialPackage,
  onClose,
  variant = "drawer",
}: {
  initialPackage?: string | null;
  onClose?: () => void;
  variant?: "drawer" | "page";
}) {
  const preset = LIVE.find((p) => p.id === initialPackage)?.id;
  const [step, setStep] = useState<Step>(preset ? "slot" : "experience");
  const [packageId, setPackageId] = useState<string | undefined>(preset);
  const [days, setDays] = useState<DayAvailability[] | null>(null);
  const [date, setDate] = useState<string>();
  const [start, setStart] = useState<string>();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<DetailsErrors>({});
  const [details, setDetails] = useState<Details | null>(null);
  const [hold, setHold] = useState<HoldResponse | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [checkout, setCheckout] = useState(false);
  /** ₹ advance to pay now; undefined = pay in full (the default). */
  const [advance, setAdvance] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);

  const pkg = useMemo(() => LIVE.find((p) => p.id === packageId), [packageId]);
  const stepIndex = STEPS.findIndex((s) => s.id === step);

  // availability: fetched as soon as the booking opens (while the visitor picks a
  // package), so the slot step shows straight away; refetched if it's over a minute old
  // when they get there, and after a clash
  const daysAt = useRef(0);
  useEffect(() => {
    if (step !== "experience" && step !== "slot") return;
    if (days && (step !== "slot" || Date.now() - daysAt.current < 60_000)) return;
    let live = true;
    bookingApi
      .availability()
      .then((res) => {
        if (!live) return;
        daysAt.current = Date.now();
        setDays(res);
        // keep the chosen day: one in the strip, or a later one picked from the calendar
        setDate((d) => (d && (res.some((x) => x.date === d) || d > res[res.length - 1].date) ? d : firstOpenDate(res)));
      })
      .catch(() => live && setNotice("Couldn't load the lanes. Check your connection and try again."));
    return () => {
      live = false;
    };
  }, [step, days]);

  // new step: move focus to its heading and scroll the panel to the top
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const toSlot = (message?: string) => {
    setNotice(message ?? null);
    setStart(undefined);
    setDays(null);
    setHold(null);
    setStep("slot");
  };

  const onExpire = useCallback(() => {
    setCheckout(false);
    setNotice("Your 10-minute hold ran out, so the lane went back on the board. Pick a time again.");
    setStart(undefined);
    setDays(null);
    setHold(null);
    setStep("slot");
  }, []);

  const next = async () => {
    setNotice(null);
    if (step === "experience" && packageId) setStep("slot");
    else if (step === "slot" && date && start) setStep("details");
    else if (step === "details" && pkg && date && start) {
      const parsed = detailsSchema.safeParse(form);
      if (!parsed.success) {
        const e: DetailsErrors = {};
        for (const issue of parsed.error.issues) e[issue.path[0] as keyof DetailsErrors] ??= issue.message;
        setErrors(e);
        return;
      }
      setErrors({});
      setDetails(parsed.data);
      setBusy(true);
      try {
        const { consent: _c, ...customer } = parsed.data;
        void _c;
        const h = await bookingApi.hold({
          packageId: pkg.id,
          date,
          start,
          customer,
          consent: true,
          ...(advance ? { advance } : {}),
        });
        setHold(h);
        setStep("pay");
      } catch (err) {
        toSlot(err instanceof BookingError ? err.message : "Something went wrong. Try again.");
      } finally {
        setBusy(false);
      }
    } else if (step === "pay" && hold) {
      void startPayment(hold);
    }
  };

  const back = () => {
    setNotice(null);
    if (step === "slot") setStep("experience");
    else if (step === "details") setStep("slot");
    else if (step === "pay") {
      if (hold) void bookingApi.release(hold.bookingId);
      setHold(null);
      setStep("details");
    }
  };

  /**
   * Pay. The hold's order is for the amount chosen when it was made; if the visitor has
   * since picked another option (full ↔ advance), swap the hold for one with the new
   * amount first (same lane, new order), then open the checkout.
   */
  const startPayment = async (current: HoldResponse) => {
    if (!pkg || !date || !start || !details) return;
    let h = current;
    if (h.advance !== advance) {
      setBusy(true);
      setNotice(null);
      try {
        await bookingApi.release(h.bookingId);
        const { consent: _c, ...customer } = details;
        void _c;
        h = await bookingApi.hold({
          packageId: pkg.id,
          date,
          start,
          customer,
          consent: true,
          ...(advance ? { advance } : {}),
        });
        setHold(h);
      } catch (err) {
        toSlot(err instanceof BookingError ? err.message : "Something went wrong. Try again.");
        return;
      } finally {
        setBusy(false);
      }
    }
    if (h.payment.provider === "razorpay") await payWithRazorpay(h);
    else setCheckout(true);
  };

  /** The gateway said "paid": the server verifies it and confirms the lane. */
  const confirmPayment = async (
    h: HoldResponse,
    payment: { orderId: string; paymentId: string; signature: string },
  ) => {
    setBusy(true);
    try {
      const b = await bookingApi.confirm({ bookingId: h.bookingId, payment });
      setBooking(b);
      setCheckout(false);
      setStep("done");
      sfx("bell", { gain: 0.5 });
    } catch (err) {
      setCheckout(false);
      if (err instanceof BookingError && err.code === "hold_expired") onExpire();
      else if (err instanceof BookingError && err.code === "refunded") toSlot(err.message);
      else
        setNotice(
          err instanceof BookingError && err.code !== "network"
            ? err.message
            : "We couldn't confirm the payment yet. Don't pay again: if money left your account, your lane is confirmed by email within a few minutes.",
        );
    } finally {
      setBusy(false);
    }
  };

  /** Test checkout (no gateway configured, local only). */
  const pay = (method: string) =>
    hold &&
    confirmPayment(hold, {
      orderId: hold.payment.orderId,
      paymentId: `pay_mock_${method.slice(0, 4).toLowerCase()}${Date.now().toString(36)}`,
      signature: "mock",
    });

  /**
   * Razorpay Checkout. It draws its own full-screen layer on <body>, which a modal
   * <dialog> (the drawer) would cover and make inert, so the drawer steps down to a
   * non-modal dialog while checkout is open and back up afterwards.
   */
  const payWithRazorpay = async (hold: HoldResponse) => {
    if (!pkg || !date || !start || !details || hold.payment.provider !== "razorpay" || !hold.payment.keyId) return;
    setBusy(true);
    setNotice(null);
    const dlg = root.current?.closest("dialog");
    const lifted = !!dlg?.open && dlg.matches(":modal");
    if (lifted && dlg) {
      dlg.dataset.lifted = "";
      dlg.close();
      dlg.show();
    }
    try {
      const result = await openCheckout({
        keyId: hold.payment.keyId,
        orderId: hold.payment.orderId,
        amount: hold.amount,
        description: `${pkg.name} · ${dateLabel(date).short}, ${timeLabel(start)}${
          hold.advance ? ` · advance (${formatINR((hold.total - hold.amount) / 100)} at the counter)` : ""
        }`,
        prefill: { name: details.name, email: details.email, contact: `+91${details.phone}` },
        timeout: (new Date(hold.holdExpiresAt).getTime() - Date.now()) / 1000,
      });
      if (result.kind === "paid") await confirmPayment(hold, result);
      else if (result.failed) setNotice("Payment didn't go through. Your lane is still held, so try again.");
    } catch {
      setNotice("Couldn't open the payment window. Check your connection and try again.");
    } finally {
      if (lifted && dlg?.isConnected && dlg.open) {
        dlg.close();
        dlg.showModal();
      }
      setBusy(false);
    }
  };

  if (!BOOKINGS_ENABLED) return <BookingsOff />;

  const canContinue =
    !busy &&
    ((step === "experience" && !!packageId) ||
      (step === "slot" && !!date && !!start) ||
      step === "details" ||
      (step === "pay" && !!hold));
  const cta =
    step === "pay" && pkg
      ? advance
        ? `Pay ${formatINR(advance)} advance`
        : `Pay ${formatINR(pkg.price)}`
      : step === "details"
        ? busy
          ? "Holding your lane…"
          : "Hold lane & review"
        : "Continue";
  const title = step === "done" ? "You're booked" : STEPS[stepIndex].title;
  const summary = [pkg?.name, date && dateLabel(date).short, start && timeLabel(start)].filter(Boolean).join(" · ");

  return (
    <div ref={root} className={`relative flex flex-col bg-ink ${variant === "drawer" ? "h-full" : "min-h-[640px]"}`}>
      <header className="border-b border-steel/60 px-5 pt-5 pb-4 sm:px-7">
        <div className="flex items-center justify-between gap-4">
          <ol className="flex flex-1 gap-1.5" aria-label="Booking steps">
            {STEPS.map((s, i) => (
              <li key={s.id} className="flex-1">
                <span
                  className={`block h-1 ${i < stepIndex || step === "done" ? "bg-red" : i === stepIndex ? "bg-bone" : "bg-steel"}`}
                />
                <span
                  className={`eyebrow mt-2 hidden text-[0.6rem] sm:block ${i === stepIndex ? "text-bone" : "text-mute"}`}
                  aria-current={i === stepIndex ? "step" : undefined}
                >
                  {String(i + 1).padStart(2, "0")} {s.label}
                </span>
              </li>
            ))}
          </ol>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex size-10 shrink-0 items-center justify-center border border-steel text-bone"
              aria-label="Close booking"
            >
              <CloseIcon className="size-5" />
            </button>
          )}
        </div>
        <h2
          ref={heading}
          tabIndex={-1}
          className="font-display mt-4 text-[2rem] leading-none font-extrabold uppercase focus:outline-none sm:text-4xl"
        >
          {title}
        </h2>
      </header>

      {notice && (
        <div role="alert" className="border-b border-red/40 bg-red/10 px-5 py-3 text-sm text-bone sm:px-7">
          {notice}
        </div>
      )}

      <div ref={body} data-lenis-prevent className="flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-7">
        {step === "experience" && <StepExperience packages={LIVE} value={packageId} onChange={setPackageId} />}
        {step === "slot" && (
          <StepSlot
            days={days}
            date={date}
            start={start}
            today={days?.[0]?.date}
            onDate={(d) => {
              setDate(d);
              setStart(undefined);
            }}
            onStart={setStart}
          />
        )}
        {step === "details" && pkg && (
          <StepDetails
            pkg={pkg}
            value={form}
            errors={errors}
            onChange={(patch) => {
              setForm((f) => ({ ...f, ...patch }));
              setErrors((e) => {
                const copy = { ...e };
                for (const k of Object.keys(patch)) delete copy[k as keyof DetailsErrors];
                return copy;
              });
            }}
          />
        )}
        {step === "pay" && pkg && date && start && details && hold && (
          <StepPay
            pkg={pkg}
            date={date}
            start={start}
            details={details}
            expiresAt={hold.holdExpiresAt}
            onExpire={onExpire}
            advance={advance}
            onAdvance={setAdvance}
          />
        )}
        {step === "done" && booking && (
          <RangePass
            booking={booking}
            demo={
              hold?.payment.provider === "mock" ||
              (hold?.payment.provider === "razorpay" && !!hold.payment.keyId?.startsWith("rzp_test_"))
            }
          />
        )}
      </div>

      {step !== "done" ? (
        <footer className="flex flex-col gap-3 border-t border-steel/60 bg-ink-2/70 px-5 py-4 sm:px-7">
          {summary && <p className="data truncate text-xs text-mute">{summary}</p>}
          <div className="flex items-center gap-3">
            {step !== "experience" && (
              <button
                type="button"
                onClick={back}
                disabled={busy}
                className="inline-flex h-12 items-center gap-2 border border-steel px-4 text-bone disabled:opacity-40"
                aria-label="Back"
              >
                <ArrowRightIcon className="size-5 rotate-180" />
              </button>
            )}
            <Button
              className="flex-1"
              onClick={next}
              disabled={!canContinue}
              icon={step === "pay" ? "crosshair" : "arrow"}
            >
              {cta}
            </Button>
          </div>
        </footer>
      ) : (
        <footer className="border-t border-steel/60 px-5 py-4 sm:px-7">
          {onClose ? (
            <Button variant="secondary" className="w-full" icon="none" onClick={onClose}>
              Done
            </Button>
          ) : (
            <ButtonLink href="/" variant="secondary" className="w-full" icon="arrow">
              Back to the range
            </ButtonLink>
          )}
        </footer>
      )}

      {checkout && hold && pkg && (
        <MockCheckout
          amount={hold.amount / 100}
          busy={busy}
          onPay={pay}
          onFail={() => {
            setCheckout(false);
            setNotice("Payment didn't go through. Your lane is still held, so try again.");
          }}
          onCancel={() => setCheckout(false)}
        />
      )}
    </div>
  );
}

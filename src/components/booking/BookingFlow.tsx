"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Button } from "@/components/ui/Button";
import { ArrowRightIcon, CloseIcon, PhoneIcon, WhatsAppIcon } from "@/components/ui/icons";
import { PACKAGES, formatINR } from "@/content/packages";
import { SITE } from "@/content/site";
import { bookingApi } from "@/lib/booking/api";
import { BOOKING, BOOKINGS_ENABLED } from "@/lib/booking/config";
import { batchesLabel, groupPlan, isGroup, planFor, priceFor, type NoFit } from "@/lib/booking/plan";
import { useLiveRefresh } from "@/lib/live-refresh";
import { detailsSchema, emptyForm, type Details, type FormState } from "@/lib/booking/schema";
import { addHours, dateLabel, timeLabel } from "@/lib/booking/slots";
import { BookingError, type Booking, type DayAvailability, type HoldResponse } from "@/lib/booking/types";
import { FlowDialog } from "./FlowDialog";
import { GroupSize } from "./GroupSize";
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
  // the Group package: how many people (one lane each; batches when more than the lanes)
  const [people, setPeople] = useState<number>(BOOKING.group.minPeople);
  const group = !!pkg && isGroup(pkg);
  const plan = pkg ? planFor(pkg, people) : { people: 1, lanes: 1, hours: 1 };
  const price = pkg ? priceFor(pkg, people) : 0;
  /** Our own popups: a group in batches, or more people than we take online. */
  const [popup, setPopup] = useState<"batches" | "too-many" | null>(null);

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

  // while the times are on screen, keep them current: every 30 seconds (tab visible), and
  // at once when the visitor comes back to the tab. Lanes booked meanwhile (online, or at
  // the counter) disappear without a reload; StepSlot re-reads a month it shows too.
  const [freshKey, setFreshKey] = useState(0);
  const refreshDays = useCallback(() => {
    bookingApi.availability().then(
      (res) => {
        daysAt.current = Date.now();
        setDays(res);
        setFreshKey((k) => k + 1);
        // past midnight the strip moves on: a day that left it isn't bookable any more
        setDate((d) => (d && d < res[0].date ? firstOpenDate(res) : d));
      },
      () => undefined, // keep what's shown; the next refresh tries again
    );
  }, []);
  useLiveRefresh(refreshDays, 30_000, step === "slot");

  /** Why a time doesn't work for this booking, in words (`now`: it worked a moment ago). */
  const whyNot = useCallback(
    (start: string, fit: NoFit, now: boolean) => {
      const t = timeLabel(start);
      if (fit.why === "short") {
        const lanesFree = `${timeLabel(fit.at)} has only ${fit.free} lane${fit.free === 1 ? "" : "s"} free${now ? " now" : ""}`;
        return group
          ? `${lanesFree}; your group needs ${plan.lanes}${plan.hours > 1 ? " in each hour" : ""}. Pick another time.`
          : `${lanesFree}. ${pkg?.name ?? "This package"} needs ${plan.lanes}, one for each of you. Pick another time.`;
      }
      if (fit.why === "past") return `${t} has just closed for booking. Pick another time.`;
      if (fit.why === "full") return `${t} ${now ? "just filled up" : "is full"}. Pick another time.`;
      return `${plan.hours} batches from ${t} would run past closing. Pick an earlier time.`;
    },
    [group, pkg?.name, plan.hours, plan.lanes],
  );

  /** The chosen time stopped fitting while they looked (or the group grew): unpick it and say so. */
  const onTaken = useCallback(
    (start: string, fit: NoFit) => {
      setStart(undefined);
      setNotice(whyNot(start, fit, true));
    },
    [whyNot],
  );

  /** People changed (Group): new advance, and the batches popup the first time it goes past the lanes. */
  const changePeople = (n: number) => {
    const { minPeople, maxPeople } = BOOKING.group;
    if (n > maxPeople) return setPopup("too-many");
    const next = Math.max(minPeople, n);
    if (groupPlan(next).hours > 1 && groupPlan(people).hours === 1) setPopup("batches");
    setPeople(next);
    setAdvance(undefined);
    setNotice(null);
  };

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
          ...(group ? { people } : {}),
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
          ...(group ? { people } : {}),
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
        description: `${pkg.name}${group ? ` × ${people}` : ""} · ${dateLabel(date).short}, ${timeLabel(start)}${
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
        : `Pay ${formatINR(price)}`
      : step === "details"
        ? busy
          ? "Holding your lane…"
          : "Hold lane & review"
        : "Continue";
  const title = step === "done" ? "You're booked" : STEPS[stepIndex].title;
  const summary = [
    pkg?.name,
    group && `${people} people`,
    date && dateLabel(date).short,
    start && (plan.hours > 1 ? `${timeLabel(start)}–${timeLabel(addHours(start, plan.hours))}` : timeLabel(start)),
  ]
    .filter(Boolean)
    .join(" · ");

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
        {step === "experience" && (
          <StepExperience
            packages={LIVE}
            value={packageId}
            onChange={(id) => {
              setPackageId(id);
              setAdvance(undefined);
            }}
          />
        )}
        {step === "slot" && group && pkg && (
          <div className="mb-7">
            <GroupSize
              people={people}
              pricePerPerson={pkg.price}
              onChange={changePeople}
              onTooMany={() => setPopup("too-many")}
            />
          </div>
        )}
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
            onStart={(s) => {
              setStart(s);
              setNotice(null);
            }}
            onTaken={onTaken}
            freshKey={freshKey}
            plan={plan}
            onShort={(st, fit) => setNotice(whyNot(st, fit, false))}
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
            price={price}
            plan={plan}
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

      {popup === "batches" && (
        <FlowDialog
          eyebrow={`Group of ${people}`}
          title={`${plan.hours} batches, back to back`}
          onClose={() => setPopup(null)}
          actions={
            <>
              <Button icon="none" className="w-full" onClick={() => setPopup(null)}>
                Got it
              </Button>
              <Button
                variant="secondary"
                icon="none"
                className="w-full"
                onClick={() => {
                  setPopup(null);
                  changePeople(BOOKING.lanes);
                }}
              >
                Make it {BOOKING.lanes} people
              </Button>
            </>
          }
        >
          <p>
            The range has {BOOKING.lanes} lanes, so your {people} shooters go in {batchesLabel(plan)}: the first batch
            shoots for an hour, then the next. That&apos;s {plan.hours} hours in all, one booking, one payment.
          </p>
          <p className="text-mute">
            Pick a start time: only times with {plan.lanes} lanes free for{" "}
            {plan.hours === 2 ? "both hours" : `all ${plan.hours} hours`} are open.
          </p>
        </FlowDialog>
      )}
      {popup === "too-many" && (
        <FlowDialog
          eyebrow="Big group"
          title={`More than ${BOOKING.group.maxPeople} people?`}
          onClose={() => setPopup(null)}
          actions={
            <>
              <ButtonLink
                href={whatsappHref(
                  `Hi Trix Arena! We're a group of more than ${BOOKING.group.maxPeople} people${date ? `, thinking of ${dateLabel(date).long}` : ""}. Can you help us book?`,
                )}
                target="_blank"
                rel="noreferrer"
                icon="none"
                className="w-full"
              >
                <span className="inline-flex items-center gap-2.5">
                  <WhatsAppIcon className="size-5" /> WhatsApp us
                </span>
              </ButtonLink>
              <ButtonLink href={telHref()} variant="secondary" icon="none" className="w-full">
                <span className="inline-flex items-center gap-2.5">
                  <PhoneIcon className="size-5" /> Call {SITE.phone.primary}
                </span>
              </ButtonLink>
              <button
                type="button"
                onClick={() => setPopup(null)}
                className="mt-1 self-center text-sm text-mute underline underline-offset-4 hover:text-bone"
              >
                Back
              </button>
            </>
          }
        >
          <p>
            Online booking takes up to {BOOKING.group.maxPeople} people (
            {Math.ceil(BOOKING.group.maxPeople / BOOKING.lanes)} batches of {BOOKING.lanes}). For a bigger group, call
            or WhatsApp us and we&apos;ll plan the batches with you.
          </p>
        </FlowDialog>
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

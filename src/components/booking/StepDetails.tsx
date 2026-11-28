import Link from "next/link";
import type { Package } from "@/content/packages";
import type { DetailsInput, FormState } from "@/lib/booking/schema";
import { Field } from "./Field";

export type DetailsErrors = Partial<Record<keyof DetailsInput, string>>;

/** Step 3: who's shooting. Duo bookings name both players for the Range Pass. */
export function StepDetails({
  pkg,
  value,
  errors,
  onChange,
}: {
  pkg: Package;
  value: FormState;
  errors: DetailsErrors;
  onChange: (patch: Partial<FormState>) => void;
}) {
  const duo = pkg.format === "duo";
  return (
    <div className="flex flex-col gap-5">
      <Field
        id="bk-name"
        label="Your name"
        autoComplete="name"
        value={value.name}
        onChange={(e) => onChange({ name: e.target.value })}
        error={errors.name}
        placeholder="As it should read on your pass"
      />
      <Field
        id="bk-phone"
        label="Mobile"
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        prefix="+91"
        value={value.phone}
        onChange={(e) => onChange({ phone: e.target.value })}
        error={errors.phone}
        hint="For your booking confirmation and a reminder."
        placeholder="98765 43210"
      />
      <Field
        id="bk-email"
        label="Email"
        type="email"
        autoComplete="email"
        value={value.email}
        onChange={(e) => onChange({ email: e.target.value })}
        error={errors.email}
        placeholder="you@example.com"
      />

      {duo && (
        <div className="border border-steel p-4">
          <span className="eyebrow text-mute">Name the players · optional</span>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field
              id="bk-blue"
              label="Player Blue"
              value={value.blueName ?? ""}
              onChange={(e) => onChange({ blueName: e.target.value })}
              error={errors.blueName}
              placeholder={value.name.split(" ")[0] || "You"}
              className="[&_label]:text-blue"
            />
            <Field
              id="bk-red"
              label="Player Red"
              value={value.redName ?? ""}
              onChange={(e) => onChange({ redName: e.target.value })}
              error={errors.redName}
              placeholder="Your partner"
              className="[&_label]:text-red"
            />
          </div>
          <p className="mt-3 text-xs text-mute">They go on the Range Pass: “Blue vs Red”.</p>
        </div>
      )}

      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={value.consent}
          onChange={(e) => onChange({ consent: e.target.checked })}
          aria-invalid={!!errors.consent}
          aria-describedby={errors.consent ? "bk-consent-err" : undefined}
          className="mt-0.5 size-5 shrink-0 accent-red-cta"
        />
        <span className="text-sm text-bone/85">
          I&apos;ll follow the range officer and the{" "}
          <Link href="/#safety" className="underline underline-offset-2" target="_blank">
            range rules
          </Link>
          , and I&apos;ve read the{" "}
          <Link href="/refund-policy" prefetch={false} className="underline underline-offset-2" target="_blank">
            cancellation policy
          </Link>
          .
        </span>
      </label>
      {errors.consent && (
        <span id="bk-consent-err" role="alert" className="-mt-3 text-xs text-red">
          {errors.consent}
        </span>
      )}
    </div>
  );
}

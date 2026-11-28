import type { InputHTMLAttributes, ReactNode } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
  prefix?: ReactNode;
};

/** Labelled input in the range's style: mono label, plate input, red error line. */
export function Field({ label, error, hint, prefix, id, className = "", ...rest }: Props) {
  const errId = error ? `${id}-err` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={id} className="eyebrow text-mute">
        {label}
      </label>
      <div
        className={`flex items-stretch border bg-ink-2 transition-colors focus-within:border-blue ${
          error ? "border-red" : "border-steel"
        }`}
      >
        {prefix && (
          <span className="data flex items-center border-r border-steel px-3 text-sm text-mute">{prefix}</span>
        )}
        <input
          id={id}
          aria-invalid={!!error}
          aria-describedby={[errId, hintId].filter(Boolean).join(" ") || undefined}
          className="min-w-0 flex-1 bg-transparent px-3.5 py-3 text-bone placeholder:text-mute/60 focus:outline-none"
          {...rest}
        />
      </div>
      {hint && !error && (
        <span id={hintId} className="text-xs text-mute">
          {hint}
        </span>
      )}
      {error && (
        <span id={errId} role="alert" className="text-xs text-red">
          {error}
        </span>
      )}
    </div>
  );
}

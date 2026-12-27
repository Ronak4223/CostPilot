/**
 * Small building blocks (button, card, badge, form fields) so every page looks and behaves the same.
 * They are plain Tailwind classes on plain HTML elements: easy to read, accessible by default.
 */
import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

const buttonBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const buttonStyles = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  secondary: "border border-field bg-white text-ink hover:bg-surface",
  ghost: "text-brand hover:bg-brand-soft",
  danger: "border border-field bg-white text-danger hover:bg-danger-soft",
} as const;
type ButtonVariant = keyof typeof buttonStyles;

export function Button({ variant = "primary", className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return <button type="button" className={cx(buttonBase, buttonStyles[variant], className)} {...props} />;
}

export function ButtonLink({ variant = "primary", className, ...props }: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return <Link className={cx(buttonBase, buttonStyles[variant], className)} {...props} />;
}

export function Card({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div className={cx("rounded-[var(--radius-card)] border border-line bg-white shadow-card", className)} {...props}>
      {children}
    </div>
  );
}

export type BadgeTone = "neutral" | "teal" | "amber" | "brand" | "danger";
const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-surface text-ink-soft border-line",
  teal: "bg-teal-soft text-teal border-teal/20",
  amber: "bg-amber-soft text-amber border-amber/20",
  brand: "bg-brand-soft text-brand-dark border-brand/20",
  danger: "bg-danger-soft text-danger border-danger/20",
};

export function Badge({ tone = "neutral", children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold", badgeTones[tone], className)}>
      {children}
    </span>
  );
}

const fieldBase =
  "w-full min-h-11 rounded-[var(--radius-control)] border border-field bg-white px-3 text-[15px] text-ink placeholder:text-muted disabled:bg-surface";

export function TextInput({ className, ...props }: ComponentProps<"input">) {
  return <input className={cx(fieldBase, className)} {...props} />;
}

export function SelectInput({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select className={cx(fieldBase, "pr-8", className)} {...props}>
      {children}
    </select>
  );
}

export function TextArea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cx(fieldBase, "min-h-32 py-2.5 leading-relaxed", className)} {...props} />;
}

/** A label + control + help text + error, wired together with the right ARIA attributes. */
export function Field({
  id,
  label,
  help,
  error,
  badge,
  children,
}: {
  id: string;
  label: string;
  help?: string;
  error?: string;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          {label}
        </label>
        {badge}
      </div>
      {children}
      {help && !error && (
        <p id={`${id}-help`} className="text-sm leading-snug text-muted">
          {help}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function SectionHeading({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="max-w-2xl">
      {eyebrow && <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-teal">{eyebrow}</p>}
      <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h2>
      {children && <p className="mt-3 text-lg text-ink-soft">{children}</p>}
    </div>
  );
}

import Link from "next/link";
import { ButtonLink } from "./ui";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-ink" aria-label="CostPilot home">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <rect width="26" height="26" rx="6" fill="#1D4ED8" />
        <path d="M6 15.5 L20 7 L14.5 20 L12 15 Z" fill="#fff" />
      </svg>
      CostPilot
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-3">
          <Link href="/#how-it-works" className="hidden rounded px-3 py-2 text-[15px] font-medium text-ink-soft hover:text-ink sm:block">
            How it works
          </Link>
          <Link href="/#faq" className="hidden rounded px-3 py-2 text-[15px] font-medium text-ink-soft hover:text-ink sm:block">
            FAQ
          </Link>
          <ButtonLink href="/check" className="min-h-10 px-4">
            Check my costs
          </ButtonLink>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-ink-soft sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          CostPilot is a free tool from <span className="font-semibold text-ink">Meterline</span> (a fictional company created for an internship
          assignment). Figures are estimates, not quotes.
        </p>
        <nav aria-label="Footer" className="flex gap-4">
          <Link href="/privacy" className="font-medium text-brand underline underline-offset-2 hover:no-underline">
            Privacy
          </Link>
          <Link href="/check" className="font-medium text-brand underline underline-offset-2 hover:no-underline">
            Start
          </Link>
        </nav>
      </div>
    </footer>
  );
}

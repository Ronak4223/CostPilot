import { ButtonLink } from "@/components/ui";

export default function ReportNotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <h1 className="text-3xl font-bold">We couldn&apos;t find that report</h1>
      <p className="mt-3 text-lg text-ink-soft">The link may be mistyped or incomplete. Report links are long and random on purpose.</p>
      <ButtonLink href="/check" className="mt-6">
        Create your own report
      </ButtonLink>
    </div>
  );
}

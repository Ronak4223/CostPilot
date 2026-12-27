import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-3 text-lg text-ink-soft">That page doesn&apos;t exist. You can start a cost check instead.</p>
      <ButtonLink href="/check" className="mt-6">
        Check my costs
      </ButtonLink>
    </div>
  );
}

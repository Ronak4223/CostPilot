import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Privacy</h1>
      <p className="mt-3 text-lg text-ink-soft">Plain-English summary of what CostPilot stores, where, and why. CostPilot is an internship demo project from a fictional company, but it is built to behave as described here.</p>

      <div className="mt-8 flex flex-col gap-8 text-[16px] text-ink-soft">
        <section>
          <h2 className="text-xl font-bold text-ink">In your browser</h2>
          <p className="mt-2">Your workload form is kept in your browser&apos;s local storage so a refresh does not erase it. It stays on your device, can be cleared with the &quot;Clear the form&quot; button, and is not sent to us when you calculate.</p>
        </section>
        <section>
          <h2 className="text-xl font-bold text-ink">Plain-English intake</h2>
          <p className="mt-2">
            If you use it, the text you type is sent from our server to Google&apos;s Gemini API to extract workload fields. CostPilot does not store the text. Because we use Google&apos;s free API tier, Google&apos;s own terms apply to how it
            handles content on that tier, so please do not paste secrets, personal data or confidential customer information. The feature is optional; the manual form always works.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-bold text-ink">If you save a report</h2>
          <ul className="mt-2 list-disc pl-6">
            <li>
              <strong className="text-ink">Public report:</strong> your workloads (models, volumes, token counts, task type), the results and the date. Names you gave workloads are replaced with &quot;Workload 1, 2…&quot;. Anyone who has the long random link can view it, and it is
              marked not to be indexed by search engines.
            </li>
            <li>
              <strong className="text-ink">Private lead record:</strong> your email, and the optional company, role and spend band you enter, plus whether you asked for a call or price-change updates. This is stored separately from the report and is never shown on it. If you ask for a call, your email, company, role and spend band are also emailed to the site owner so someone can follow up.
            </li>
            <li>
              <strong className="text-ink">Abuse protection:</strong> a salted hash of your IP address is kept briefly to limit how often one connection can use the AI feature and the save form. We do not store your raw IP address.
            </li>
          </ul>
        </section>
        <section>
          <h2 className="text-xl font-bold text-ink">Who handles the data</h2>
          <p className="mt-2">Hosting on Vercel, the database on Neon, email delivery through Resend, and plain-English intake through Google&apos;s Gemini API. Email is sent only when you save a report, and only if sending is configured and succeeds; the page tells you honestly when it is not.</p>
        </section>
        <section>
          <h2 className="text-xl font-bold text-ink">Deleting your data</h2>
          <p className="mt-2">To have a report or your lead record deleted, contact the project owner through the repository linked in the README, including your report link.</p>
        </section>
      </div>
    </div>
  );
}

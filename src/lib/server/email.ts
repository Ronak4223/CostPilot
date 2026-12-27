/**
 * Transactional email through Resend's HTTP API.
 *
 * Honesty rule: we only ever report "sent" when Resend accepted the message. If no key is configured,
 * or Resend refuses (for example, in test mode it only delivers to the account owner), we say so and
 * the page shows the report link instead.
 */
export type EmailStatus = "sent" | "not_configured" | "failed" | "skipped";

export interface EmailOutcome {
  status: EmailStatus;
  message: string;
}

export interface EmailDeps {
  apiKey?: string;
  from?: string;
  fetchImpl?: typeof fetch;
}

export interface ReportEmailParams {
  to: string;
  reportUrl: string;
  monthlySavings: number;
  annualSavings: number;
  intent: "save" | "call" | "price_alerts";
}

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export function buildEmail(p: ReportEmailParams): { subject: string; text: string; html: string } {
  const headline =
    p.monthlySavings >= 50
      ? `Your estimated savings: about ${money(p.annualSavings)} a year (${money(p.monthlySavings)} a month).`
      : "Your setup looks efficient: we found little to save at today's prices.";
  const extra =
    p.intent === "call"
      ? "You asked for a call about Meterline's committed capacity. We have recorded your request."
      : p.intent === "price_alerts"
        ? "We have recorded your interest in price-change updates. Automatic alerts are not switched on in this version."
        : "";
  const caveat = "These are estimates built from published prices and editable assumptions, not guarantees. Test any change on your own prompts.";
  const subject = p.monthlySavings >= 50 ? `Your CostPilot report: about ${money(p.annualSavings)}/year in estimated savings` : "Your CostPilot report";
  const text = [headline, extra, `View your report: ${p.reportUrl}`, caveat].filter(Boolean).join("\n\n");
  const html = `<div style="font-family:Arial,sans-serif;color:#0F1E33;max-width:520px">
<h2 style="margin:0 0 12px">CostPilot</h2>
<p>${escapeHtml(headline)}</p>
${extra ? `<p>${escapeHtml(extra)}</p>` : ""}
<p><a href="${escapeHtml(p.reportUrl)}" style="color:#1D4ED8">View your report</a></p>
<p style="color:#44546A;font-size:13px">${escapeHtml(caveat)}</p></div>`;
  return { subject, text, html };
}

export async function sendReportEmail(params: ReportEmailParams, deps: EmailDeps): Promise<EmailOutcome> {
  if (!deps.apiKey) {
    return { status: "not_configured", message: "Email sending is not set up on this server, so no email was sent." };
  }
  const doFetch = deps.fetchImpl ?? fetch;
  const email = buildEmail(params);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await doFetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${deps.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: deps.from ?? "CostPilot <onboarding@resend.dev>",
        to: [params.to],
        subject: email.subject,
        text: email.text,
        html: email.html,
      }),
      signal: controller.signal,
    });
    if (response.ok) return { status: "sent", message: "We emailed you a link to this report." };
    let detail = "";
    try {
      detail = String(((await response.json()) as { message?: string }).message ?? "");
    } catch {
      /* ignore body parse problems */
    }
    if (response.status === 403 || response.status === 422) {
      return {
        status: "failed",
        message: "The email provider is in test mode or the sender domain is not verified yet, so it could not deliver to your address.",
      };
    }
    return { status: "failed", message: `The email provider rejected the message${detail ? ` (${detail.slice(0, 120)})` : ""}.` };
  } catch {
    return { status: "failed", message: "We could not reach the email provider, so no email was sent." };
  } finally {
    clearTimeout(timer);
  }
}

export interface OwnerNotificationParams {
  ownerEmail: string;
  lead: { email: string; company?: string; role?: string; spendBand?: string };
  reportUrl: string;
  monthlySavings: number;
  annualSavings: number;
}

/**
 * Tells the site owner that someone asked for a call. This is how a "request a call" click actually reaches a human.
 * It never affects the visitor's response: any failure is swallowed.
 */
export async function sendOwnerNotification(params: OwnerNotificationParams, deps: EmailDeps): Promise<EmailOutcome> {
  if (!deps.apiKey) return { status: "not_configured", message: "Email sending is not set up." };
  const doFetch = deps.fetchImpl ?? fetch;
  const l = params.lead;
  const text = [
    "A CostPilot visitor asked for a Meterline call.",
    `Email: ${l.email}`,
    `Company: ${l.company || "(not given)"}`,
    `Role: ${l.role || "(not given)"}`,
    `Monthly LLM spend: ${l.spendBand || "(not given)"}`,
    `Estimated savings: about ${money(params.monthlySavings)} a month (${money(params.annualSavings)} a year)`,
    `Their report: ${params.reportUrl}`,
  ].join("\n");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await doFetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${deps.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: deps.from ?? "CostPilot <onboarding@resend.dev>", to: [params.ownerEmail], subject: "CostPilot: call request", text }),
      signal: controller.signal,
    });
    return response.ok ? { status: "sent", message: "Owner notified." } : { status: "failed", message: "Owner notification was rejected." };
  } catch {
    return { status: "failed", message: "Owner notification could not be sent." };
  } finally {
    clearTimeout(timer);
  }
}

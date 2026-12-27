// @vitest-environment jsdom
/**
 * Component tests for the two panels that talk to the server: plain-English intake and save-report.
 * The browser's fetch is replaced with a stand-in in these tests only; the components themselves are real.
 */
import { webcrypto } from "node:crypto";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IntakePanel } from "@/components/check/intake-panel";
import { SavePanel } from "@/components/results/save-panel";
import { newDraft, validateDrafts } from "@/lib/draft";
import { PRESETS } from "@/lib/presets";
import { forgetStoreCacheForTests, getFormState } from "@/lib/store";
import { DEFAULT_ASSUMPTIONS } from "@/lib/types";
import type { Intent } from "@/lib/validation";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement;
const fetchMock = vi.fn();

async function mount(element: React.ReactElement) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(element));
}
beforeEach(() => {
  if (!globalThis.crypto?.randomUUID) vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  window.localStorage.clear();
  forgetStoreCacheForTests();
});
afterEach(async () => {
  if (root) await act(async () => root!.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

const reply = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));

async function setValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function clickButton(text: string) {
  const button = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes(text));
  if (!button) throw new Error(`No button "${text}"`);
  await act(async () => button.click());
}

describe("IntakePanel", () => {
  const description = "We run a support bot with 40,000 chats a month on a powerful GPT model.";

  it("on success: fills the form with the AI's suggestions, keeps their provenance, and demands a review", async () => {
    const suggested = newDraft({ ...PRESETS[0].build(), requestsPerMonth: 40_000, provenance: { requestsPerMonth: "stated", quality: "missing" }, quality: null });
    fetchMock.mockImplementation(() => reply(200, { ok: true, workloads: [suggested], notes: ["Is the volume per month?"] }));
    const onDone = vi.fn();
    await mount(<IntakePanel onDone={onDone} />);
    await setValue(container.querySelector("textarea")!, description);
    await clickButton("Fill in the form for me");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/intake");
    expect(JSON.parse(String(init.body))).toEqual({ description });

    const state = getFormState();
    expect(state.workloads).toHaveLength(1);
    expect(state.workloads[0].provenance).toEqual({ requestsPerMonth: "stated", quality: "missing" });
    expect(state.reviewPending).toBe(true);
    expect(state.calculated).toBe(false);
    expect(state.intakeNotes).toEqual(["Is the volume per month?"]);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("asks before replacing workloads the visitor already typed, and keeps them if told to", async () => {
    const mine = { ...PRESETS[0].build(), label: "My own support bot" };
    window.localStorage.setItem("costpilot:form:v1", JSON.stringify({ version: 1, workloads: [mine], assumptions: DEFAULT_ASSUMPTIONS, reviewPending: false, intakeNotes: [], calculated: false }));
    forgetStoreCacheForTests();
    fetchMock.mockImplementation(() => reply(200, { ok: true, workloads: [newDraft({ label: "From AI" })], notes: [] }));
    await mount(<IntakePanel onDone={vi.fn()} />);
    await setValue(container.querySelector("textarea")!, description);
    await clickButton("Fill in the form for me");
    expect(container.textContent).toContain("You already have workloads in the form");
    expect(getFormState().workloads[0].label).toBe("My own support bot"); // nothing replaced yet
    await clickButton("Keep my workloads");
    expect(getFormState().workloads[0].label).toBe("My own support bot");
    expect(getFormState().reviewPending).toBe(false);

    await clickButton("Fill in the form for me");
    await clickButton("Replace my workloads");
    expect(getFormState().workloads[0].label).toBe("From AI");
    expect(getFormState().reviewPending).toBe(true);
  });

  it("when the server says AI is unavailable: shows its message and leaves the form untouched", async () => {
    fetchMock.mockImplementation(() => reply(503, { ok: false, reason: "not_configured", message: "AI intake is not switched on for this site. You can continue by filling in the form manually." }));
    const before = JSON.stringify(getFormState().workloads);
    await mount(<IntakePanel onDone={vi.fn()} />);
    await setValue(container.querySelector("textarea")!, description);
    await clickButton("Fill in the form for me");
    expect(container.querySelector("[role=alert]")?.textContent).toContain("not switched on");
    expect(JSON.stringify(getFormState().workloads)).toBe(before);
    expect(getFormState().reviewPending).toBe(false);
  });

  it("when the network fails: tells the user to continue manually", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("offline")));
    await mount(<IntakePanel onDone={vi.fn()} />);
    await setValue(container.querySelector("textarea")!, description);
    await clickButton("Fill in the form for me");
    expect(container.querySelector("[role=alert]")?.textContent).toContain("filling in the form manually");
    expect(getFormState().reviewPending).toBe(false);
  });

  it("never trusts a malformed 'ok' response from the server", async () => {
    fetchMock.mockImplementation(() => reply(200, { ok: true, workloads: [{ nonsense: true }], notes: [] }));
    await mount(<IntakePanel onDone={vi.fn()} />);
    await setValue(container.querySelector("textarea")!, description);
    await clickButton("Fill in the form for me");
    expect(container.querySelector("[role=alert]")).not.toBeNull();
    expect(getFormState().reviewPending).toBe(false);
  });

  it("disables the button until there is enough text, and blocks over-long text", async () => {
    await mount(<IntakePanel onDone={vi.fn()} />);
    const button = () => [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Fill in the form"))!;
    expect(button().disabled).toBe(true);
    await setValue(container.querySelector("textarea")!, description);
    expect(button().disabled).toBe(false);
    await setValue(container.querySelector("textarea")!, "x".repeat(2001));
    expect(button().disabled).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("SavePanel", () => {
  const workloads = validateDrafts([PRESETS[1].build()]).workloads;

  function Harness({ initial = "save" as Intent }) {
    const [intent, setIntent] = useState<Intent>(initial);
    return <SavePanel workloads={workloads} assumptions={DEFAULT_ASSUMPTIONS} asOf="2026-12-23" intent={intent} onIntentChange={setIntent} />;
  }
  const email = () => container.querySelector("#save-email") as HTMLInputElement;

  it("rejects an invalid email in the browser without calling the server", async () => {
    await mount(<Harness />);
    await setValue(email(), "not-an-email");
    await clickButton("Save my report");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Enter a valid email address");
  });

  it("sends the workloads, assumptions, normalised contact, intent and an empty honeypot", async () => {
    fetchMock.mockImplementation(() => reply(200, { ok: true, reportId: "x", reportPath: "/report/x", reportUrl: "https://costpilot.test/report/x", email: { status: "sent", message: "We emailed you a link to this report." } }));
    await mount(<Harness initial="call" />);
    await setValue(email(), "  Jane@Example.COM ");
    await setValue(container.querySelector("#save-company") as HTMLInputElement, "Acme");
    await clickButton("request a call");
    const body = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
    expect(body.contact).toMatchObject({ email: "jane@example.com", company: "Acme", intent: "call" });
    expect(body.website).toBe("");
    expect(body.workloads).toHaveLength(1);
    expect(body.assumptions).toEqual(DEFAULT_ASSUMPTIONS);
    expect(body.asOf).toBe("2026-12-23");
    expect(container.textContent).toContain("Your report is saved");
    expect(container.textContent).toContain("We emailed you a link");
  });

  it("is honest when the email could not be sent: it says so and tells the user to keep the link", async () => {
    fetchMock.mockImplementation(() => reply(200, { ok: true, reportId: "x", reportPath: "/report/x", reportUrl: "https://costpilot.test/report/x", email: { status: "failed", message: "The email provider is in test mode, so it could not deliver to your address." } }));
    await mount(<Harness />);
    await setValue(email(), "jane@example.com");
    await clickButton("Save my report");
    expect(container.textContent).toContain("could not deliver to your address");
    expect(container.textContent).toContain("Please keep the link below instead");
    expect(container.textContent).not.toContain("We emailed you a link");
    expect((container.querySelector("input[readonly]") as HTMLInputElement).value).toBe("https://costpilot.test/report/x");
  });

  it("shows the server's explanation and stays on the form when saving fails", async () => {
    fetchMock.mockImplementation(() => reply(429, { ok: false, reason: "rate_limited", message: "Too many saves from your connection. Please try again later." }));
    await mount(<Harness />);
    await setValue(email(), "jane@example.com");
    await clickButton("Save my report");
    expect(container.querySelector("[role=alert]")?.textContent).toContain("Too many saves");
    expect(container.textContent).not.toContain("Your report is saved");
  });
});

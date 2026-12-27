// @vitest-environment jsdom
/**
 * Component tests: the REAL form and results components are mounted in a simulated browser (jsdom).
 * They cover what the engine tests cannot: typing, validation messages, saving to localStorage,
 * surviving a "reload", and the rule that AI suggestions must be reviewed before anything is calculated.
 */
import { webcrypto } from "node:crypto";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CheckClient } from "@/components/check/check-client";
import { ResultsClient } from "@/components/results/results-client";
import { emptyFormState, type FormState } from "@/lib/draft";
import { PRESETS } from "@/lib/presets";
import { forgetStoreCacheForTests } from "@/lib/store";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!globalThis.crypto?.randomUUID) vi.stubGlobal("crypto", webcrypto);

let root: Root | null = null;
let container: HTMLDivElement;

async function mount(element: React.ReactElement) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(element);
  });
}

beforeEach(() => {
  window.localStorage.clear();
  forgetStoreCacheForTests();
  push.mockClear();
});
afterEach(async () => {
  if (root) await act(async () => root!.unmount());
  root = null;
  document.body.innerHTML = "";
});

function inputByLabel(text: string): HTMLInputElement {
  const label = [...container.querySelectorAll("label")].find((l) => l.textContent?.startsWith(text));
  if (!label) throw new Error(`No label starting with "${text}"`);
  return document.getElementById(label.htmlFor) as HTMLInputElement;
}

async function typeInto(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function click(text: string) {
  const button = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes(text));
  if (!button) throw new Error(`No button containing "${text}"`);
  await act(async () => button.click());
}

function seed(state: Partial<FormState>) {
  window.localStorage.setItem("costpilot:form:v1", JSON.stringify({ ...emptyFormState(), ...state }));
  forgetStoreCacheForTests();
}

describe("workload form", () => {
  it("shows labelled fields and saves edits to localStorage, which survive a reload", async () => {
    await mount(<CheckClient />);
    await typeInto(inputByLabel("Requests per month"), "12345");
    const saved = JSON.parse(window.localStorage.getItem("costpilot:form:v1")!);
    expect(saved.workloads[0].requestsPerMonth).toBe(12345);

    // "Reload": throw away the mounted page and the in-memory copy, then mount again.
    await act(async () => root!.unmount());
    document.body.innerHTML = "";
    forgetStoreCacheForTests();
    await mount(<CheckClient />);
    expect(inputByLabel("Requests per month").value).toBe("12345");
  });

  it("blocks calculation and shows a plain-English error when a required number is missing", async () => {
    await mount(<CheckClient />);
    await typeInto(inputByLabel("Requests per month"), "");
    await click("Calculate my savings");
    expect(push).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Enter how many requests you make per month");
    expect(inputByLabel("Requests per month").getAttribute("aria-invalid")).toBe("true");
  });

  it("moves to the results page when everything is valid", async () => {
    await mount(<CheckClient />);
    await click("Calculate my savings");
    expect(push).toHaveBeenCalledWith("/results");
  });

  it("adds a workload from an example preset and lets you remove it", async () => {
    await mount(<CheckClient />);
    await click("Nightly ticket classification");
    expect(container.querySelectorAll("article, [aria-labelledby$='-title']").length).toBe(2);
    await click("Remove");
    expect(container.querySelectorAll("[aria-labelledby$='-title']").length).toBe(1);
  });

  it("makes you confirm AI-suggested values before calculating, and marks them", async () => {
    const draft = PRESETS[0].build();
    draft.provenance = { requestsPerMonth: "inferred", quality: "missing" };
    seed({ workloads: [draft], reviewPending: true, intakeNotes: ["Is the volume per month?"] });
    await mount(<CheckClient />);
    expect(container.textContent).toContain("AI guess: please check");
    expect(container.textContent).toContain("Missing: please fill in");
    expect(container.textContent).toContain("Is the volume per month?");
    const calculate = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Calculate my savings"))!;
    expect(calculate.disabled).toBe(true);

    const box = [...container.querySelectorAll("input[type=checkbox]")].find((c) => c.parentElement?.textContent?.includes("reviewed the AI")) as HTMLInputElement;
    await act(async () => box.click());
    expect(calculate.disabled).toBe(false);

    // Editing a flagged field removes its badge: the user has now vouched for it.
    await typeInto(inputByLabel("Requests per month"), "50000");
    expect(JSON.parse(window.localStorage.getItem("costpilot:form:v1")!).workloads[0].provenance.requestsPerMonth).toBe("user");
  });
});

async function chooseOption(select: HTMLSelectElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function checkboxByLabel(text: string): HTMLInputElement {
  const label = [...container.querySelectorAll("label")].find((l) => l.textContent?.includes(text));
  if (!label) throw new Error(`No checkbox label containing "${text}"`);
  return label.querySelector("input[type=checkbox]") as HTMLInputElement;
}

describe("prompt-caching default follows the provider (C2)", () => {
  it("starts ticked for OpenAI, unticked after switching to Anthropic, and explains why", async () => {
    await mount(<CheckClient />);
    expect(checkboxByLabel("already use prompt caching").checked).toBe(true);
    expect(container.textContent).toContain("caches repeated prompt beginnings automatically");

    await chooseOption(inputByLabel("Current provider") as unknown as HTMLSelectElement, "anthropic");
    expect(checkboxByLabel("already use prompt caching").checked).toBe(false);
    expect(container.textContent).toContain("only caches when your code asks for it");
  });

  it("does not override a choice the visitor made themselves when they change model", async () => {
    await mount(<CheckClient />);
    await act(async () => checkboxByLabel("already use prompt caching").click()); // user unticks
    await chooseOption(inputByLabel("Current provider") as unknown as HTMLSelectElement, "anthropic");
    await act(async () => checkboxByLabel("already use prompt caching").click()); // user ticks
    await chooseOption(inputByLabel("Current provider") as unknown as HTMLSelectElement, "openai");
    expect(checkboxByLabel("already use prompt caching").checked).toBe(true);
  });

  it("starts unticked and explains when automatic caching could not be verified", async () => {
    await mount(<CheckClient />);
    await chooseOption(inputByLabel("Current provider") as unknown as HTMLSelectElement, "mistral");
    await chooseOption(inputByLabel("Current model") as unknown as HTMLSelectElement, "mistral-large-4");
    expect(checkboxByLabel("already use prompt caching").checked).toBe(false);
    expect(container.textContent).toContain("could not verify whether this provider caches automatically, so this starts unticked");
  });
});

describe("results page", () => {
  it("shows the four headline numbers, the lever chart and the Meterline message for a big saver", async () => {
    const draft = PRESETS[1].build(); // nightly classification on a frontier model
    seed({ calculated: true, workloads: [draft] });
    await mount(<ResultsClient />);
    const text = container.textContent ?? "";
    expect(text).toContain("You could save about");
    for (const label of ["Current monthly spend", "Optimised monthly spend", "Potential monthly savings", "Potential annual savings"]) expect(text).toContain(label);
    for (const lever of ["Cheaper model", "Routing", "Prompt caching", "Batch pricing"]) expect(text).toContain(lever);
    expect(text).toContain("Savings this size are exactly what Meterline is built for");
    expect(text).toContain("Save this report");
  });

  it("C1: a half-typed token ratio ('0' on the way to '0.5') does not break the page and is applied once valid", async () => {
    seed({ calculated: true, workloads: [PRESETS[1].build()] });
    await mount(<ResultsClient />);
    const ratio = () => container.querySelector("input[id$='-assume-ratio']") as HTMLInputElement | null;
    expect(ratio()).not.toBeNull();

    await typeInto(ratio()!, "0"); // first keystroke of "0.5": out of range
    expect(container.textContent).toContain("You could save about"); // page still shows results
    expect(ratio()).not.toBeNull(); // the editor is still there
    expect(container.textContent).toContain("Not applied yet: use a number from 0.25 to 4");
    expect(JSON.parse(window.localStorage.getItem("costpilot:form:v1")!).workloads[0].overrides?.tokenRatio ?? null).toBeNull();

    await typeInto(ratio()!, "0.5");
    expect(container.textContent).not.toContain("Not applied yet");
    expect(JSON.parse(window.localStorage.getItem("costpilot:form:v1")!).workloads[0].overrides.tokenRatio).toBe(0.5);
    expect(container.textContent).toContain("0.5x the counts you entered");
  });

  it("C1: an invalid override already saved in the browser is ignored instead of locking the user out", async () => {
    const draft = PRESETS[1].build();
    draft.overrides = { tokenRatio: 0, cacheHitRatePct: 150 };
    seed({ calculated: true, workloads: [draft] });
    await mount(<ResultsClient />);
    expect(container.textContent).toContain("You could save about");
    expect(container.textContent).not.toContain("We need a little more information first");
  });

  it("updates the numbers when an assumption is edited", async () => {
    seed({ calculated: true, workloads: [PRESETS[1].build()] });
    await mount(<ResultsClient />);
    const before = container.textContent;
    await typeInto(document.getElementById("assume-meterline") as HTMLInputElement, "40");
    expect(container.textContent).not.toBe(before);
    expect(container.textContent).toContain("assumed 40% discount on your optimised spend");
    expect(container.textContent).toContain("can be combined with caching and batch pricing");
    expect(container.textContent).not.toMatch(/40% off list price \(an assumption/);
  });

  it("I2: shows no estimate and no save panel when nothing has been calculated (empty storage)", async () => {
    await mount(<ResultsClient />); // beforeEach cleared localStorage
    const text = container.textContent ?? "";
    expect(text).toContain("No estimate yet");
    expect(text).not.toContain("You could save about");
    expect(text).not.toContain("Save this report");
    expect(container.querySelector("a[href='/check']")?.textContent).toContain("Start with your workloads");
  });

  it("I2: starter values that were never calculated are not turned into a shareable estimate", async () => {
    seed({ workloads: [PRESETS[1].build()], calculated: false });
    await mount(<ResultsClient />);
    expect(container.textContent).toContain("No estimate yet");
    expect(container.textContent).not.toContain("Save this report");
  });

  it("I2: pressing Calculate on the form is what unlocks the results page", async () => {
    await mount(<CheckClient />);
    expect(JSON.parse(window.localStorage.getItem("costpilot:form:v1") ?? '{"calculated":false}').calculated).toBe(false);
    await click("Calculate my savings");
    expect(JSON.parse(window.localStorage.getItem("costpilot:form:v1")!).calculated).toBe(true);
    expect(push).toHaveBeenCalledWith("/results");
  });

  it("refuses to calculate while AI suggestions are unreviewed", async () => {
    seed({ calculated: true, workloads: [PRESETS[0].build()], reviewPending: true });
    await mount(<ResultsClient />);
    expect(container.textContent).toContain("review the values the AI suggested");
    expect(container.textContent).not.toContain("You could save about");
  });

  it("asks for the form to be fixed when a workload is invalid", async () => {
    const bad = PRESETS[0].build();
    bad.requestsPerMonth = null;
    seed({ calculated: true, workloads: [bad] });
    await mount(<ResultsClient />);
    expect(container.textContent).toContain("We need a little more information first");
  });

  it("says honestly that a small, efficient setup has little to save and offers the price-change list", async () => {
    const small = PRESETS[0].build();
    small.provider = "mistral";
    small.modelId = "ministral-3b-2512";
    small.requestsPerMonth = 500;
    small.taskType = "classification";
    small.quality = "cheapest";
    small.prefixPct = 0;
    seed({ calculated: true, workloads: [small] });
    await mount(<ResultsClient />);
    expect(container.textContent).toContain("Your setup looks efficient");
    expect(container.textContent).toContain("Tell me when prices drop for my stack");
    expect(container.textContent).not.toContain("exactly what Meterline is built for");
  });
});

# Landing page copy

This is the copy used on the landing page (`src/app/page.tsx` and `src/content/faq.ts`).

## Hero headline (7 words, limit 10)

**See what your LLM bill should be.**

## Subheadline (20 words, limit 25)

Describe your workloads and get an estimated cost breakdown and realistic savings, with every price traced to an official provider page.

## Primary call to action

**Check my LLM costs** (secondary link: "How it works"). Supporting line: *Free · No account · Email only if you want to save your report.*

## Social proof block

> **MOCKED. These are placeholders, not real customers or real quotes.** They are not shown on the live site. Replace them with genuine quotes only after a real interviewee gives permission (see `CUSTOMER_CONVERSATIONS.md`).

- "I had no idea our nightly job was running on a frontier model." (mocked placeholder, "Founding engineer, Seed-stage startup")
- "Seeing the maths for each step made me trust the number." (mocked placeholder, "Head of Engineering, Series A")

What is real and shown instead: the example report on the landing page is produced by the real cost engine from sample workloads, and is labelled as sample data.

## FAQ

### 1. Is my data stored?

Your workload form is saved in your own browser so a refresh does not erase it, and nothing reaches our servers when you calculate. If you use plain-English intake, your text is sent to Google's Gemini API to extract fields; we do not store it. If you save a report, we store the workloads and results (shared publicly by a long random link) and, separately and privately, your email and any optional details. Details are in the privacy notice.

### 2. How accurate is this?

The baseline is plain arithmetic on published per-token prices and the volumes you enter, so it is as accurate as your inputs. The savings are estimates: they rely on assumptions you can edit (cache hit rate, routing share) and on quality tiers drawn from public benchmarks and provider documentation. Those tiers do not guarantee a cheaper model will work on your prompts, so test before switching.

### 3. Does AI calculate the savings?

No. AI is used only to turn a plain-English description into editable form fields, and you review them first. Every price, discount and recommendation comes from fixed, tested code, so the same inputs always give the same answer.

### 4. Which providers and models are covered?

OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek and open-weight models hosted by Together AI. Every price is traced to the provider's own pricing page with a check date. If we cannot verify a cache or batch price, we leave that saving out rather than guess.

### 5. Is it really free? What does Meterline get?

It is free, with no account. Meterline sells committed-use API capacity and a routing gateway. If your estimated savings are large we will offer a call, and you are never required to take it. The 20% committed-capacity discount shown is an assumption for illustration, not a quote.

/** The five FAQ entries shown on the landing page (also reproduced in LANDING_COPY.md). */
export const FAQ: { q: string; a: string }[] = [
  {
    q: "Is my data stored?",
    a: "Your workload form is saved in your own browser so a refresh does not erase it, and nothing reaches our servers when you calculate. If you use plain-English intake, your text is sent to Google's Gemini API to extract fields; we do not store it. If you save a report, we store the workloads and results (shared publicly by a long random link) and, separately and privately, your email and any optional details. Details are in the privacy notice.",
  },
  {
    q: "How accurate is this?",
    a: "The baseline is plain arithmetic on published per-token prices and the volumes you enter, so it is as accurate as your inputs. The savings are estimates: they rely on assumptions you can edit (cache hit rate, routing share) and on quality tiers drawn from public benchmarks and provider documentation. Those tiers do not guarantee a cheaper model will work on your prompts, so test before switching.",
  },
  {
    q: "Does AI calculate the savings?",
    a: "No. AI is used only to turn a plain-English description into editable form fields, and you review them first. Every price, discount and recommendation comes from fixed, tested code, so the same inputs always give the same answer.",
  },
  {
    q: "Which providers and models are covered?",
    a: "OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek and open-weight models hosted by Together AI. Every price is traced to the provider's own pricing page with a check date. If we cannot verify a cache or batch price, we leave that saving out rather than guess.",
  },
  {
    q: "Is it really free? What does Meterline get?",
    a: "It is free, with no account. Meterline sells committed-use API capacity and a routing gateway. If your estimated savings are large we will offer a call, and you are never required to take it. The 20% committed-capacity discount shown is an assumption for illustration, not a quote.",
  },
];

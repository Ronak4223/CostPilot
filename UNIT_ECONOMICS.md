# Unit economics

Every figure below is an assumption or a published plan figure, not CostPilot's actual expenditure. No deployment invoice, API usage report, or customer conversion data is present in the repository. Published service prices and plan limits were checked on 27 December 2026 and can change.

## Operating cost of one report

The browser calculates a report without calling a paid model or writing to the database. Saving requires a database write for a public report and a separate lead record. Sending an email is optional. A visitor can also use Gemini intake before calculating; that is the main variable AI cost.

The code estimates Gemini 3.5 Flash-Lite at $0.30 per million input tokens and $2.50 per million output tokens when calculating a worst-case reservation. With the request cap and output limit in this version, the architecture notes estimate a maximum-sized request at about $0.0046. The default Gemini daily budget is $4, with a hard ceiling of $5. The free API tier currently lists free token use for eligible access, but limits are not guaranteed; the application counts usage at paid rates so the cap still matters if a billed key is used. At 100 AI-assisted reports, a conservative all-maximum estimate is about $0.46; at 1,000 it is about $4.60. Real usage may be lower, and a missing usage report keeps the full reservation counted. See Google's [Gemini API pricing](https://aistudio.google.com/docs/pricing) and the model page for [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite).

The code has no usage data from a live Neon project. Neon's current Free plan is $0 within its limits; its Launch plan is usage-based, and the vendor currently shows a $16/month side-project example. These are plan references, not a CostPilot bill. Vercel lists Hobby at $0 and Pro at $20/month before applicable taxes and overages. Resend lists a $0 Free tier with 3,000 transactional emails per month and 100 per day; Pro is $20/month for 50,000 emails, with listed overage pricing. At 100 saved reports a month, one report email per save would fit below the published Resend Free monthly cap if the account, sender, and daily usage qualify. A call request can trigger an additional owner notification. Sources: [Neon pricing](https://neon.com/pricing), [Vercel pricing](https://vercel.com/pricing), and [Resend pricing](https://resend.com/pricing).

## Example monthly scenarios

| Scenario | Vercel | Neon | Gemini | Resend | Interpretation |
|---|---:|---:|---:|---:|---|
| Small assignment demo | $0 Hobby, if within limits | $0 Free, if within limits | $0 if eligible free access; otherwise usage-based | $0 Free, if within limits | Could have no platform bill, but that is not verified actual expenditure |
| Paid small launch | $20 Pro base | About $16 as a vendor example, not a quote | Up to about $4.60 per 1,000 maximum-sized intake calls | $0 Free or $20 Pro | About $36–$60 before overages, taxes, and real usage; not a forecast |

The app's email limit and daily AI cap reduce some abuse, but the project has no dashboard that reports the full cost per saved report. Database compute, report retention, egress, preview deployments, domains, and any additional Vercel usage would need to be measured from actual bills.

## Revenue and margin assumptions

CostPilot itself is free in this assignment. Its possible value is as a lead-generation tool for Meterline. For an example only, assume a team spends $5,000/month on API capacity, Meterline offers 20% off, and the team pays $4,000/month. If Meterline's gross margin were 10%, that customer would contribute $4,800 gross profit per year. At an assumed two-year life and a 3:1 lifetime gross-profit-to-acquisition-cost target, the acquisition-cost ceiling would be $3,200. None of these values is a verified Meterline quote or margin.

One possible funnel assumes 12% of completed reports show more than $1,000/month in savings, 15% of those users request a call, and 25% of calls convert. That is 3.75% of qualifying reports becoming customers. A second option is a paid team plan for export, saved workspaces, or periodic price refreshes, but those features do not exist and would need customer validation before pricing.

## Risks

Savings may be too small for many visitors, the free tiers may change, and live service usage could exceed assumptions during bursts. Vendor plan fees do not include a developer's time, support, abuse handling, or sales work. The 20% discount shown in the product is an assignment assumption; it must not be counted as CostPilot revenue. Real invoices and conversion data should replace these estimates before making a business claim.

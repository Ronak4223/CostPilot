# Unit economics

> **Every number here is an assumption chosen to make the maths visible. None is verified fact.** Replace them with real figures as soon as you have them; the structure matters more than the values.

## What a converted customer is worth to Meterline

| Assumption | Value |
|---|---|
| Average customer list-price API spend | $5,000 a month |
| Discount Meterline gives (the assignment's assumption) | 20% off list |
| Customer pays Meterline | $4,000 a month = **$48,000 a year** |
| Meterline gross margin on resold capacity (assumed) | 10% = **$4,800 gross profit a year** |
| Expected customer lifetime (assumed) | 2 years, so lifetime gross profit **$9,600** |
| Target ratio of lifetime profit to acquisition cost | 3 to 1, so the most we can spend per customer is **$3,200** |

## Conversion path

completed report, then qualifying (estimated savings over $1,000 a month; assumed 12% of completed reports), then call booked (15% of qualifying), then paying customer (25% of calls). So **3.75% of qualifying reports become customers**.

## Acquisition cost by channel

Founder time is valued at $50 an hour and there is no cash spend. "Qualifying share" is the part of completed reports with savings over $1,000 a month.

| Channel | Hours | Completed reports | Qualifying share | Customers | CAC |
|---|---|---|---|---|---|
| Show HN and launch posts | 30 | 400 | 12% | 1.8 | **$833** |
| Community answers and content | 60 | 600 | 12% | 2.7 | **$1,111** |
| Direct outreach | 80 | 150 | 30% | 1.7 | **$2,370** |
| Meterline gateway dashboards and quotes | 20 | 300 | 40% | 4.5 | **$222** |

All four sit under the $3,200 ceiling. The weakest assumption is the qualifying share. If it fell to 4%, the Show HN channel's CAC would rise to about $2,500 (and the gap to the $3,200 ceiling would nearly close).

## Conversion rates needed to be profitable

For Show HN, each report costs about $3.75. To stay under $3,200 per customer at a 12% qualifying share, a qualifying report needs to become a customer at least **1% of the time** (0.98%). The plan assumes 3.75%, so there is a 3.8x margin.

## What would have to be true for $1M ARR in 18 months

$1,000,000 divided by $48,000 is about **21 customers**. Working backwards:

- 21 customers needs about 84 calls (25% close rate).
- 84 calls needs about 560 qualifying reports (15% book a call).
- 560 qualifying reports needs about **4,700 completed reports**, roughly 260 a month for 18 months.

At $1M of ARR, gross profit is only about $100,000, so this is a lead engine for a sales team rather than a business on its own.

**The honest risk:** model prices have fallen sharply. A small model now costs $0.10 per million input tokens, so many workloads cost under $50 a month, which the app reports as "already efficient". Few visitors will qualify, so the plan depends on the thin tail of high-volume teams and on the Meterline-only channel.

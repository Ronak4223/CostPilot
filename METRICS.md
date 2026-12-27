# Metrics

CostPilot is a lead-generation tool that most people will use a few times a year, so daily active users would be the wrong measure.

## North Star: qualified reports saved per week

A **qualified report** is a saved report whose estimated savings are over $1,000 a month. It matches what Meterline sells to, it requires the visitor to have seen the results and chosen to leave an email, and it is not inflated by drive-by traffic. It also counts the share loop: a report someone forwards becomes a new visitor.

## Three input metrics

1. **Visit to completed report rate.** The share of landing-page visitors who reach a results page. It measures whether the message and the form work, including how often AI intake succeeds or falls back.
2. **Completed to saved rate.** The share of reports where the visitor saves with an email. It measures whether the results are trusted and persuasive.
3. **Share-loop rate.** New completed reports that began from a public report page, divided by public report views. It measures whether the growth loop works.

A fourth number, the **qualifying share** (reports over $1,000 a month divided by all saved reports), tells us whether we are reaching the right audience rather than just more people.

## What to instrument first

What exists today: the database already records each saved report and lead, with the visitor's chosen intent (save, call, price-change list) and the email delivery status, so weekly counts for saves and qualified reports can be read with SQL. What does **not** exist yet: client-side analytics. The first events to add are: form started, AI intake used (and the failure reason when it falls back), results viewed with a savings band, report saved, public report viewed with its referrer, and call requested. Record counts and bands only, never the contents of a description.

## The number that would change our direction

If, after four weeks and at least 200 completed reports, **fewer than 10% of saved reports are qualified**, we are attracting the wrong users. We would stop broad launch posts and move effort to the Meterline-only channel (pre-filled reports from real gateway traffic) and to outreach at teams with known high spend.

A second trigger: if AI intake falls back to the manual form more than 20% of the time, we would fix intake before spending more on acquisition.

# Retrospective

> **STATUS: TEMPLATE. YOU must write these answers.** The assignment asks for your real experience, 150-400 words per answer, and reviewers compare it with your git history. Nothing here has been invented on your behalf. Each section has prompts, and some **facts from this project that really happened**, so you can choose which are true to *your* memory and add the rest yourself. Delete this box and all italic guidance when done.

## 1. The hardest bug you hit, and how you found it

_What did you suspect first? What did you try? What actually worked? (150-400 words.)_

_Real events from the build you may want to draw on, if they match your experience: the Next.js starter turned on "Cache Components" by default, which made the production build fail until we removed it; a test failed because the schema-setup helper remembered tables that the test reset had dropped; the Neon driver expects rows as arrays. Only use what you personally saw or debugged._

## 2. A decision you reversed during the week, and what changed your mind

_Candidates that really happened in this project: proposing Together AI's gpt-oss models and then dropping them when Together's own model list no longer had them; planning to buy a domain on Day 1 and later deferring it; making plain-English intake optional, then making it required after rereading the assignment. Pick one you can explain in your own words. (150-400 words.)_

## 3. How your intake prompt evolved: one input that broke an early version, and how you fixed it

_Fill this in from `PROMPTS.md`, using a real failure from testing against the live Gemini API. If you have not hit one yet, test the inputs listed at the bottom of `PROMPTS.md` and write down what really happens. (150-400 words.)_

## 4. How you used AI coding tools

_Say which tools (this project used Claude to plan and generate code, and ChatGPT as a second reviewer), what for, what you did **not** trust them with (for example pricing figures, which you checked on provider pages), and one time they were wrong and you caught it. (150-400 words.)_

_A real example from this project, if you were the one who caught it: the Support Bot caching example had two different figures ($183.20 and $187.20) and a reviewer noticed the earlier one left out cache-write costs. Describe it from your own point of view._

## 5. Self-rating, 1 to 10, with one sentence of reasoning each

_The assignment still requires 150-400 words in total for this answer, so write full, specific sentences. Be honest: "honest entries score higher than padded ones."_

- **Discipline:** _/10_ — _one sentence_
- **Code quality:** _/10_ — _one sentence_
- **Design sense:** _/10_ — _one sentence_
- **Problem-solving:** _/10_ — _one sentence_
- **Product thinking:** _/10_ — _one sentence_

# ScopeShield — Devpost Project Update Copy (v2)

> Usage: Copy and paste the sections below directly into the Devpost project edit page for **ScopeShield** (SLAY HACKS 2026).
> Competition metadata reminder (keep unchanged on Devpost):
> - **Project Name:** `ScopeShield`
> - **Tracks / Prizes:** Main Prizes + **Best Beginner Hack** (`Is this your first hackathon?` → **Yes**; `This is my first hackathon.`)
> - **Team / Ownership:** Keep existing submitted team and track selections unchanged.
> - **Repository URL:** `https://github.com/alayahenson/scopeshield`
> - **Try it out / Live Demo URL:** `https://alayahenson.github.io/scopeshield/`

---

## Elevator Pitch / Tagline (paste into Devpost Tagline field)

Paste the messy client chat — get a scope sheet, a scope-creep risk score, and a reply you can actually send, before the work starts.

---

## About the Project (paste into Devpost Story / Description editor)

### Inspiration

Every freelancer knows this chat: *"Make me a logo, it's simple, just draft something first and we'll talk money later — oh, and throw in a poster too. Revise it until I'm happy, ASAP, anything is fine."*

That single message packs unlimited revisions, deferred payment, quiet scope expansion, urgency without rush terms, and zero decision criteria. Freelancers — especially beginners — rarely catch all of it until they have done double the work for half the pay, because pushing back feels awkward and nobody hands you a checklist of what to lock down *before* starting.

This is my first hackathon — ScopeShield is the pre-flight tool I wished existed before my very first freelance job, built for the **SLAY HACKS 2026** main track and **Best Beginner Hack**.

### What it does

ScopeShield is a 10-second, zero-login pre-flight check for freelance briefs (supporting **Chinese, English, and mixed CN/EN** client chats):

1. **Paste the brief & inspect the risk (`0–100`).** A deterministic on-device NLP rule pipeline extracts deliverables, firm deadlines, payment terms, and revision limits, flags 8 real-world scope-creep red-flag categories, and shows the **exact matched phrase** (`Matched: "…"`) and point weight behind every flag:
   - **Vague logo job (Sample 1):** scores **100 / 100 — HIGH**, hitting 6 red flags (`Unlimited revisions implied`, `Effort downplayed`, `Payment deferred / vague`, `Scope quietly expanding`, `Rush without rush terms`, `No decision criteria`).
   - **Scope-creep video job (Sample 2):** scores **42 / 100 — MEDIUM**, catching 2 red flags (`Scope quietly expanding`, `Rush without rush terms`) and accurately recognizing negated budget language (`预算先不谈`) as unconfirmed payment terms.
   - **Clean, professional brief (Sample 3):** scores **0 / 100 — LOW** (0 red flags) when budget, deposit, firm deadline, and revision cap are specified.
2. **Generate a client-ready Scope Confirmation Sheet.** ScopeShield structures the brief into **Included**, **Explicitly not included**, a **Deadline / Revisions / Payment** status grid (`Mentioned` vs `Unconfirmed`), and a numbered **Ask before starting** checklist.
   - **One-click Copy scope sheet** exports clean plain text ready for WeChat, Slack, WhatsApp, or email — strictly isolating internal red-flag warnings so nothing awkward leaks to the client.
   - **Print / Save PDF** switches to a clean black-on-white print stylesheet that outputs only the client-facing confirmation sheet.
3. **Send a polite-but-firm reply.** Choose from three tones — **Polite & firm**, **Warm**, or **Short** — that embed the scope summary and open questions without burning the relationship. One-click copy works on both HTTPS and local `file://` opens, and nothing is ever auto-sent.

### How we built it

- **Zero-dependency pure frontend:** Vanilla HTML, CSS, and JavaScript — no frameworks, no build pipeline, no backend, no external fonts/CDNs, and zero network requests.
- **Shared browser + Node engine (`logic.js`):** Safe input normalization (10,000-character ReDoS-safe truncation guard with live counter and inline notices), bilingual sentence splitting (preserving `$3.5k`, `v2.0`, `1.5 weeks`, `e.g.`, and numbered lists), negation-aware budget/revision detection, weighted deterministic risk scoring, client-safe plain-text formatting, and three-tone reply generation.
- **Production UI, mobile & WCAG AA+ accessibility:** Dark slate layered design system, responsive down to `375px` mobile with zero horizontal overflow and `44px` touch targets, `>= 5.86:1` text contrast, skip link, `:focus-visible` focus rings, live regions, and full ARIA `tablist` keyboard navigation.
- **Verified by 53 automated unit tests (`node test.js`):** 53 / 53 passing with zero external test libraries (`assert` only), covering 100% of all 8 red-flag rules (Chinese positive, English positive, and false-positive negative traps), empty/null/ultra-long/ReDoS/XSS boundaries, bilingual cases, risk threshold transitions, and client-safety assertions on exported sheets and replies.

### Challenges we ran into

- **Bilingual messy chat parsing without cloud APIs or heavy tokenizers:** Handling Chinese, English, and mixed CN/EN briefs while preserving decimal durations (`1.5 weeks`), currency amounts (`$3.5k`), and abbreviations (`e.g.`) cleanly.
- **Eliminating false positives on real briefs:** Distinguishing real red flags from benign freelance wording — e.g. `"fix camera exposure"` vs `"for exposure"`, `"write ad copy that converts"` vs `"copy this design"`, `"app where users sign up for free"` vs `"design our logo for free"`, and negated budget phrases like `"no budget"`, `"don't pay a deposit"`, or `"预算先不谈"`.
- **Calibrating deterministic scoring:** Tuning extraction and negation rules so professional briefs reliably score `0/100 LOW`, partial scope-creep briefs score `42/100 MEDIUM`, and high-risk toxic briefs score `100/100 HIGH` — while keeping client-facing exports respectful and completely free of internal risk accusations.

### Responsible AI, honestly

ScopeShield deliberately uses a transparent, deterministic on-device NLP pipeline instead of calling a cloud LLM:
- **Privacy by default:** client chats are confidential business negotiations, so input text never leaves the device and zero external requests are made.
- **No black-box verdicts:** every risk score lists its exact matched phrases and missing terms.
- **Human-in-the-loop:** reply drafts are never auto-sent; the freelancer always reviews and sends.

The trade-off (a deterministic rule pipeline is narrower than a large language model) is stated plainly, and `analyze()` leaves a clean seam for an optional opt-in LLM plug-in in the future.

### Accomplishments that we're proud of

- Built a complete, production-polished, zero-dependency tool for my first hackathon that solves a real daily pain point for freelancers.
- Shipped client-safe one-click Scope Sheet export and ink-saving Print / Save PDF support alongside WCAG AA+ accessibility and responsive `375px` mobile layout.
- Achieved **53 / 53 passing unit tests** with programmatic 8/8 red-flag rule coverage (Chinese positive, English positive, and negative false-positive traps) and verified `< 5ms` ReDoS resilience on ultra-long pastes.

### What's next for ScopeShield

- Optional opt-in LLM plug-in behind the same `analyze()` interface, keeping on-device deterministic analysis as the zero-upload privacy default
- Industry-specific red-flag packs (design, video editing, copywriting, freelance software development)
- Saved local presets and custom rate/deposit defaults stored strictly on-device

---

## Built With (paste into Devpost Built With tags)

- `html`
- `css`
- `javascript`
- `nodejs` *(unit tests only)*

---

## Updated Submission Screenshots (`submission-assets/`)

Replace the old v1 gallery screenshots on Devpost with these 4 v2 screenshots from `submission-assets/`:

| Order | File | Suggested Devpost Caption |
|---|---|---|
| 1 | `submission-assets/01-home-desktop.png` | ScopeShield v2 desktop home — zero-login, 100% on-device 3-step pre-flight workflow (Paste brief → Scope sheet with Copy & Print/PDF → Reply drafts). |
| 2 | `submission-assets/02-toxic-high-100.png` | High-risk brief analysis (Sample 1: Vague logo job) — 100/100 HIGH with all 6 detected red flags, point weights, and exact matched trigger phrases. |
| 3 | `submission-assets/03-sample2-medium-42.png` | Medium-risk brief analysis (Sample 2: Scope-creep video job) — 42/100 MEDIUM catching quiet scope expansion, rush pressure, and negated budget language. |
| 4 | `submission-assets/04-mobile-375px.png` | Responsive 375px mobile interface — zero horizontal overflow, stacked sample chips, live character counter, and touch-friendly 44px controls. |

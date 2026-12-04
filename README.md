# ScopeShield

**Paste the messy client chat. Get a scope sheet, a risk list, and a reply you can actually send — in 10 seconds.**

Freelancers lose hours (and pay) to the same pattern: a vague chat brief, "just a few more changes", and work that quietly doubles. ScopeShield analyzes the brief *before* work starts, flags risky phrases with exact trigger evidence, and turns messy Chinese, English, or mixed-language messages into a client-ready confirmation sheet plus polite-but-firm reply drafts.

- **Live demo:** https://alayahenson.github.io/scopeshield/
- **Architecture:** Vanilla HTML / CSS / JavaScript — zero dependencies, zero build step, zero external requests, zero API keys.

## What's included

1. **Brief analyzer & red-flag evidence**
   - Deterministic on-device NLP pipeline supporting **Chinese, English, and mixed CN/EN** briefs.
   - Scores scope risk `0–100` (`LOW` / `MEDIUM` / `HIGH`) with a visual risk meter, per-rule point weights, and the exact matched phrase (`Matched: "…"`) for every triggered red flag.
   - Hardened against empty/whitespace/punctuation input, ultra-long pastes (10,000-character ReDoS-safe cap with live counter and non-blocking notice), negation traps (`no budget`, `budget TBD`, `don't pay a deposit`, `预算先不谈`, `不给定金`, `no revision cap`), and XSS characters.
2. **Client-ready scope confirmation sheet + export**
   - Organizes extracted terms into **Included**, **Explicitly not included**, a **Deadline / Revisions / Payment** status grid (`Mentioned` vs `Unconfirmed`), and a numbered **Ask before starting** checklist.
   - **One-click Copy scope sheet** (`formatScopeSheetText`) produces clean, client-friendly plain text that never leaks internal red-flag labels or risk scores.
   - **Print / Save PDF** uses an ink-saving black-on-white `@media print` layout showing only the client-facing confirmation sheet (hiding raw chat input, red-flag warnings, and reply drafts).
3. **Three-tone reply drafts**
   - Generates **Polite & firm**, **Warm**, and **Short** drafts embedding the extracted scope and open questions.
   - One-click copy with automatic `file://`-compatible clipboard fallback; nothing is ever auto-sent.
4. **Production UI, mobile & accessibility**
   - Responsive down to `375px` mobile width with zero horizontal overflow and `44px` touch targets.
   - WCAG AA+ contrast (`>= 5.86:1`), skip link, `:focus-visible` rings, semantic landmarks, live regions, and full ARIA `tablist` keyboard navigation (`ArrowLeft` / `ArrowRight` / `Home` / `End`).

## Built-in sample baselines

Click any of the 3 built-in samples to verify the deterministic pipeline immediately:

| Sample | Brief | Verified Score | Red Flags |
|---|---|---|---|
| **Vague logo job** (Sample 1) | Toxic brief (`先做出来看看再说钱`, `改到满意为止`, `顺便再加一个海报`, `越快越好`, `什么都行你看着办`) | **100 / 100 — HIGH** | 6 red flags |
| **Scope-creep video job** (Sample 2) | Mixed scope-creep brief (`预算先不谈`, `还要配音`, `另外再剪`, `今天就要，很急`) | **42 / 100 — MEDIUM** | 2 red flags |
| **Clean, professional brief** (Sample 3) | Budget `¥3000`, `50% 定金`, `下周五交片`, `包含改2次` | **0 / 100 — LOW** | 0 red flags |

## Run it locally

Zero dependencies, zero build, zero API keys.

```bash
# Option A: open directly in any browser
open index.html            # or double-click index.html

# Option B: local static server
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Test the logic layer

```bash
node test.js   # 53 / 53 passed — prints ALL TESTS PASSED
```

The Node test suite (`assert` only, zero external packages) covers:
- Exact baseline regressions (`100/100 HIGH` 6 flags, `42/100 MEDIUM` 2 flags, `0/100 LOW` 0 flags)
- All **8 / 8** red-flag rules with Chinese positive triggers, English positive triggers, and realistic false-positive traps (`camera exposure`, `clean simple layout`, `ad copy that converts`, `sign up for free`, `due Friday`, `2 rounds of revisions`)
- Empty/null/non-string inputs, 25,000-character ultra-long & ReDoS probes (`< 500ms`), pure English & mixed CN/EN briefs, negation traps, decimal durations (`1.5 weeks`), threshold boundaries, and client-safety checks on `formatScopeSheetText`

## How it works

`logic.js` is a transparent, local NLP rule pipeline (safe normalization → bilingual sentence splitting → deliverable / deadline / budget / revision extraction with negation guards → red-flag classification with trigger capture → weighted risk score `0–100` → scope-sheet, plain-text export, and reply generation). It runs identically in the browser and in Node, which is what `test.js` verifies.

**Honest AI note:** ScopeShield is a deterministic on-device NLP rule pipeline, not a cloud LLM. That is a deliberate privacy and reliability choice: client chats are private business conversations, so nothing is uploaded, no API key is required, and every risk point shows the exact phrase that triggered it. The architecture keeps a clean `analyze()` seam where an optional LLM could be plugged in later.

## Responsible use by design

- **Zero uploads:** input text never leaves the device (zero network calls or external assets)
- **Human-in-the-loop:** reply drafts are never auto-sent — you review, edit, and send
- **Explainable scoring:** every risk point cites the matched phrase rather than a black-box score
- **Client-safe exports:** copied and printed confirmation sheets omit internal red-flag accusations

## Files

- `index.html` / `styles.css` / `app.js` — single-page UI, responsive mobile & print stylesheets, accessible controls, and clipboard/export workflow
- `logic.js` — deterministic bilingual NLP analysis, risk scoring, scope sheet, plain-text formatter, and reply generator (browser + Node)
- `test.js` — 53-test zero-dependency Node unit suite covering all 8 red-flag rules, edge cases, and baselines
- `submission-assets/` — 4 v2 submission screenshots (desktop panorama, toxic `100/100 HIGH`, Sample 2 `42/100 MEDIUM`, and `375px` mobile view)
- `DEVPOST_UPDATE.md` — ready-to-paste Devpost project description aligned with v2

Built for SLAY HACKS 2026 — main prizes + Best Beginner Hack (author's first hackathon).

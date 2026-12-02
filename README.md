# ScopeShield 🛡️

**Paste the messy client chat. Get a scope sheet, a risk list, and a reply you can actually send — in 10 seconds.**

Freelancers lose hours (and pay) to the same pattern: a vague chat brief, "just a few more changes", and work that quietly doubles. ScopeShield analyzes the brief *before* work starts, flags the risky phrases, and turns the chat into a confirmation sheet plus a polite-but-firm reply draft.

## Run it

Zero dependencies, zero build, zero API keys.

```bash
# Option A: just open the file
open index.html            # or double-click it

# Option B: local server
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Test the logic layer

```bash
node test.js   # prints ALL TESTS PASSED
```

## How it works

`logic.js` is a transparent, local NLP rule pipeline (sentence splitting → deliverable / deadline / budget / revision extraction → red-flag phrase classification → weighted risk score 0–100 → scope-sheet and reply generation). It runs identically in the browser and in Node, which is what the tests exercise.

**Honest AI note:** this is a lightweight on-device NLP pipeline, not a cloud LLM. That is a deliberate trade-off: client chats are private business conversations, so nothing is uploaded, no key is required, and every risk point shows the exact phrase that triggered it. The architecture leaves a clean seam (`analyze()`) where an LLM could be plugged in later.

## Responsible use by design

- Input text never leaves the device (no network calls at all)
- Reply drafts are never auto-sent — a human reviews and sends
- The risk score always lists its evidence, never a black-box verdict

## Files

- `index.html` / `styles.css` / `app.js` — single-page UI (paste → risk → sheet → reply)
- `logic.js` — analysis engine (browser + Node)
- `test.js` — Node unit tests with a toxic brief, a clean brief, and edge cases

Built for SLAY HACKS 2026 — main prizes + Best Beginner Hack (author's first hackathon).

## Push to GitHub (3 steps)

The repo is already git-initialized with a first local commit. On your own computer, logged into your own GitHub account:

```bash
# 1. Create an empty public repo named scopeshield on github.com
#    (no README, no license, no .gitignore — this repo already has them)

# 2. In this folder, connect it (replace <your-username>):
git remote add origin https://github.com/<your-username>/scopeshield.git

# 3. Push:
git push -u origin main
```

That's it — after the push, paste the repo URL into the Devpost submission form.

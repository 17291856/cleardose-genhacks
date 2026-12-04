# ClearDose — Medication Interaction, Hidden Overdose & Schedule Safety Studio

> **Built for GenHacks 2026 (`Healthcare & Environmental` Track)**  
> **Educational Tool**: ClearDose helps patients and caregivers spot hidden risks and prepare questions for a licensed pharmacist or physician. Always confirm regimen changes with a healthcare professional.

**ClearDose** solves a common, dangerous everyday healthcare problem: patients stacking OTC cold remedies, painkillers, prescriptions, and supplements without realizing multiple bottles share the same active ingredient or collide in the gut.

![Grandpa's Flu Week — Hidden Acetaminophen Overdose](docs/screenshots/01-grandpa-overdose.png)

---

## Core Features

1. **Hidden Active-Ingredient Overdose Gauges**:
   - Aggregates milligrams across multi-symptom OTC combos (e.g., *DayQuil Cold & Flu* + *Tylenol Extra Strength* = `5,600mg` Acetaminophen > `4,000mg` daily limit; *Excedrin* + *Energy Drink* = `660mg` Caffeine > `400mg` daily limit).
2. **Interactive Drug-Supplement-Food Interaction Network**:
   - Evaluates 32 curated Rx, OTC, supplement, and food/drink triggers against 18+ clinical interaction pairs and duplicate therapeutic class rules (`Warfarin + Aspirin`, `SSRI + Dextromethorphan`, `SSRI + St. John's Wort`, `ACEi + Potassium`, `Statin + Grapefruit`).
   - Renders a clickable radial SVG network color-coded by severity (`Critical`, `Moderate`, `4h Spacing Conflict`).
3. **24-Hour Conflict-Free Pill Timeline (`public/js/scheduler.mjs`)**:
   - Automatically locks empty-stomach medications (such as *Levothyroxine*) at `07:00 Morning` and pushes absorption-conflicting polyvalent cations (*Calcium*, *Iron*) to `12:30 Midday` / `18:00 Evening` (>= 4 hours apart).
4. **Printable Pharmacist Question Sheet & Live openFDA Lookup**:
   - Generates tailored questions to bring to a pharmacy counter (`@media print` single-page card) plus optional live drug label lookups via the zero-key public **openFDA Drug Label API**. Any drug found there can be added to the regimen with one click and joins the overdose, interaction and schedule analysis (known ingredients reuse curated dose and class rules; unknown ones are tracked with dose unknown).

---

## Screenshots

| Scenario | Preview |
|---|---|
| **College Finals Week** (SSRI Serotonin Syndrome + 660mg Caffeine) | ![College Finals Week](docs/screenshots/02-finals-serotonin.png) |
| **Chronic Care Spacing** (4h Thyroid Absorption Conflict + ACEi Check) | ![Chronic Care Spacing](docs/screenshots/03-chronic-schedule.png) |

---

## Running Locally & Tests

Requires **Node.js >= 20** (zero external npm dependencies; runs directly as static ES modules).

```bash
# Start local server (http://localhost:5195)
npm start

# Run automated pharmacology, scheduler & HTTP tests
npm test
```

## Architecture

- `public/index.html`, `public/styles.css`, `public/js/app.js` — Zero-dependency Swiss Clinical UI & interactive SVG interaction graph
- `public/js/drugs.mjs` — 32 curated medications/supplements, daily safety limits, 18+ interaction rules, 3 clinical scenarios
- `public/js/pharmacology.mjs` — Pure deterministic analyzer (`analyzeRegimen`)
- `public/js/scheduler.mjs` — Pure 24-hour conflict-free spacing optimizer (`buildSmartSchedule`)
- `public/js/openfda.mjs` — Optional zero-key live FDA Drug Label lookup + `buildCustomDrug` (one-click add to regimen)
- `server.mjs` — Lightweight static server with path-traversal protection
- `test/*.test.mjs` — Unit & server contract tests via `node:test`

# Devpost Submission Copy — ClearDose (GenHacks 2026)

## Project Name
ClearDose — Medication Interaction, Hidden Overdose & Schedule Safety Studio

## Track
Healthcare & Environmental

## Tagline
Spot hidden multi-bottle ingredient overdoses, dangerous drug-supplement interactions, and build a conflict-free 24-hour pill schedule in seconds.

## Inspiration
Every year, millions of accidental overdoses and ER visits come from everyday households combining multiple over-the-counter bottles—like taking *DayQuil* alongside *Tylenol Extra Strength* without realizing both contain Acetaminophen, or taking morning *Calcium* or *Iron* supplements right alongside *Levothyroxine*, silently blocking thyroid hormone absorption. Existing drug-interaction checkers dump walls of medical jargon and ignore cumulative daily milligrams across multi-symptom products. We built **ClearDose** to make medication safety visual, instant, and actionable before a trip to the pharmacy.

## What it does
- **Hidden Active-Ingredient Overdose Gauges**: Automatically sums overlapping ingredients across every bottle in your regimen (e.g., Acetaminophen, Caffeine, Ibuprofen, Aspirin) and flags hidden daily-limit breaches (`>4,000mg` Acetaminophen, `>400mg` Caffeine).
- **Interactive Drug-Supplement-Food Network**: Evaluates 32 common prescriptions, OTC combos, herbal supplements (*St. John's Wort*), and food triggers (*Grapefruit*, *Alcohol*) across critical/moderate hazards and duplicate therapeutic classes, rendering a clickable SVG network graph.
- **24-Hour Conflict-Free Pill Timeline**: Automatically honors empty-stomach and meal timing rules while separating absorption-conflicting medications (such as *Levothyroxine* vs. *Calcium* / *Iron*) by at least 4 hours.
- **Printable Pharmacist Question Sheet & Live FDA Lookup**: Generates a single-page printable checklist (`window.print()`) tailored to your exact findings, plus optional zero-key live lookups against the **openFDA Drug Label API**, with a one-click "Add to regimen" that feeds the result straight into the overdose, interaction and schedule engines.
- **3 One-Click Clinical Scenarios**: *Grandpa's Flu Week*, *College Finals Week*, and *Chronic Care Spacing* so anyone can explore real-world hazards in 5 seconds.

## How we built it
Built with zero external dependencies using modern ES Modules (`public/js/drugs.mjs`, `pharmacology.mjs`, `scheduler.mjs`, `openfda.mjs`), a Swiss clinical editorial UI (`HTML5`, `CSS3` with `@media print`, inline `SVG` network visualization), a Node.js static server (`server.mjs`), and automated `node:test` verification covering every preset and spacing rule.

## Challenges we ran into
Designing a scheduler that respects multiple timing constraints simultaneously—such as keeping *Levothyroxine* on an empty stomach at 07:00 while ensuring polyvalent cations (*Calcium*, *Iron*) remain at least 4 hours away and still paired with meals—required deterministic priority sorting and collision checks.

## Accomplishments that we're proud of
- Zero-dependency architecture that runs identically in browser static hosting (Render / GitHub Pages) and `node --test`.
- Translating complex clinical mechanisms (like Warfarin+NSAID bleeding, SSRI+DXM Serotonin Syndrome, and CYP3A4 grapefruit inhibition) into plain-English pharmacist questions.

## What's next for ClearDose
- Barcode/OCR bottle scanning on mobile cameras to auto-extract `Drug Facts` active ingredients.
- Multilingual caregiver printouts (English, Traditional Chinese, Spanish) for multi-generational households.

**AI tools used:** Built with AI coding assistance (Claude Code / Codex); all code, tests and data were reviewed and run by the author. Data sources: curated reference data in the repo and the public openFDA Drug Label API.

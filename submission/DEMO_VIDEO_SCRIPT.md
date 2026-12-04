# ClearDose — Demo Video Script (Target: ~2:10, Under 3:00)

> **Recording Setup**: Open your deployed URL (or `http://localhost:5195`) at `1440×900` so the 2-column layout, SVG interaction graph, and 4-column pill timeline all fit cleanly.

### [0:00 – 0:25] Hook & Scenario 1: Grandpa's Flu Week
- **Visual**: Load `ClearDose` (lands directly on *1. Grandpa's Flu Week*). Point cursor to the Acetaminophen gauge (`5,600 / 4,000 mg (140%)`) and the crimson `Warfarin + Aspirin` edge in the SVG Interaction Network.
- **Narration**:
  > "Hi judges, this is **ClearDose**, a client-side medication safety and schedule optimizer for the Healthcare track. Most accidental overdoses happen when patients stack multi-symptom OTC bottles—like Grandpa taking DayQuil four times a day on top of Tylenol Extra Strength. ClearDose instantly reveals 5,600 milligrams of hidden Acetaminophen—well past the 4,000-milligram liver safety limit—alongside a critical Warfarin-plus-Aspirin bleeding alert."

### [0:25 – 0:55] Interactive Dose Adjustment & Scenario 2: College Finals Week
- **Visual**: Click `-` on DayQuil/Tylenol to watch the gauge drop live, then click **2. College Finals Week**. Show `Sertraline + NyQuil` and `Sertraline + St. John's Wort` Serotonin Syndrome alerts plus `660 / 400 mg` Caffeine.
- **Narration**:
  > "Adjusting daily doses updates every gauge and score in real time. Switching to 'College Finals Week', ClearDose flags two hidden Serotonin Syndrome hazards—combining an SSRI with Dextromethorphan in NyQuil and herbal St. John's Wort—plus 660 milligrams of hidden caffeine from Excedrin and energy drinks."

### [0:55 – 1:35] Scenario 3: 4-Hour Thyroid Spacing & Live openFDA Lookup
- **Visual**: Click **3. Chronic Care Spacing**. Scroll slightly to show the green `Auto-Spacing Applied` banner and the **24-Hour Conflict-Free Pill Timeline** (`Levothyroxine` at `07:00 Morning` vs `Calcium` & `Iron` at `12:30 Midday`). Type `Metoprolol` into **Live FDA Label Lookup** and click **Query FDA**, then click **+ Add Metoprolol Tartrate to regimen** to show it join the regimen and network.
- **Narration**:
  > "In 'Chronic Care Spacing', ClearDose detects a 4-hour thyroid absorption conflict and automatically schedules Levothyroxine at 7 AM on an empty stomach while pushing Calcium and Iron to 12:30 PM. For any medication outside the 32-drug quick cabinet, patients can query the live public openFDA Drug Label API with zero API keys, then add the result to the regimen in one click."

### [1:35 – 2:10] Printable Pharmacist Card & Wrap-up
- **Visual**: Scroll to **Pharmacist & Doctor Question Sheet**, click **Copy Checklist**, and click **Print Pharmacist Card** to show the clean print preview.
- **Narration**:
  > "Finally, ClearDose generates a copyable and print-ready Pharmacist Question Sheet so patients know exactly what to ask at the pharmacy counter. Zero dependencies, 100% tested with Node's built-in test runner, and ready to deploy anywhere. Thanks for watching!"

import test from 'node:test';
import assert from 'node:assert/strict';

import { PATIENT_PRESETS } from '../public/js/drugs.mjs';
import { analyzeRegimen } from '../public/js/pharmacology.mjs';
import { buildSmartSchedule } from '../public/js/scheduler.mjs';

test('empty regimen returns 100 readiness score and zero alerts', () => {
  const res = analyzeRegimen([]);
  assert.equal(res.score, 100);
  assert.equal(res.statusTone, 'teal');
  assert.equal(res.interactions.length, 0);
  assert.equal(res.overdoseAlerts.length, 0);
});

test("Grandpa's Flu Week flags hidden Acetaminophen overdose (>4000mg) and Warfarin+Aspirin bleeding", () => {
  const res = analyzeRegimen(PATIENT_PRESETS.grandpa.items);
  assert.equal(res.statusTone, 'crimson');
  const acet = res.ingredientTotals.find((i) => i.ingredient === 'Acetaminophen');
  assert.ok(acet, 'Acetaminophen total should be tracked');
  assert.equal(acet.totalMg, 5600); // 4*650 + 3*1000
  assert.equal(acet.status, 'overdose');
  assert.ok(res.interactions.some((i) => i.ruleId === 'int:warfarin_nsaid'));
});

test('College Finals Week flags Serotonin Syndrome and excessive Caffeine (>400mg)', () => {
  const res = analyzeRegimen(PATIENT_PRESETS.finals.items);
  assert.equal(res.statusTone, 'crimson');
  const caf = res.ingredientTotals.find((i) => i.ingredient === 'Caffeine');
  assert.ok(caf);
  assert.equal(caf.totalMg, 660); // 2*130 + 2*200
  assert.equal(caf.status, 'overdose');
  assert.ok(res.interactions.some((i) => i.ruleId === 'int:ssri_dxm'));
  assert.ok(res.interactions.some((i) => i.ruleId === 'int:ssri_st_johns'));
});

test('Chronic Care Spacing separates Levothyroxine from Calcium/Iron by >=4 hours', () => {
  const res = analyzeRegimen(PATIENT_PRESETS.chronic.items);
  assert.ok(res.interactions.some((i) => i.ruleId === 'int:ace_potassium'));
  assert.ok(res.interactions.some((i) => i.ruleId === 'int:thyroid_calcium'));
  assert.ok(res.interactions.some((i) => i.ruleId === 'int:thyroid_iron'));

  const schedule = buildSmartSchedule(PATIENT_PRESETS.chronic.items, res.interactions);
  const slotByDrug = new Map();
  for (const slot of schedule.slots) {
    for (const d of slot.doses) {
      slotByDrug.set(d.drugId, slot.hour);
    }
  }
  const levoHr = slotByDrug.get('levothyroxine');
  const calcHr = slotByDrug.get('calcium');
  const ironHr = slotByDrug.get('iron');
  assert.equal(levoHr, 7);
  assert.ok(Math.abs(calcHr - levoHr) >= 4, 'Calcium must be >=4h away from Levothyroxine');
  assert.ok(Math.abs(ironHr - levoHr) >= 4, 'Iron must be >=4h away from Levothyroxine');
  assert.ok(schedule.resolvedSpacingNotes.length >= 2);
});

test('duplicate NSAID stacking is detected between Ibuprofen and Naproxen', () => {
  const res = analyzeRegimen([
    { drugId: 'ibuprofen', dosesPerDay: 2 },
    { drugId: 'naproxen', dosesPerDay: 2 },
  ]);
  assert.ok(res.interactions.some((i) => i.id.startsWith('dup_nsaid:')));
});

test('openFDA result becomes a custom drug that reuses curated rules and joins the analysis', async () => {
  const { buildCustomDrug } = await import('../public/js/openfda.mjs');
  const { registerCustomDrug } = await import('../public/js/drugs.mjs');

  const known = buildCustomDrug({ found: true, query: 'Coumadin', brandName: 'COUMADIN', genericName: 'WARFARIN SODIUM' });
  assert.equal(known.ingredients[0].name, 'Warfarin');
  const unknown = buildCustomDrug({ found: true, query: 'Zzzcillin', brandName: 'Zzzcillin', genericName: 'Zzzcillin' });
  assert.deepEqual(unknown.ingredients, [{ name: 'Zzzcillin', mgPerDose: 0 }]);
  assert.throws(() => buildCustomDrug({ found: false }));

  const customWarfarin = registerCustomDrug({ ...known, id: 'fda:coumadin_test' });
  const res = analyzeRegimen([
    { drugId: customWarfarin.id, dosesPerDay: 1 },
    { drugId: 'ibuprofen', dosesPerDay: 1 },
  ]);
  assert.ok(res.interactions.some((i) => i.ruleId === 'int:warfarin_nsaid'));
});

import { DAILY_INGREDIENT_LIMITS, DRUG_MAP, INTERACTION_RULES } from './drugs.mjs';

function matchesCriteria(drug, criteria) {
  if (criteria.ingredient) {
    return drug.ingredients.some((ing) => ing.name === criteria.ingredient);
  }
  if (criteria.class) {
    return drug.classes.includes(criteria.class);
  }
  return false;
}

const SEVERITY_ORDER = { critical: 0, moderate: 1, spacing: 2 };

export function analyzeRegimen(regimenItems = []) {
  const activeEntries = [];
  for (const entry of regimenItems) {
    const drug = DRUG_MAP.get(entry.drugId);
    if (!drug) continue;
    const dosesPerDay = Math.max(1, Math.min(8, Number(entry.dosesPerDay) || drug.defaultDosesPerDay || 1));
    activeEntries.push({ drug, dosesPerDay });
  }

  // 1. Aggregate active ingredients across all bottles
  const ingTotalsMap = new Map();
  for (const { drug, dosesPerDay } of activeEntries) {
    for (const ing of drug.ingredients) {
      const addMg = ing.mgPerDose * dosesPerDay;
      const cur = ingTotalsMap.get(ing.name) || {
        ingredient: ing.name,
        totalMg: 0,
        contributors: [],
      };
      cur.totalMg = Math.round((cur.totalMg + addMg) * 100) / 100;
      cur.contributors.push({
        drugId: drug.id,
        brandName: drug.brandName,
        dosesPerDay,
        mgPerDose: ing.mgPerDose,
        subtotalMg: Math.round(addMg * 100) / 100,
      });
      ingTotalsMap.set(ing.name, cur);
    }
  }

  const ingredientTotals = [];
  const overdoseAlerts = [];

  for (const item of ingTotalsMap.values()) {
    const rule = DAILY_INGREDIENT_LIMITS[item.ingredient];
    if (!rule) {
      ingredientTotals.push({
        ...item,
        limitMg: null,
        cautionMg: null,
        pctOfMax: null,
        status: 'tracked',
        riskLabel: null,
      });
      continue;
    }

    const pctOfMax = Math.round((item.totalMg / rule.limitMg) * 100);
    let status = 'safe';
    if (item.totalMg > rule.limitMg) status = 'overdose';
    else if (item.totalMg >= rule.cautionMg) status = 'caution';

    const record = {
      ...item,
      limitMg: rule.limitMg,
      cautionMg: rule.cautionMg,
      pctOfMax,
      status,
      riskLabel: rule.riskLabel,
    };
    ingredientTotals.push(record);

    if (status === 'overdose' || status === 'caution') {
      overdoseAlerts.push({
        id: `dose:${item.ingredient.toLowerCase()}`,
        severity: status === 'overdose' ? 'critical' : 'moderate',
        ingredient: item.ingredient,
        totalMg: item.totalMg,
        limitMg: rule.limitMg,
        pctOfMax,
        title:
          status === 'overdose'
            ? `Daily ${item.ingredient} Limit Exceeded (${item.totalMg}mg / ${rule.limitMg}mg max)`
            : `Near Daily ${item.ingredient} Limit (${item.totalMg}mg / ${rule.limitMg}mg max)`,
        riskLabel: rule.riskLabel,
        contributors: item.contributors,
      });
    }
  }

  // Sort tracked overdose gauges first
  ingredientTotals.sort((a, b) => (b.pctOfMax ?? -1) - (a.pctOfMax ?? -1));

  // 2. Pairwise interaction detection
  const interactions = [];
  const seenPairs = new Set();

  for (let i = 0; i < activeEntries.length; i += 1) {
    for (let j = i + 1; j < activeEntries.length; j += 1) {
      const d1 = activeEntries[i].drug;
      const d2 = activeEntries[j].drug;

      // Duplicate therapeutic class check (e.g., two NSAIDs or two sedating antihistamines)
      if (d1.classes.includes('nsaid') && d2.classes.includes('nsaid')) {
        const key = `dup_nsaid:${[d1.id, d2.id].sort().join(':')}`;
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          interactions.push({
            id: key,
            drugA: d1.id,
            drugB: d2.id,
            drugAName: d1.brandName,
            drugBName: d2.brandName,
            severity: 'moderate',
            minSeparationHours: 0,
            title: `Duplicate NSAID Stacking (${d1.brandName} + ${d2.brandName})`,
            mechanism: 'Combining two NSAIDs increases GI ulcer and kidney injury risk without extra pain relief.',
            action: 'Ask your pharmacist whether one NSAID should be dropped.',
          });
        }
      }

      if (d1.classes.includes('sedating_antihistamine') && d2.classes.includes('sedating_antihistamine')) {
        const key = `dup_antihist:${[d1.id, d2.id].sort().join(':')}`;
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          interactions.push({
            id: key,
            drugA: d1.id,
            drugB: d2.id,
            drugAName: d1.brandName,
            drugBName: d2.brandName,
            severity: 'moderate',
            minSeparationHours: 0,
            title: `Duplicate Sedating Antihistamine (${d1.brandName} + ${d2.brandName})`,
            mechanism: 'Hidden overlapping antihistamines cause heavy drowsiness and anticholinergic side effects.',
            action: 'Use only one sedating antihistamine product at a time.',
          });
        }
      }

      for (const rule of INTERACTION_RULES) {
        const forward = matchesCriteria(d1, rule.a) && matchesCriteria(d2, rule.b);
        const reverse = matchesCriteria(d1, rule.b) && matchesCriteria(d2, rule.a);
        if (!forward && !reverse) continue;

        const key = `${rule.id}:${[d1.id, d2.id].sort().join(':')}`;
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);

        interactions.push({
          id: key,
          ruleId: rule.id,
          drugA: d1.id,
          drugB: d2.id,
          drugAName: d1.brandName,
          drugBName: d2.brandName,
          severity: rule.severity,
          minSeparationHours: rule.minSeparationHours || 0,
          title: rule.title,
          mechanism: rule.mechanism,
          action: rule.action,
        });
      }
    }
  }

  interactions.sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9));

  // 3. Compute Readiness Score & Pharmacist Questions
  const criticalCount =
    overdoseAlerts.filter((o) => o.severity === 'critical').length +
    interactions.filter((i) => i.severity === 'critical').length;
  const moderateCount =
    overdoseAlerts.filter((o) => o.severity === 'moderate').length +
    interactions.filter((i) => i.severity === 'moderate').length;
  const spacingCount = interactions.filter((i) => i.severity === 'spacing').length;

  const penalty = criticalCount * 28 + moderateCount * 12 + spacingCount * 5;
  const score = activeEntries.length === 0 ? 100 : Math.max(5, 100 - penalty);

  let statusLabel = 'Clear to Review';
  let statusTone = 'teal';
  if (criticalCount > 0) {
    statusLabel = 'High Alert: Potential Hazard';
    statusTone = 'crimson';
  } else if (moderateCount > 0 || spacingCount > 0) {
    statusLabel = 'Caution: Schedule or Review Needed';
    statusTone = 'amber';
  }

  const pharmacistQuestions = [];
  for (const o of overdoseAlerts) {
    const names = o.contributors.map((c) => `${c.brandName} (${c.subtotalMg}mg)`).join(' + ');
    pharmacistQuestions.push(
      `My total ${o.ingredient} reaches ${o.totalMg}mg/day across ${names} (limit ${o.limitMg}mg). Which product should I stop or replace?`,
    );
  }
  for (const inter of interactions) {
    pharmacistQuestions.push(`${inter.drugAName} + ${inter.drugBName}: ${inter.action}`);
  }

  return {
    activeCount: activeEntries.length,
    score,
    statusLabel,
    statusTone,
    counts: { critical: criticalCount, moderate: moderateCount, spacing: spacingCount },
    ingredientTotals,
    overdoseAlerts,
    interactions,
    pharmacistQuestions,
  };
}

import { DRUG_MAP } from './drugs.mjs';

export const TIME_SLOTS = [
  { id: 'morning', label: 'Morning', time: '07:00', hour: 7, note: 'Empty stomach / start of day' },
  { id: 'midday', label: 'Midday', time: '12:30', hour: 12.5, note: 'With lunch' },
  { id: 'evening', label: 'Evening', time: '18:00', hour: 18, note: 'With dinner' },
  { id: 'bedtime', label: 'Bedtime', time: '22:00', hour: 22, note: 'Before sleep' },
];

function slotById(id) {
  return TIME_SLOTS.find((s) => s.id === id) || TIME_SLOTS[0];
}

function preferredSlotIds(drug, dosesPerDay) {
  if (dosesPerDay >= 4) return ['morning', 'midday', 'evening', 'bedtime'];
  if (dosesPerDay === 3) return ['morning', 'midday', 'evening'];
  if (dosesPerDay === 2) return ['morning', 'evening'];

  if (drug.timingHints.includes('empty_stomach') || drug.timingHints.includes('morning')) {
    return ['morning'];
  }
  if (drug.timingHints.includes('bedtime')) {
    return ['bedtime'];
  }
  if (drug.timingHints.includes('evening')) {
    return ['evening'];
  }
  return ['midday'];
}

export function buildSmartSchedule(regimenItems = [], interactions = []) {
  const slotsMap = new Map(TIME_SLOTS.map((s) => [s.id, []]));
  const spacingRules = interactions.filter((i) => i.severity === 'spacing' && (i.minSeparationHours || 0) > 0);

  // Build map of drugId -> set of conflicting drugIds + required hours
  const separationMap = new Map();
  for (const rule of spacingRules) {
    const hrs = rule.minSeparationHours || 4;
    if (!separationMap.has(rule.drugA)) separationMap.set(rule.drugA, []);
    if (!separationMap.has(rule.drugB)) separationMap.set(rule.drugB, []);
    separationMap.get(rule.drugA).push({ otherId: rule.drugB, hours: hrs, title: rule.title });
    separationMap.get(rule.drugB).push({ otherId: rule.drugA, hours: hrs, title: rule.title });
  }

  // Place empty-stomach / thyroid meds first so they lock 07:00 Morning, pushing conflicting cations later
  const ordered = [...regimenItems]
    .map((item) => ({ item, drug: DRUG_MAP.get(item.drugId) }))
    .filter((x) => x.drug)
    .sort((a, b) => {
      const aPri = a.drug.timingHints.includes('empty_stomach') ? 0 : 1;
      const bPri = b.drug.timingHints.includes('empty_stomach') ? 0 : 1;
      return aPri - bPri;
    });

  const placedHoursByDrug = new Map();
  const resolvedSpacingNotes = [];

  for (const { item, drug } of ordered) {
    const dosesPerDay = Math.max(1, Math.min(4, Number(item.dosesPerDay) || drug.defaultDosesPerDay || 1));
    const candidates = preferredSlotIds(drug, dosesPerDay);
    const conflicts = separationMap.get(drug.id) || [];

    const assignedHours = [];
    for (const candidateSlotId of candidates) {
      let chosenSlot = slotById(candidateSlotId);

      // Check if any already-placed conflicting medication is within required separation hours
      for (const conf of conflicts) {
        const otherHours = placedHoursByDrug.get(conf.otherId) || [];
        if (!otherHours.length) continue;
        const otherDrug = DRUG_MAP.get(conf.otherId);
        const hasCollision = otherHours.some((h) => Math.abs(h - chosenSlot.hour) < conf.hours);
        if (hasCollision) {
          const safeSlot = TIME_SLOTS.find((s) =>
            otherHours.every((h) => Math.abs(h - s.hour) >= conf.hours),
          );
          if (safeSlot) {
            chosenSlot = safeSlot;
            resolvedSpacingNotes.push(
              `Moved ${drug.brandName} to ${safeSlot.label} (${safeSlot.time}) to maintain >=${conf.hours}h separation from ${otherDrug?.brandName || conf.otherId}.`,
            );
          }
        } else {
          const minGap = Math.min(...otherHours.map((h) => Math.abs(h - chosenSlot.hour)));
          resolvedSpacingNotes.push(
            `Scheduled ${drug.brandName} at ${chosenSlot.label} (${chosenSlot.time}) — ${minGap}h apart from ${otherDrug?.brandName || conf.otherId} (>=${conf.hours}h required).`,
          );
        }
      }

      assignedHours.push(chosenSlot.hour);
      slotsMap.get(chosenSlot.id).push({
        drugId: drug.id,
        brandName: drug.brandName,
        category: drug.category,
        hint: drug.timingHints.includes('empty_stomach')
          ? 'Empty stomach (30-60m before food)'
          : drug.timingHints.includes('with_food')
            ? 'Take with food'
            : drug.timingHints.includes('bedtime')
              ? 'At bedtime'
              : 'Standard timing',
      });
    }
    placedHoursByDrug.set(drug.id, assignedHours);
  }

  return {
    slots: TIME_SLOTS.map((s) => ({
      ...s,
      doses: slotsMap.get(s.id),
    })),
    resolvedSpacingNotes: [...new Set(resolvedSpacingNotes)],
  };
}

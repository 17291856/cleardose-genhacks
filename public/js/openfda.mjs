import { DRUG_CATALOG } from './drugs.mjs';

/**
 * Zero-key live FDA Drug Label lookup using the public openFDA API.
 * Strictly optional enrichment — core ClearDose safety checks run 100% offline.
 */
export async function lookupOpenFdaLabel(drugName, fetchImpl = fetch) {
  const clean = String(drugName || '').trim().replace(/["']/g, '');
  if (!clean) {
    throw new Error('Please enter a medication name.');
  }

  const query = `openfda.brand_name:"${clean}"+openfda.generic_name:"${clean}"`;
  const url = `https://api.fda.gov/drug/label.json?search=${encodeURIComponent(query)}&limit=1`;

  const res = await fetchImpl(url);
  if (res.status === 404) {
    return { found: false, query: clean };
  }
  if (!res.ok) {
    throw new Error(`openFDA returned HTTP ${res.status}`);
  }
  const json = await res.json();
  const item = json?.results?.[0];
  if (!item) {
    return { found: false, query: clean };
  }

  const openfda = item.openfda || {};
  return {
    found: true,
    query: clean,
    brandName: openfda.brand_name?.[0] || clean,
    genericName: openfda.generic_name?.[0] || 'Unknown generic',
    route: openfda.route?.[0] || 'Oral / Standard',
    boxedWarning: item.boxed_warning?.[0]?.slice(0, 420) || null,
    drugInteractions: item.drug_interactions?.[0]?.slice(0, 650) || null,
    warnings: (item.warnings?.[0] || item.warnings_and_cautions?.[0] || '').slice(0, 500) || null,
    activeIngredient: item.active_ingredient?.[0]?.slice(0, 300) || null,
  };
}

const titleCase = (s) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

/**
 * Turns an openFDA lookup result into a catalog-compatible drug entry.
 * If the generic name matches a curated ingredient, its ingredient list and
 * therapeutic classes are reused so ClearDose's interaction rules apply;
 * otherwise the drug is tracked with an unknown dose (0 mg) and no class.
 */
export function buildCustomDrug(res, catalog = DRUG_CATALOG) {
  if (!res || !res.found) throw new Error('Cannot add a drug without an FDA label match.');
  const generic = String(res.genericName || res.brandName || res.query || '').trim();
  const tokens = generic.toLowerCase().split(/[\/,;]|\band\b/).map((t) => t.replace(/\b\d.*$/, '').trim()).filter(Boolean);
  const known = catalog.find(
    (d) => !d.id.startsWith('fda:') && d.ingredients.some((i) => {
        const n = i.name.toLowerCase();
        // FDA generics often carry salt suffixes, e.g. "warfarin sodium".
        return tokens.some((t) => t === n || t.startsWith(`${n} `));
      }),
  );
  const slug = (res.brandName || res.query).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const ingredients = known
    ? known.ingredients.map((i) => ({ ...i }))
    : (tokens.length ? tokens : [generic.toLowerCase()]).map((t) => ({ name: titleCase(t), mgPerDose: 0 }));
  return {
    id: `fda:${slug}`,
    brandName: titleCase(String(res.brandName || res.query)),
    genericName: generic,
    category: 'FDA',
    classes: known ? [...known.classes] : [],
    ingredients,
    defaultDosesPerDay: known?.defaultDosesPerDay || 1,
    timingHints: known ? [...known.timingHints] : ['any'],
    notes: known
      ? `Added from live openFDA lookup. Interaction rules and dose reused from curated "${known.brandName}".`
      : 'Added from live openFDA lookup. Dose unknown (not counted toward daily totals); only ingredient-name rules apply.',
  };
}

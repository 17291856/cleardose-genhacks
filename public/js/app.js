import { DRUG_CATALOG, DRUG_MAP, PATIENT_PRESETS, registerCustomDrug } from './drugs.mjs';
import { buildCustomDrug, lookupOpenFdaLabel } from './openfda.mjs';
import { analyzeRegimen } from './pharmacology.mjs';
import { buildSmartSchedule } from './scheduler.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';

const state = {
  regimen: [],
  activePreset: 'grandpa',
  selectedInteractionId: null,
};

const els = {
  presetBtns: [...document.querySelectorAll('.preset-btn')],
  clearBtn: document.getElementById('clear-regimen-btn'),
  printBtn: document.getElementById('print-card-btn'),
  activeCount: document.getElementById('active-count'),
  activeList: document.getElementById('active-regimen-list'),
  catalogSearch: document.getElementById('catalog-search'),
  categoryFilter: document.getElementById('category-filter'),
  catalogList: document.getElementById('catalog-list'),
  fdaForm: document.getElementById('fda-form'),
  fdaQuery: document.getElementById('fda-query'),
  fdaResult: document.getElementById('fda-result'),
  statusStrip: document.getElementById('status-strip'),
  statusLabel: document.getElementById('status-label'),
  statusSummary: document.getElementById('status-summary'),
  safetyScore: document.getElementById('safety-score'),
  cntCritical: document.getElementById('cnt-critical'),
  cntModerate: document.getElementById('cnt-moderate'),
  cntSpacing: document.getElementById('cnt-spacing'),
  ingredientGauges: document.getElementById('ingredient-gauges'),
  graphWrap: document.getElementById('interaction-graph-wrap'),
  alertCount: document.getElementById('alert-count'),
  alertsList: document.getElementById('alerts-list'),
  spacingNotes: document.getElementById('spacing-notes'),
  timelineGrid: document.getElementById('timeline-grid'),
  questionsList: document.getElementById('pharmacist-questions'),
  copyQuestionsBtn: document.getElementById('copy-questions-btn'),
};

function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function svgEl(tag, attrs = {}, text = '') {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  if (text) el.textContent = text;
  return el;
}

function loadPreset(presetId) {
  const preset = PATIENT_PRESETS[presetId];
  if (!preset) return;
  state.activePreset = presetId;
  state.selectedInteractionId = null;
  state.regimen = preset.items.map((item) => ({ ...item }));
  els.presetBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.preset === presetId));
  renderAll();
}

function addDrug(drugId) {
  const drug = DRUG_MAP.get(drugId);
  if (!drug) return;
  if (state.regimen.some((r) => r.drugId === drugId)) return;
  state.activePreset = null;
  els.presetBtns.forEach((b) => b.classList.remove('active'));
  state.regimen.push({ drugId, dosesPerDay: drug.defaultDosesPerDay || 1 });
  renderAll();
}

function updateDoses(drugId, delta) {
  const row = state.regimen.find((r) => r.drugId === drugId);
  if (!row) return;
  row.dosesPerDay = Math.max(1, Math.min(6, row.dosesPerDay + delta));
  renderAll();
}

function removeDrug(drugId) {
  state.regimen = state.regimen.filter((r) => r.drugId !== drugId);
  renderAll();
}

function renderRegimenList() {
  clearNode(els.activeList);
  els.activeCount.textContent = String(state.regimen.length);
  if (!state.regimen.length) {
    const empty = document.createElement('div');
    empty.className = 'card-sub';
    empty.textContent = 'No items selected. Add drugs below or click a scenario preset.';
    els.activeList.appendChild(empty);
    return;
  }

  for (const item of state.regimen) {
    const drug = DRUG_MAP.get(item.drugId);
    if (!drug) continue;

    const row = document.createElement('div');
    row.className = 'regimen-row';

    const info = document.createElement('div');
    info.className = 'regimen-info';
    const title = document.createElement('strong');
    title.textContent = drug.brandName;
    const ingStr = drug.ingredients.map((i) => `${i.name} ${i.mgPerDose}mg`).join(' + ');
    const sub = document.createElement('span');
    sub.textContent = `${drug.category} • ${ingStr}`;
    info.append(title, sub);

    const controls = document.createElement('div');
    controls.className = 'stepper';

    const minus = document.createElement('button');
    minus.type = 'button';
    minus.className = 'step-btn';
    minus.textContent = '-';
    minus.setAttribute('aria-label', `Decrease daily doses for ${drug.brandName}`);
    minus.addEventListener('click', () => updateDoses(drug.id, -1));

    const count = document.createElement('span');
    count.className = 'dose-count';
    count.textContent = `${item.dosesPerDay}x/d`;

    const plus = document.createElement('button');
    plus.type = 'button';
    plus.className = 'step-btn';
    plus.textContent = '+';
    plus.setAttribute('aria-label', `Increase daily doses for ${drug.brandName}`);
    plus.addEventListener('click', () => updateDoses(drug.id, 1));

    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'btn btn-mini';
    rm.textContent = '×';
    rm.setAttribute('aria-label', `Remove ${drug.brandName}`);
    rm.addEventListener('click', () => removeDrug(drug.id));

    controls.append(minus, count, plus, rm);
    row.append(info, controls);
    els.activeList.appendChild(row);
  }
}

function renderCatalog() {
  clearNode(els.catalogList);
  const q = els.catalogSearch.value.trim().toLowerCase();
  const cat = els.categoryFilter.value;
  const activeIds = new Set(state.regimen.map((r) => r.drugId));

  const filtered = DRUG_CATALOG.filter((d) => {
    if (cat !== 'ALL' && d.category !== cat) return false;
    if (!q) return true;
    const hay = [d.brandName, d.genericName, ...d.ingredients.map((i) => i.name)].join(' ').toLowerCase();
    return hay.includes(q);
  });

  if (!filtered.length) {
    const empty = document.createElement('div');
    empty.style.padding = '12px';
    empty.className = 'card-sub';
    empty.textContent = 'No matching catalog drugs. Try the live FDA lookup below.';
    els.catalogList.appendChild(empty);
    return;
  }

  for (const d of filtered) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'catalog-item';
    btn.disabled = activeIds.has(d.id);

    const left = document.createElement('div');
    const name = document.createElement('strong');
    name.style.display = 'block';
    name.style.fontSize = '12px';
    name.textContent = d.brandName;
    const sub = document.createElement('span');
    sub.style.fontSize = '11px';
    sub.style.color = '#526066';
    sub.textContent = d.ingredients.map((i) => i.name).join(', ');
    left.append(name, sub);

    const right = document.createElement('span');
    right.className = 'cat-tag';
    right.textContent = activeIds.has(d.id) ? 'Added' : `+ ${d.category}`;

    btn.append(left, right);
    btn.addEventListener('click', () => addDrug(d.id));
    els.catalogList.appendChild(btn);
  }
}

function renderGauges(analysis) {
  clearNode(els.ingredientGauges);
  const limited = analysis.ingredientTotals.filter((t) => t.limitMg !== null);
  if (!limited.length) {
    const msg = document.createElement('div');
    msg.className = 'card-sub';
    msg.textContent = 'No cumulative daily-limit active ingredients (e.g. Acetaminophen, Caffeine, Ibuprofen) in current selection.';
    els.ingredientGauges.appendChild(msg);
    return;
  }

  for (const item of limited) {
    const card = document.createElement('div');
    card.className = `gauge-card ${item.status}`;

    const top = document.createElement('div');
    top.className = 'gauge-top';
    const name = document.createElement('span');
    name.textContent = item.ingredient;
    const val = document.createElement('span');
    val.className = 'gauge-val';
    val.textContent = `${item.totalMg} / ${item.limitMg} mg (${item.pctOfMax}%)`;
    top.append(name, val);

    const track = document.createElement('div');
    track.className = 'track';
    const fill = document.createElement('div');
    fill.className = 'fill';
    fill.style.width = `${Math.min(100, item.pctOfMax)}%`;
    fill.style.background = item.status === 'overdose' ? '#C83226' : item.status === 'caution' ? '#B45309' : '#0B6E5B';
    track.appendChild(fill);

    const contrib = document.createElement('div');
    contrib.className = 'gauge-contrib';
    contrib.textContent = item.contributors
      .map((c) => `${c.brandName} (${c.subtotalMg}mg)`)
      .join(' + ');

    card.append(top, track, contrib);
    els.ingredientGauges.appendChild(card);
  }
}

function renderInteractionGraph(analysis) {
  clearNode(els.graphWrap);
  const items = state.regimen.map((r) => DRUG_MAP.get(r.drugId)).filter(Boolean);
  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'card-sub';
    empty.textContent = 'Add 2+ items to visualize interaction edges.';
    els.graphWrap.appendChild(empty);
    return;
  }

  const W = 440;
  const H = 260;
  const cx = W / 2;
  const cy = H / 2;
  const radius = Math.min(92, 55 + items.length * 6);

  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Drug interaction network graph' });
  svg.appendChild(svgEl('rect', { x: 0, y: 0, width: W, height: H, rx: 4, fill: '#F6F7F4', stroke: '#D5DCD6' }));

  const coords = new Map();
  items.forEach((drug, idx) => {
    const angle = (idx / items.length) * Math.PI * 2 - Math.PI / 2;
    coords.set(drug.id, {
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
      drug,
    });
  });

  // Draw interaction edges
  for (const inter of analysis.interactions) {
    const p1 = coords.get(inter.drugA);
    const p2 = coords.get(inter.drugB);
    if (!p1 || !p2) continue;

    const color = inter.severity === 'critical' ? '#C83226' : inter.severity === 'moderate' ? '#B45309' : '#0B6E5B';
    const line = svgEl('line', {
      x1: p1.x.toFixed(1),
      y1: p1.y.toFixed(1),
      x2: p2.x.toFixed(1),
      y2: p2.y.toFixed(1),
      stroke: color,
      'stroke-width': state.selectedInteractionId === inter.id ? 4.5 : 2.8,
      'stroke-dasharray': inter.severity === 'spacing' ? '6 4' : 'none',
      style: 'cursor:pointer',
    });
    line.appendChild(svgEl('title', {}, inter.title));
    line.addEventListener('click', () => {
      state.selectedInteractionId = inter.id;
      renderAll();
    });
    svg.appendChild(line);
  }

  // Draw nodes
  const interactingIds = new Set();
  for (const inter of analysis.interactions) {
    interactingIds.add(inter.drugA);
    interactingIds.add(inter.drugB);
  }

  for (const [id, pos] of coords.entries()) {
    const hasAlert = interactingIds.has(id);
    svg.appendChild(
      svgEl('circle', {
        cx: pos.x.toFixed(1),
        cy: pos.y.toFixed(1),
        r: 17,
        fill: hasAlert ? '#11181C' : '#0B6E5B',
        stroke: '#FFFFFF',
        'stroke-width': 2.5,
      }),
    );
    const shortLabelMap = {
      st_johns_wort: "St. John's",
      aspirin_325: 'Aspirin 325',
      aspirin_81: 'Aspirin 81',
      energy_drink: 'Energy Drink',
      iron: 'Iron 65mg',
      warfarin: 'Warfarin',
      lisinopril: 'Lisinopril',
      levothyroxine: 'Levothyroxine',
      sertraline: 'Sertraline',
      ibuprofen: 'Ibuprofen',
    };
    const shortLabel = shortLabelMap[pos.drug.id] || pos.drug.brandName.split(/[\s/(]/)[0].slice(0, 12);
    const labelY = pos.y > cy + 20 ? pos.y + 30 : pos.y - 23;
    svg.appendChild(
      svgEl(
        'text',
        {
          x: pos.x.toFixed(1),
          y: labelY.toFixed(1),
          'text-anchor': 'middle',
          'font-family': 'ui-monospace, monospace',
          'font-size': 10,
          'font-weight': 700,
          fill: '#11181C',
        },
        shortLabel,
      ),
    );
  }

  els.graphWrap.appendChild(svg);
}

function renderAlerts(analysis) {
  clearNode(els.alertsList);
  const combined = [
    ...analysis.overdoseAlerts.map((o) => ({
      id: o.id,
      severity: o.severity,
      title: o.title,
      mechanism: o.riskLabel,
      action: `Split or remove overlapping products: ${o.contributors.map((c) => c.brandName).join(', ')}.`,
    })),
    ...analysis.interactions,
  ];

  els.alertCount.textContent = String(combined.length);
  if (!combined.length) {
    const ok = document.createElement('div');
    ok.className = 'alert-item';
    const t = document.createElement('div');
    t.className = 'alert-title';
    t.textContent = 'No known interactions or daily dose excesses detected.';
    ok.appendChild(t);
    els.alertsList.appendChild(ok);
    return;
  }

  for (const a of combined) {
    const box = document.createElement('div');
    box.className = `alert-item ${a.severity}${state.selectedInteractionId === a.id ? ' selected' : ''}`;
    const title = document.createElement('div');
    title.className = 'alert-title';
    title.textContent = `[${a.severity.toUpperCase()}] ${a.title}`;
    const mech = document.createElement('div');
    mech.className = 'alert-mech';
    mech.textContent = a.mechanism;
    const act = document.createElement('div');
    act.className = 'alert-action';
    act.textContent = `Action: ${a.action}`;
    box.append(title, mech, act);
    els.alertsList.appendChild(box);
  }
}

function renderTimeline(analysis) {
  const schedule = buildSmartSchedule(state.regimen, analysis.interactions);

  clearNode(els.spacingNotes);
  if (schedule.resolvedSpacingNotes.length) {
    els.spacingNotes.classList.remove('hidden');
    const strong = document.createElement('strong');
    strong.textContent = 'Auto-Spacing Applied: ';
    els.spacingNotes.appendChild(strong);
    els.spacingNotes.appendChild(document.createTextNode(schedule.resolvedSpacingNotes.join(' ')));
  } else {
    els.spacingNotes.classList.add('hidden');
  }

  clearNode(els.timelineGrid);
  for (const slot of schedule.slots) {
    const col = document.createElement('div');
    col.className = 'slot-col';

    const head = document.createElement('div');
    head.className = 'slot-head';
    const t = document.createElement('div');
    t.className = 'slot-time';
    t.textContent = `${slot.time} — ${slot.label}`;
    const n = document.createElement('div');
    n.className = 'slot-note';
    n.textContent = slot.note;
    head.append(t, n);
    col.appendChild(head);

    if (!slot.doses.length) {
      const empty = document.createElement('div');
      empty.className = 'card-sub';
      empty.textContent = 'No doses scheduled';
      col.appendChild(empty);
    } else {
      for (const d of slot.doses) {
        const chip = document.createElement('div');
        chip.className = 'pill-chip';
        const b = document.createElement('strong');
        b.textContent = d.brandName;
        const h = document.createElement('span');
        h.textContent = `${d.category} • ${d.hint}`;
        chip.append(b, h);
        col.appendChild(chip);
      }
    }
    els.timelineGrid.appendChild(col);
  }
}

function renderQuestions(analysis) {
  clearNode(els.questionsList);
  if (!analysis.pharmacistQuestions.length) {
    const li = document.createElement('li');
    li.textContent = 'No specific interaction questions triggered. Confirm standard dosing with your pharmacist.';
    els.questionsList.appendChild(li);
    return;
  }
  for (const q of analysis.pharmacistQuestions) {
    const li = document.createElement('li');
    li.textContent = q;
    els.questionsList.appendChild(li);
  }
}

function renderAll() {
  renderRegimenList();
  renderCatalog();
  const analysis = analyzeRegimen(state.regimen);

  els.statusStrip.className = `card status-strip ${analysis.statusTone}`;
  els.statusLabel.textContent = analysis.statusLabel;
  els.safetyScore.textContent = String(analysis.score);
  els.cntCritical.textContent = `${analysis.counts.critical} Critical`;
  els.cntModerate.textContent = `${analysis.counts.moderate} Moderate`;
  els.cntSpacing.textContent = `${analysis.counts.spacing} Spacing`;
  els.statusSummary.textContent =
    analysis.activeCount === 0
      ? 'Select a scenario preset or add medications from the cabinet.'
      : `Analyzed ${analysis.activeCount} active items and ${analysis.ingredientTotals.length} unique active ingredients.`;

  renderGauges(analysis);
  renderInteractionGraph(analysis);
  renderAlerts(analysis);
  renderTimeline(analysis);
  renderQuestions(analysis);
}

// Event Listeners
els.presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => loadPreset(btn.dataset.preset));
});

els.clearBtn.addEventListener('click', () => {
  state.activePreset = null;
  state.regimen = [];
  els.presetBtns.forEach((b) => b.classList.remove('active'));
  renderAll();
});

els.printBtn.addEventListener('click', () => window.print());
els.catalogSearch.addEventListener('input', renderCatalog);
els.categoryFilter.addEventListener('change', renderCatalog);

els.copyQuestionsBtn.addEventListener('click', async () => {
  const analysis = analyzeRegimen(state.regimen);
  const text = analysis.pharmacistQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n');
  await navigator.clipboard.writeText(text || 'No pharmacist alerts.');
  els.copyQuestionsBtn.textContent = 'Copied!';
  setTimeout(() => {
    els.copyQuestionsBtn.textContent = 'Copy Checklist';
  }, 1500);
});

els.fdaForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = els.fdaQuery.value.trim();
  if (!q) return;
  els.fdaResult.classList.remove('hidden');
  clearNode(els.fdaResult);
  const loading = document.createElement('div');
  loading.textContent = `Querying openFDA Drug Label API for "${q}"...`;
  els.fdaResult.appendChild(loading);

  try {
    const res = await lookupOpenFdaLabel(q);
    clearNode(els.fdaResult);
    if (!res.found) {
      els.fdaResult.textContent = `No FDA label found for "${res.query}". Try a generic name (e.g. Metoprolol, Lisinopril).`;
      return;
    }
    const title = document.createElement('strong');
    title.style.display = 'block';
    title.textContent = `${res.brandName} (${res.genericName}) — ${res.route}`;
    els.fdaResult.appendChild(title);

    if (res.boxedWarning) {
      const bw = document.createElement('p');
      bw.style.color = '#C83226';
      bw.textContent = `BOXED WARNING: ${res.boxedWarning}...`;
      els.fdaResult.appendChild(bw);
    }
    if (res.drugInteractions) {
      const di = document.createElement('p');
      di.textContent = `FDA Interactions: ${res.drugInteractions}...`;
      els.fdaResult.appendChild(di);
    } else if (res.warnings) {
      const w = document.createElement('p');
      w.textContent = `FDA Warnings: ${res.warnings}...`;
      els.fdaResult.appendChild(w);
    }

    const custom = buildCustomDrug(res);
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn btn-mini no-print';
    addBtn.id = 'fda-add-btn';
    addBtn.textContent = state.regimen.some((r) => r.drugId === custom.id)
      ? 'Already in regimen'
      : `+ Add ${custom.brandName} to regimen`;
    addBtn.disabled = state.regimen.some((r) => r.drugId === custom.id);
    addBtn.addEventListener('click', () => {
      addDrug(registerCustomDrug(custom).id);
      addBtn.textContent = 'Added to regimen';
      addBtn.disabled = true;
    });
    els.fdaResult.appendChild(addBtn);
  } catch (err) {
    clearNode(els.fdaResult);
    els.fdaResult.textContent = `openFDA lookup unavailable: ${err.message}`;
  }
});

// Boot with URL ?preset= param or default to 'grandpa'
const params = new URLSearchParams(window.location.search);
const presetParam = params.get('preset');
loadPreset(PATIENT_PRESETS[presetParam] ? presetParam : 'grandpa');

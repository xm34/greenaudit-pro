/**
 * Client reports, built only from the audit's own records. Returns complete HTML documents;
 * every value from the audit is escaped, and nothing here calls the AI.
 */
import { combineMeasures, endUses } from './savings.js';
import { benchmark } from './benchmarks.js';
import { getFinancialAssumptions } from './finance.js';
import { measurementCost } from './mv.js';
import { isRealWeather } from './weather.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => { const n = typeof v === 'string' ? parseFloat(v) : v; return Number.isFinite(n) ? n : 0; };
const int = (v) => Math.round(num(v)).toLocaleString('en-US');
const usd = (v) => (num(v) < 0 ? `-$${int(-num(v))}` : `$${int(v)}`);
const years = (v) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? 'n/a' : `${Number(v).toFixed(1)} yrs`);
const words = (v) => { const t = String(v ?? '').replace(/_/g, ' ').trim(); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
const list = (v) => (Array.isArray(v) ? v.filter(Boolean) : []);

/** "2025-03-01" or an ISO time as "March 1, 2025". Plain dates are not shifted by time zone. */
export function longDate(value) {
  if (!value) return '';
  const plain = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const d = new Date(plain ? `${value}T12:00:00` : value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

export const ACCENTS = { green: '#15803d', blue: '#1d4ed8', slate: '#334155', orange: '#b45309' };

const addressOf = (audit) => {
  const l = audit?.location || {};
  return [l.address, l.city, [l.state, l.zip_code].filter(Boolean).join(' ')].filter(Boolean).join(', ');
};
const area = (audit) => num(audit?.floor_area);
const rows = (pairs) => pairs.filter(([, v]) => v !== '' && v !== null && v !== undefined).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
const table = (head, body, foot = '') => `<table class="${(body.match(/<tr>/g) || []).length <= 6 ? 'short' : ''}"><thead><tr>${head.map(([t, right]) => `<th${right ? ' class="r"' : ''}>${esc(t)}</th>`).join('')}</tr></thead><tbody>${body}</tbody>${foot ? `<tfoot>${foot}</tfoot>` : ''}</table>`;
const td = (v, right) => `<td${right ? ' class="r"' : ''}>${v}</td>`;
const paragraphs = (text) => String(text || '').split(/\n+/).filter((p) => p.trim()).map((p) => `<p>${esc(p.trim())}</p>`).join('');

const includedRecs = (combined) => combined.measures.filter((m) => m.included).map((m) => m.rec);
const paybackOf = (rec) => {
  if (Number.isFinite(rec.simple_payback_years)) return rec.simple_payback_years;
  return num(rec.estimated_savings) > 0 ? num(rec.implementation_cost) / num(rec.estimated_savings) : null;
};

/** The opening text of the report, written from the audit's figures. The user can edit it. */
export function summaryText(audit) {
  const c = combineMeasures(audit?.recommendations, audit);
  const recs = includedRecs(c);
  const b = c.baseline;
  const name = audit?.building_name || audit?.project_name || 'The building';
  const out = [];
  const facts = [words(audit?.building_type).toLowerCase(), area(audit) > 0 ? `${int(area(audit))} square feet` : ''].filter(Boolean).join(' building of ');
  if (b.metered) {
    const fuels = [b.kwhMetered && `${int(b.kwh)} kWh of electricity`, b.thermsMetered && `${int(b.therms)} therms of gas`].filter(Boolean).join(' and ');
    out.push(`${name}${facts ? `, a ${facts},` : ''} uses ${fuels} a year, at a cost of about ${usd(b.cost)}.`);
  } else {
    out.push(`${name}${facts ? ` is a ${facts}` : ' was audited'}. No utility bills were available, so savings are estimated from typical use for a building of this size.`);
  }
  const mark = benchmark(audit);
  if (mark?.peer) {
    const how = mark.percent === 0 ? 'about the same energy per square foot as' : `${Math.abs(mark.percent)}% ${mark.percent > 0 ? 'more' : 'less'} energy per square foot than`;
    out[0] += ` That is ${how} the U.S. ${mark.reference.measure} for its type.`;
  }
  if (recs.length && c.totalSavings > 0) {
    const share = b.metered && b.cost > 0 ? `, or ${Math.round((c.totalSavings / b.cost) * 100)}% of the energy bill` : '';
    out.push(`The audit found ${recs.length === 1 ? 'one measure' : `${recs.length} measures`} that would save energy. ${recs.length === 1 ? 'It' : 'Together they'} would save an estimated ${usd(c.totalSavings)} a year${share}, for an investment of ${usd(c.totalCost)} before incentives${c.totalCost > 0 ? ` and a simple payback of ${c.overallPayback.toFixed(1)} years` : ''}.`);
    const first = recs.filter((r) => num(r.estimated_savings) > 0 && paybackOf(r) !== null).sort((x, y) => paybackOf(x) - paybackOf(y))[0];
    if (recs.length > 1 && first) out.push(`The fastest payback is ${first.title}, at ${paybackOf(first).toFixed(1)} years.`);
  } else {
    out.push('No energy-saving measures have been added to this audit yet.');
  }
  return out.join('\n');
}

/** Numbers in `text` that don't appear in `source`. Used to reject AI rewording that changes figures. */
export function newNumbers(text, source) {
  const get = (t) => (String(t).match(/\d[\d,]*(?:\.\d+)?/g) || []).map((n) => String(parseFloat(n.replace(/,/g, ''))));
  const known = new Set(get(source));
  return [...new Set(get(text).filter((n) => !known.has(n)))];
}

const css = (accent) => `
@page { size: Letter; margin: 0.7in 0.7in 0.8in; }
* { box-sizing: border-box; }
body { font: 10.5pt/1.5 "Segoe UI", Arial, sans-serif; color: #1e293b; margin: 0; background: #fff; }
@media screen { body { padding: 32px; max-width: 850px; margin: 0 auto; } }
header { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; border-bottom: 3px solid ${accent}; padding-bottom: 14px; margin-bottom: 20px; }
header .from { text-align: right; font-size: 9.5pt; color: #475569; }
header .from strong { display: block; color: #1e293b; font-size: 11pt; }
header img { max-height: 64px; max-width: 200px; object-fit: contain; margin-bottom: 4px; }
h1 { font-size: 21pt; line-height: 1.2; margin: 0 0 6px; }
h2 { font-size: 14pt; color: ${accent}; margin: 26px 0 8px; break-after: avoid; }
h3 { font-size: 11pt; margin: 16px 0 4px; break-after: avoid; }
p { margin: 0 0 8px; }
.muted { color: #64748b; font-size: 9.5pt; }
.figures { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 14px 0; }
.figures div { border: 1px solid #cbd5e1; border-radius: 4px; padding: 10px; }
.figures b { display: block; font-size: 15pt; line-height: 1.25; }
.figures span { font-size: 8.5pt; color: #475569; }
table { width: 100%; border-collapse: collapse; margin: 8px 0 12px; font-size: 9.5pt; }
th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
thead th { border-bottom: 2px solid ${accent}; font-weight: 600; }
thead { display: table-header-group; }
tfoot { display: table-row-group; }
.short { break-inside: avoid; }
tr, .photo, .keep { break-inside: avoid; }
.facts th { width: 34%; font-weight: 400; color: #64748b; }
.r { text-align: right; white-space: nowrap; }
tfoot td { font-weight: 700; border-top: 2px solid #94a3b8; border-bottom: 0; }
.bar { display: grid; grid-template-columns: 190px 1fr 110px; gap: 10px; align-items: center; font-size: 9.5pt; margin: 5px 0; }
.bar i { display: block; height: 12px; background: ${accent}; min-width: 1px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.bar i.other { background: #94a3b8; }
.bar span:last-child { text-align: right; }
.photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 8px 0 12px; }
.photo img { width: 100%; height: 150px; object-fit: cover; border: 1px solid #cbd5e1; }
.photo p { font-size: 8.5pt; color: #475569; margin: 2px 0 0; }
ul { margin: 4px 0 10px; padding-left: 20px; }
svg text { font: 8pt "Segoe UI", Arial, sans-serif; fill: #475569; }
`;

const bar = (label, value, max, text, other) => `<div class="bar"><span>${esc(label)}</span><span><i class="${other ? 'other' : ''}" style="width:${max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)).toFixed(1) : 0}%"></i></span><span>${esc(text)}</span></div>`;

function monthChart(months, key, unit, color) {
  const values = months.map((m) => num(m?.[key]));
  if (values.filter((v) => v > 0).length < 3) return '';
  const max = Math.max(...values);
  const w = 680 / values.length;
  const bars = values.map((v, i) => {
    const h = (v / max) * 95;
    return `<rect x="${(i * w + 5).toFixed(1)}" y="${(112 - h).toFixed(1)}" width="${(w - 10).toFixed(1)}" height="${h.toFixed(1)}" fill="${color}"/>`
      + `<text x="${(i * w + w / 2).toFixed(1)}" y="${(108 - h).toFixed(1)}" text-anchor="middle">${int(v)}</text>`
      + `<text x="${(i * w + w / 2).toFixed(1)}" y="126" text-anchor="middle">${esc(String(months[i].month || '').slice(0, 3))}</text>`;
  }).join('');
  return `<div class="keep"><h3>${esc(unit)} by month</h3><svg viewBox="0 0 680 130" width="100%" role="img" aria-label="${esc(unit)} by month">${bars}</svg></div>`;
}

function documentHtml({ title, subtitle, profile, reportDate, preparedBy, accent, body }) {
  const color = ACCENTS[accent] || ACCENTS.green;
  // Only files stored by the app are used as a logo
  const logo = /^(app:\/\/local\/files\/|data:image\/)/.test(profile?.company_logo || '') ? `<img src="${esc(profile.company_logo)}" alt="">` : '';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css(color)}</style></head><body>
<header><div><h1>${esc(title)}</h1>${subtitle.filter(Boolean).map((s) => `<div>${esc(s)}</div>`).join('')}</div>
<div class="from">${logo}${profile?.company_name ? `<strong>${esc(profile.company_name)}</strong>` : ''}${preparedBy ? `<div>Prepared by ${esc(preparedBy)}</div>` : ''}<div>${esc(longDate(reportDate))}</div></div></header>
${body}</body></html>`;
}

const EQUIPMENT_DETAIL = (s) => [s.manufacturer, s.model, s.capacity_btu ? `${int(s.capacity_btu)} BTU/hr` : '', s.age_years ? `${s.age_years} years old` : '', s.condition ? `${words(s.condition).toLowerCase()} condition` : ''].filter(Boolean).join(', ');

export function visitHasContent(v) {
  return [v?.photos, v?.measurements, v?.voice_notes, v?.equipment_scans].some((l) => list(l).length > 0) || list(v?.checklist_items).some((i) => i.completed || i.notes);
}

function visitSection(visits) {
  return visits.filter(visitHasContent).map((v) => {
    const photos = list(v.photos).filter((p) => /^(app:\/\/local\/files\/|data:image\/)/.test(p.url || ''));
    const notes = [
      ...list(v.checklist_items).filter((i) => i.notes).map((i) => `${i.item}: ${i.notes}`),
      ...list(v.voice_notes).map((n) => n.transcription).filter(Boolean),
    ];
    const done = list(v.checklist_items).filter((i) => i.completed).length;
    return `<h3>Visit on ${esc(longDate(v.session_date))}</h3>
${done ? `<p>${done} of ${v.checklist_items.length} checklist items completed.</p>` : ''}
${notes.length ? `<ul>${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
${list(v.measurements).length ? table([['Measurement'], ['Where'], ['Reading', true]], v.measurements.filter(Boolean).map((m) => `<tr>${td(esc(words(m.type)))}${td(esc(m.location))}${td(esc(`${m.value} ${m.unit || ''}`), true)}</tr>`).join('')) : ''}
${list(v.equipment_scans).length ? table([['Equipment recorded'], ['Details']], v.equipment_scans.filter(Boolean).map((e) => `<tr>${td(esc(e.equipment_type))}${td(esc([EQUIPMENT_DETAIL(e), e.serial ? `serial ${e.serial}` : '', e.notes].filter(Boolean).join(', ')))}</tr>`).join('')) : ''}
${photos.length ? `<div class="photos">${photos.map((p) => `<div class="photo"><img src="${esc(p.url)}" alt=""><p>${esc([p.equipment_tag, p.category && p.category !== 'general' ? words(p.category) : ''].filter(Boolean).join(', '))}</p></div>`).join('')}</div>` : ''}`;
  }).join('');
}

const phaseOf = (rec) => {
  const p = paybackOf(rec);
  if (p === null) return 2;
  return p <= 3 ? 0 : p <= 10 ? 1 : 2;
};
const PHASES = [
  ['Start here', 'Pays back within 3 years.'],
  ['Plan and budget', 'Pays back in 3 to 10 years.'],
  ['When equipment is due for replacement', 'Pays back slowly on energy savings alone. Best timed with repairs, replacement or renovation.'],
];

export const REPORT_SECTIONS = [
  ['financial', 'Financial results for each measure'],
  ['plan', 'Suggested order of work'],
  ['visits', 'Site visits and photos'],
  ['equipment', 'Equipment list'],
  ['method', 'How the numbers were worked out'],
];

/** The client's energy audit report. */
export function auditReport({ audit, profile = {}, visits = [], summary, sections = {}, accent = 'green', preparedBy, reportDate, clientName }) {
  const on = (k) => sections[k] !== false;
  const combined = combineMeasures(audit?.recommendations, audit);
  const { baseline: base } = combined;
  const uses = endUses(audit, base);
  const mark = benchmark(audit);
  const fin = getFinancialAssumptions(audit);
  const included = combined.measures.filter((m) => m.included);
  const months = list(audit?.energy_data?.monthly_utility_data);
  const occ = audit?.occupancy_hours || {};
  const hours = [occ.hours_per_day && `${occ.hours_per_day} hours a day`, occ.days_per_week && `${occ.days_per_week} days a week`, occ.weeks_per_year && `${occ.weeks_per_year} weeks a year`].filter(Boolean).join(', ');
  const bin = audit?.advanced_analysis_results?.bin_analysis;
  const seen = visits.filter(visitHasContent);
  let body = '';

  body += `<h2>Summary</h2>${paragraphs(summary ?? summaryText(audit))}`;
  if (included.length) {
    body += `<div class="figures">
<div><b>${usd(base.cost)}</b><span>${base.metered ? 'Energy cost a year now' : 'Estimated energy cost a year'}</span></div>
<div><b>${usd(combined.totalSavings)}</b><span>Estimated savings a year</span></div>
<div><b>${usd(combined.totalCost)}</b><span>Cost of all measures</span></div>
<div><b>${years(combined.overallPayback)}</b><span>Simple payback</span></div></div>`;
  }

  body += `<h2>The building</h2><table class="facts"><tbody>${rows([
    ['Building', audit?.building_name],
    ['Address', addressOf(audit)],
    ['Type', words(audit?.building_type)],
    ['Floor area', area(audit) > 0 ? `${int(area(audit))} square feet` : ''],
    ['Stories', audit?.number_of_stories],
    ['Year built', audit?.year_built],
    ['Occupied', hours],
    ['Climate zone', audit?.location?.climate_zone],
  ])}</tbody></table>`;

  body += '<h2>Energy use today</h2>';
  if (base.metered) {
    const line = (label, use, unit, rate) => `<tr>${td(label)}${td(`${int(use)} ${unit}`, true)}${td(`$${rate.toFixed(3)} per ${unit === 'kWh' ? 'kWh' : 'therm'}`, true)}${td(usd(use * rate), true)}</tr>`;
    body += table([['Utility'], ['Use a year', true], ['Rate', true], ['Cost a year', true]],
      (base.kwhMetered ? line('Electricity', base.kwh, 'kWh', base.electricityRate) : '') + (base.thermsMetered ? line('Natural gas', base.therms, 'therms', base.gasRate) : ''),
      `<tr><td colspan="3">Total</td>${td(usd(base.cost), true)}</tr>`);
    body += monthChart(months, 'electricity_kwh', 'Electricity (kWh)', '#2563eb') + monthChart(months, 'gas_therms', 'Natural gas (therms)', '#d97706');
  } else {
    body += '<p>This audit has no utility bills. The figures below come from typical energy use for the floor area and should be checked against bills before money is committed.</p>';
  }
  const cost = (kwh, therms) => kwh * base.electricityRate + therms * base.gasRate;
  const split = [['Heating, cooling and fans', cost(uses.kwh.hvac, uses.therms.hvac)], ['Lighting', cost(uses.kwh.lighting, 0)], ['Everything else', cost(uses.kwh.other, uses.therms.other)]];
  const splitTotal = split.reduce((s, [, v]) => s + v, 0);
  if (splitTotal > 0) {
    body += `<div class="keep"><h3>Where the money goes (estimate)</h3>${split.map(([l, v]) => bar(l, v, splitTotal, `${usd(v)} (${Math.round((v / splitTotal) * 100)}%)`)).join('')}</div>`;
  }
  if (mark) {
    const max = Math.max(mark.eui.site, mark.peer?.site || 0);
    body += `<div class="keep"><h3>Compared with similar buildings</h3>${bar('This building', mark.eui.site, max, `${mark.eui.site.toFixed(1)} kBtu/ft²`)}${mark.peer
      ? `${bar(`U.S. ${mark.reference.measure}`, mark.peer.site, max, `${mark.peer.site.toFixed(1)} kBtu/ft²`, true)}<p class="muted">Property type: ${esc(mark.peer.name)}. Energy used on site per square foot in a year. Source: ${esc(mark.reference.name)}. National figure, not adjusted for climate or hours of use.</p>`
      : '<p class="muted">Energy used on site per square foot in a year.</p>'}${num(audit?.benchmarking_data?.energy_star_score) > 0 ? `<p>ENERGY STAR score from Portfolio Manager: ${int(audit.benchmarking_data.energy_star_score)} out of 100.</p>` : ''}</div>`;
  }

  body += '<h2>Energy-saving measures</h2>';
  if (included.length) {
    body += table([['Measure'], ['Savings a year', true], ['Cost', true], ['Payback', true]],
      included.map(({ rec }) => `<tr>${td(`<strong>${esc(rec.title || 'Measure')}</strong>${rec.description ? `<br><span class="muted">${esc(rec.description)}</span>` : ''}${rec.specificModel ? `<br><span class="muted">${esc(rec.specificModel)}</span>` : ''}${rec.ai_generated || rec.source === 'ai' ? '<br><span class="muted">Early estimate. Confirm with a detailed study or a quote.</span>' : ''}`)}${td(usd(rec.estimated_savings), true)}${td(usd(rec.implementation_cost), true)}${td(years(paybackOf(rec)), true)}</tr>`).join(''),
      `<tr><td>All measures together</td>${td(usd(combined.totalSavings), true)}${td(usd(combined.totalCost), true)}${td(years(combined.overallPayback), true)}</tr>`);
    const sum = included.reduce((s, m) => s + num(m.rec.estimated_savings), 0);
    if (sum - combined.totalSavings > 1) body += `<p class="muted">Each row shows a measure on its own. Some measures save the same energy, so together they save less than the rows added up (${usd(sum)}).</p>`;
    const energy = [combined.totalKwh > 0 && `${int(combined.totalKwh)} kWh of electricity`, combined.totalTherms > 0 && `${int(combined.totalTherms)} therms of gas`].filter(Boolean).join(' and ');
    if (energy) body += `<p>In energy, that is ${energy} a year${combined.totalCO2 > 0 ? `, and about ${combined.totalCO2.toFixed(1)} tons less CO₂` : ''}.</p>`;
  } else {
    body += '<p>No measures have been added to this audit yet.</p>';
  }

  if (on('financial') && included.length) {
    body += `<h2>Financial results for each measure</h2>${table([['Measure'], ['Lifetime', true], ['Net present value', true], ['Rate of return', true]],
      included.map(({ rec }) => `<tr>${td(esc(rec.title || 'Measure'))}${td(rec.lifespan_years ? `${int(rec.lifespan_years)} yrs` : 'n/a', true)}${td(Number.isFinite(rec.npv) ? usd(rec.npv) : 'n/a', true)}${td(num(rec.irr_percent) > 0 ? `${num(rec.irr_percent).toFixed(1)}%` : 'n/a', true)}</tr>`).join(''))}
<p class="muted">Each measure on its own. Discount rate ${(fin.discountRate * 100).toFixed(1)}%, energy prices rising ${(fin.escalationRate * 100).toFixed(1)}% a year${fin.analysisPeriod ? `, over the measure's life up to ${fin.analysisPeriod} years` : ", over the measure's life"}. Tax and rebates are not included unless a measure says so. A rate of return of n/a means the savings don't repay the cost in that time.</p>`;
  }

  if (on('plan') && included.length) {
    body += `<h2>Suggested order of work</h2>${PHASES.map(([title, note], i) => {
      const group = included.map((m) => m.rec).filter((r) => phaseOf(r) === i).sort((x, y) => (paybackOf(x) ?? 1e9) - (paybackOf(y) ?? 1e9));
      return group.length ? `<div class="keep"><h3>${title}</h3><p class="muted">${note}</p><ul>${group.map((r) => `<li>${esc(r.title)}: ${usd(r.implementation_cost)}, saves ${usd(r.estimated_savings)} a year</li>`).join('')}</ul></div>` : '';
    }).join('')}`;
  }

  if (on('visits') && seen.length) body += `<h2>Site visits</h2>${visitSection(seen)}`;

  if (on('equipment')) {
    const hvac = list(audit?.hvac_systems); const lights = list(audit?.lighting_systems); const other = [...list(audit?.appliances_equipment), ...list(audit?.industrial_equipment)];
    if (hvac.length + lights.length + other.length) {
      body += '<h2>Equipment list</h2>';
      if (hvac.length) body += table([['Heating and cooling'], ['Details'], ['Efficiency', true]], hvac.map((s) => `<tr>${td(esc(s.system_name || words(s.system_type)))}${td(esc([s.system_name ? words(s.system_type) : '', EQUIPMENT_DETAIL(s)].filter(Boolean).join(', ')))}${td(esc(s.efficiency_rating || ''), true)}</tr>`).join(''));
      if (lights.length) body += table([['Lighting'], ['Type'], ['Fixtures', true], ['Watts each', true], ['Hours a day', true]], lights.map((l) => `<tr>${td(esc(l.location || ''))}${td(esc(words(l.lamp_type || l.fixture_type)))}${td(l.quantity ? int(l.quantity) : '', true)}${td(l.wattage_per_fixture ? int(l.wattage_per_fixture) : '', true)}${td(esc(l.hours_per_day || ''), true)}</tr>`).join(''));
      if (other.length) body += table([['Other equipment'], ['Quantity', true]], other.map((e) => `<tr>${td(esc([e.equipment_name || words(e.category || e.equipment_type), e.manufacturer].filter(Boolean).join(', ')))}${td(e.quantity ? int(e.quantity) : '', true)}</tr>`).join(''));
    }
  }

  if (audit?.notes) body += `<h2>Auditor's notes</h2>${paragraphs(audit.notes)}`;

  if (on('method')) {
    body += `<h2>How the numbers were worked out</h2><ul>
<li>${base.metered ? `Energy use and cost come from the utility bills entered for this building. Electricity is priced at $${base.electricityRate.toFixed(3)} per kWh and gas at $${base.gasRate.toFixed(3)} per therm${num(audit?.energy_data?.electricity_cost_per_kwh) > 0 ? '' : '. The electricity rate is an assumed default'}${base.thermsMetered && !(num(audit?.energy_data?.gas_cost_per_therm) > 0) ? '. The gas rate is an assumed default' : ''}.` : `No bills were entered. Energy use is assumed from the floor area, at $${base.electricityRate.toFixed(3)} per kWh and $${base.gasRate.toFixed(3)} per therm.`}</li>
<li>Savings for each measure are engineering estimates from the building's size, insulation, windows, equipment and hours. Where a detail wasn't recorded, a typical value was used.</li>
<li>Measures that save the same energy are combined so that the total can't exceed what the building uses. The same upgrade suggested twice is counted once.</li>
${bin?.weather_label ? `<li>The detailed heating and cooling analysis used ${esc(bin.weather_label)}.</li>` : ''}
<li>The split between heating, cooling, lighting and other uses is an estimate unless those uses are metered separately.</li>
<li>Costs are budget figures, not quotes. Actual savings depend on weather, energy prices, how the building is used and how the work is done, and are not guaranteed.</li></ul>`;
  }

  return documentHtml({
    title: 'Energy Audit Report',
    subtitle: [audit?.project_name, (clientName ?? audit?.client_name) && `For ${clientName ?? audit.client_name}`, audit?.audit_date && `Audited ${longDate(audit.audit_date)}`],
    profile, reportDate, preparedBy, accent, body,
  });
}

/** Measurement and verification report for one plan. */
export function mvReport({ plan, audit, profile = {}, accent = 'green', preparedBy, reportDate }) {
  const p = plan?.predicted_savings || {};
  const a = plan?.actual_savings || {};
  const d = plan?.mv_plan_details || {};
  const measured = list(plan?.measurement_data);
  const adjusted = a.method === 'weather_adjusted';
  const recorded = isRealWeather(a.weather_source);
  const has = measured.length > 0;
  const compare = (label, pred, act, fmt) => (num(pred) || num(act) ? `<tr>${td(label)}${td(num(pred) ? fmt(pred) : 'not set', true)}${td(has ? fmt(act) : 'not measured', true)}</tr>` : '');
  let body = '<h2>Summary</h2>';
  if (!has) {
    body += '<p>No measurements have been entered yet, so there are no actual savings to report.</p>';
  } else {
    const rate = num(a.savings_realization_rate);
    body += `<p>${esc(plan.ecm_title || 'The upgrade')} is saving an estimated ${usd(a.total_cost_savings)} a year, based on ${measured.length === 1 ? 'one measured period' : `${measured.length} measured periods`}.${num(p.annual_cost_savings) > 0 ? ` The prediction was ${usd(p.annual_cost_savings)}, so it is delivering ${rate.toFixed(0)}% of what was expected.` : ''}</p>`;
    if (num(a.days_measured) > 0 && a.days_measured < 335) body += `<p>Only ${int(a.days_measured)} days are measured so far. The yearly figure is a projection and will change as more periods are added.</p>`;
  }
  body += table([['A year'], ['Predicted', true], ['Actual', true]],
    compare('Cost savings', p.annual_cost_savings, a.total_cost_savings, usd) + compare('Electricity (kWh)', p.annual_kwh_savings, a.total_kwh_savings, int) + compare('Gas (therms)', p.annual_therm_savings, a.total_therm_savings, int) + compare('Peak demand (kW)', p.demand_reduction_kw, a.average_demand_reduction_kw, (v) => num(v).toFixed(1)));

  if (has) {
    body += `<h2>Measured periods</h2>${table([['Period'], ['kWh expected', true], ['kWh measured', true], ['Therms expected', true], ['Therms measured', true], ['Saved', true]],
      measured.map((m) => {
        const exp = m.expected_kwh ?? null;
        const saved = exp === null ? null : measurementCost({ expected_kwh: 0, kwh_consumption: m.expected_kwh, therm_consumption: m.expected_therms }, audit) - measurementCost(m, audit);
        return `<tr>${td(m.period_start ? `${esc(m.period_start)} to<br>${esc(m.measurement_date)}` : esc(m.measurement_date))}${td(exp === null ? 'n/a' : int(exp), true)}${td(int(m.kwh_consumption), true)}${td(exp === null ? 'n/a' : int(m.expected_therms), true)}${td(int(m.therm_consumption), true)}${td(saved === null ? 'n/a' : usd(saved), true)}</tr>`;
      }).join(''))}
<p class="muted">${adjusted ? `Expected use is what the building would have used without the upgrade in ${recorded ? 'the weather recorded for each period' : 'a typical year\'s weather for the season. Recorded weather was not available'}.` : 'These periods are compared with an average slice of the baseline year and are not corrected for weather.'}</p>`;
    const notes = measured.filter((m) => m.notes);
    if (notes.length) body += `<ul>${notes.map((m) => `<li>${esc(m.measurement_date)}: ${esc(m.notes)}</li>`).join('')}</ul>`;
  }

  const reasons = list(plan?.variance_analysis?.variance_reasons); const actions = list(plan?.variance_analysis?.corrective_actions);
  if (reasons.length) body += `<h2>Why results differ from the prediction</h2><ul>${reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`;
  if (actions.length) body += `<h2>Next steps</h2><ul>${actions.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`;

  body += `<h2>Method</h2><table class="facts"><tbody>${rows([
    ['Plan type', String(d.plan_type || '').replace(/_/g, ' ')],
    ['Measured', words(d.measurement_interval)],
    ['Implemented', longDate(plan?.implementation_date)],
    ['Baseline', adjusted ? `${longDate(a.baseline_start)} to ${longDate(a.baseline_end)}, from ${a.baseline_from}` : 'Annual energy use from the audit'],
    ['Weather', adjusted ? words(a.weather_label) : 'Not corrected'],
    ['Weather fit, electricity', a.fit_kwh == null ? '' : `Weather explains ${a.fit_kwh}% of month-to-month changes`],
    ['Weather fit, gas', a.fit_therms == null ? '' : `Weather explains ${a.fit_therms}% of month-to-month changes`],
  ])}</tbody></table>
<p>${adjusted ? 'Baseline energy use is split into a constant part and parts that rise with heating and cooling degree days (base 65°F). Savings are the use this model expects for each measured period minus the measured use, priced at the audit\'s energy rates. The yearly figure applies the same percentage to the baseline year.' : 'Savings are the baseline year\'s average use for one period minus the measured use, scaled to a year.'} Changes in how the building is used, such as longer hours or new equipment, are not corrected for.</p>`;
  if (a.weather_partial) body += '<p>Weather records for the most recent days were not published when this was calculated.</p>';

  return documentHtml({
    title: 'Savings Verification Report',
    subtitle: [plan?.ecm_title, [audit?.project_name, audit?.building_name].filter(Boolean).join(', '), audit?.client_name && `For ${audit.client_name}`],
    profile, reportDate, preparedBy, accent, body,
  });
}

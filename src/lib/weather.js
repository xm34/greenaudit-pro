/**
 * Hourly weather for a building, used by the analysis functions.
 * Real weather comes from Open-Meteo's ERA5 archive (free, no key). When it can't be
 * reached the building's typical climate is used and `source` says so.
 */
import { climateFor, typicalYear } from './climate.js';

const cache = new Map();
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const num = (v) => { const n = typeof v === 'string' ? parseFloat(v) : v; return Number.isFinite(n) ? n : null; };

/** Last date the archive holds (it runs about 5 days behind; allow a week). */
export const latestWeatherDate = () => iso(Date.now() - 7 * DAY);

export const isRealWeather = (source) => source === 'open-meteo_era5';

async function getJson(url, headers) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function cached(key, load) {
  if (!cache.has(key)) cache.set(key, load().catch((e) => { cache.delete(key); throw e; }));
  return cache.get(key);
}

export async function coordinates(location) {
  const lat = num(location?.latitude);
  const lon = num(location?.longitude);
  if (lat !== null && lon !== null) return { lat, lon };
  const { address, city, state, zip_code: zip } = location || {};
  const area = [city, [state, zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  // A street address the map service doesn't know falls back to the city
  const queries = [...new Set([[address, area].filter(Boolean).join(', '), area])].filter(Boolean);
  for (const q of queries) {
    const hits = await cached(`geo:${q}`, () => getJson(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
      { 'User-Agent': 'GreenAuditPro/1.1 (desktop energy audit app)' }));
    const hit = Array.isArray(hits) ? hits[0] : null;
    if (hit && num(hit.lat) !== null && num(hit.lon) !== null) return { lat: num(hit.lat), lon: num(hit.lon), name: hit.display_name };
  }
  return null;
}

// Times come back in the building's local time ("2025-01-31T14:00"); read them as written,
// so the result doesn't depend on this computer's time zone.
function parseHours(data) {
  const h = data?.hourly;
  if (!Array.isArray(h?.time) || !h.time.length || h.temperature_2m?.length !== h.time.length) return null;
  return h.time.map((t, i) => ({
    year: +t.slice(0, 4), month: +t.slice(5, 7), day: +t.slice(8, 10), hour: +t.slice(11, 13),
    tempF: h.temperature_2m[i],
    dewF: h.dew_point_2m?.[i] ?? null,
    rh: h.relative_humidity_2m?.[i] ?? null,
    wind: h.wind_speed_10m?.[i] ?? null,
    dni: h.direct_normal_irradiance?.[i] ?? null,
    dhi: h.diffuse_radiation?.[i] ?? null,
  }));
}

/**
 * Hourly weather between two dates (default: the last full calendar year).
 * Returns { hours, source, label, start, end }.
 */
export async function hourlyWeather(location, { start, end } = {}) {
  const lastYear = new Date().getUTCFullYear() - 1;
  const from = start || `${lastYear}-01-01`;
  const latest = latestWeatherDate();
  const wanted = end || `${lastYear}-12-31`;
  const to = wanted > latest ? latest : wanted;
  try {
    const at = from <= to ? await coordinates(location) : null;
    if (at) {
      const vars = 'temperature_2m,dew_point_2m,relative_humidity_2m,wind_speed_10m,direct_normal_irradiance,diffuse_radiation';
      const url = `https://archive-api.open-meteo.com/v1/era5?latitude=${at.lat}&longitude=${at.lon}&start_date=${from}&end_date=${to}`
        + `&hourly=${vars}&temperature_unit=fahrenheit&wind_speed_unit=ms&timezone=auto`;
      const hours = parseHours(await cached(url, () => getJson(url)));
      if (hours) {
        return { hours, source: 'open-meteo_era5', label: `recorded weather, ${from} to ${to}`, location: at.name || null, start: from, end: to };
      }
    }
  } catch (e) {
    console.warn('[weather] using typical weather instead:', e?.message || e);
  }
  const climate = climateFor(location);
  return { hours: typicalYear(climate), source: climate.source, label: climate.label, location: null, start: null, end: null };
}

/** Heating and cooling degree days (base 65°F) for each { start, end } period, ends included. */
export async function degreeDays(location, periods) {
  if (!periods.length) return { source: 'none', label: '', periods: [] };
  const start = periods.map((p) => p.start).sort()[0];
  const end = periods.map((p) => p.end).sort().at(-1);
  const w = await hourlyWeather(location, { start, end });
  const real = isRealWeather(w.source);
  const days = new Map();
  for (const h of w.hours) {
    if (!Number.isFinite(h.tempF)) continue;
    const md = `${String(h.month).padStart(2, '0')}-${String(h.day).padStart(2, '0')}`;
    const key = real ? `${h.year}-${md}` : md;
    const d = days.get(key) || { sum: 0, n: 0 };
    d.sum += h.tempF; d.n += 1;
    days.set(key, d);
  }
  return {
    source: w.source,
    label: w.label,
    periods: periods.map((p) => {
      let hdd = 0; let cdd = 0; let n = 0; let missing = 0;
      for (let t = Date.parse(p.start); t <= Date.parse(p.end); t += DAY) {
        const key = real ? iso(t) : iso(t).slice(5);
        const d = days.get(key) || (key.endsWith('02-29') ? days.get('02-28') : null);
        n += 1;
        if (!d) { missing += 1; continue; }
        const mean = d.sum / d.n;
        hdd += Math.max(0, 65 - mean);
        cdd += Math.max(0, mean - 65);
      }
      return { ...p, days: n, hdd: Math.round(hdd * 10) / 10, cdd: Math.round(cdd * 10) / 10, covered: n - missing, complete: missing === 0 };
    }),
  };
}

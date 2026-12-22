/**
 * Offline climate data. Used when real weather can't be fetched, so the result
 * still belongs to the building's own climate and says that it is an estimate.
 */

// Typical heating/cooling degree days (base 65°F) by ASHRAE climate zone
export const CLIMATE_ZONES = {
  '1A': [200, 5000], '1B': [300, 4500], '2A': [1500, 3000], '2B': [1000, 3500],
  '3A': [2500, 1500], '3B': [2000, 2000], '3C': [2500, 500], '4A': [4500, 1000],
  '4B': [4000, 800], '4C': [4500, 300], '5A': [5500, 800], '5B': [5000, 1000],
  '6A': [6500, 600], '6B': [6000, 700], '7': [8000, 400], '8': [10000, 200],
};
const DEFAULT_CLIMATE = [4500, 1000];

// The climate zone most of each state's population lives in
const STATE_ZONES = {
  AL: '3A', AK: '7', AZ: '2B', AR: '3A', CA: '3B', CO: '5B', CT: '5A', DE: '4A', DC: '4A', FL: '2A',
  GA: '3A', HI: '1A', ID: '5B', IL: '5A', IN: '5A', IA: '5A', KS: '4A', KY: '4A', LA: '2A', ME: '6A',
  MD: '4A', MA: '5A', MI: '5A', MN: '6A', MS: '3A', MO: '4A', MT: '6B', NE: '5A', NV: '3B', NH: '6A',
  NJ: '4A', NM: '4B', NY: '5A', NC: '3A', ND: '7', OH: '5A', OK: '3A', OR: '4C', PA: '5A', RI: '5A',
  SC: '3A', SD: '6A', TN: '4A', TX: '2A', UT: '5B', VT: '6A', VA: '4A', WA: '4C', WV: '5A', WI: '6A', WY: '6B',
};
const STATE_NAMES = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT',
  delaware: 'DE', 'district of columbia': 'DC', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL',
  indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD',
  massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE',
  nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC',
  'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI',
  'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT', virginia: 'VA',
  washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY',
};

const CITY_CLIMATES = {
  'las cruces, NM': [2400, 2800], 'santa fe, NM': [5800, 450], 'albuquerque, NM': [4200, 1450],
  'roswell, NM': [2800, 2400], 'farmington, NM': [5200, 950], 'phoenix, AZ': [1000, 4300],
  'tucson, AZ': [1400, 3400], 'denver, CO': [6000, 700], 'el paso, TX': [2300, 2900],
  'new york, NY': [4800, 1100], 'los angeles, CA': [1400, 1200], 'chicago, IL': [6300, 850],
  'houston, TX': [1200, 3300], 'miami, FL': [150, 4400], 'seattle, WA': [4800, 150],
  'minneapolis, MN': [7800, 800], 'atlanta, GA': [2800, 1800],
};

export function stateCode(state) {
  const s = String(state || '').trim();
  return STATE_NAMES[s.toLowerCase()] || (STATE_ZONES[s.toUpperCase()] ? s.toUpperCase() : null);
}

function zoneKey(zone) {
  if (!zone) return null;
  const z = String(zone).toUpperCase().replace(/ZONE|[\s-]/g, '');
  return [z, z.replace(/[ABC]$/, ''), `${z.replace(/[ABC]$/, '')}A`].find((k) => CLIMATE_ZONES[k]) || null;
}

/** Best offline climate for a location: { HDD65, CDD65, source, label }. */
export function climateFor(location) {
  const loc = location || {};
  const state = stateCode(loc.state);
  const cityKey = `${String(loc.city || '').trim().toLowerCase()}, ${state}`;
  const make = ([HDD65, CDD65], source, label) => ({ HDD65, CDD65, source, label });
  if (CITY_CLIMATES[cityKey]) return make(CITY_CLIMATES[cityKey], 'typical_city', `typical weather for ${loc.city}, ${state}`);
  const zone = zoneKey(loc.climate_zone);
  if (zone) return make(CLIMATE_ZONES[zone], 'typical_zone', `typical weather for climate zone ${zone}`);
  if (state) return make(CLIMATE_ZONES[STATE_ZONES[state]], 'typical_state', `typical weather for ${state}`);
  return make(DEFAULT_CLIMATE, 'typical_us', 'average US weather (no location on the audit)');
}

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/**
 * A smooth 8,760-hour year whose degree days match the climate. The yearly mean follows
 * exactly from HDD − CDD; the summer/winter swing is solved so that HDD comes out right.
 */
export function typicalYear(climate) {
  const mean = 65 - (climate.HDD65 - climate.CDD65) / 365;
  const dayMean = (d, swing) => mean - swing * Math.cos((2 * Math.PI * (d - 20)) / 365);
  const hdd = (swing) => {
    let sum = 0;
    for (let d = 0; d < 365; d++) sum += Math.max(0, 65 - dayMean(d, swing));
    return sum;
  };
  let lo = 0;
  let hi = 80;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (hdd(mid) < climate.HDD65) lo = mid; else hi = mid;
  }
  const hours = [];
  let d = 0;
  MONTH_DAYS.forEach((days, m) => {
    for (let day = 1; day <= days; day++, d++) {
      const t = dayMean(d, lo);
      for (let hour = 0; hour < 24; hour++) {
        hours.push({ month: m + 1, day, hour, tempF: t + 10 * Math.cos((2 * Math.PI * (hour - 15)) / 24) });
      }
    }
  });
  return hours;
}

/** Summary (degree days, 5°F bins, monthly averages, design temperatures) of an hourly year. */
export function summarizeHours(hours) {
  const valid = hours.filter((h) => Number.isFinite(h.tempF));
  if (!valid.length) return null;
  const days = new Map();
  const bins = new Map();
  const months = Array.from({ length: 12 }, () => ({ sum: 0, n: 0 }));
  for (const h of valid) {
    const key = `${h.year || ''}-${h.month}-${h.day}`;
    const day = days.get(key) || { sum: 0, n: 0 };
    day.sum += h.tempF; day.n += 1;
    days.set(key, day);
    const bin = Math.round(h.tempF / 5) * 5;
    bins.set(bin, (bins.get(bin) || 0) + 1);
    months[h.month - 1].sum += h.tempF; months[h.month - 1].n += 1;
  }
  let hdd = 0;
  let cdd = 0;
  for (const { sum, n } of days.values()) {
    hdd += Math.max(0, 65 - sum / n);
    cdd += Math.max(0, sum / n - 65);
  }
  const sorted = valid.map((h) => h.tempF).sort((a, b) => a - b);
  const pct = (p) => Math.round(sorted[Math.round((sorted.length - 1) * p)]);
  return {
    hdd65: Math.round(hdd),
    cdd65: Math.round(cdd),
    design_temp_heating: pct(0.01),
    design_temp_cooling: pct(0.99),
    bin_data_f: [...bins.entries()].sort((a, b) => a[0] - b[0]).map(([temp_f, n]) => ({ temp_f, hours: n })),
    monthly_avg_temps_f: months.map(({ sum, n }) => (n ? Math.round((sum / n) * 10) / 10 : null)),
  };
}

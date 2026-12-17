import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { validateAuditInputs, checkAnalysisResults, sanitizeRecommendations } from '../../shared/auditValidation.ts';

// Share of lighting/plug load still running when the building is unoccupied.
const UNOCCUPIED_LOAD_FRACTION = 0.2;

// The audit form records blower-door results as ACH50 (air changes at 50 Pa).
// Heat-loss math needs natural (operating) air changes, roughly ACH50 / 20
// (LBL rule of thumb). Without a test we assume 0.7 natural ACH.
const ACH50_TO_NATURAL = 20;
function naturalAchFromAudit(audit) {
  const ach50 = Number(audit?.building_envelope?.air_sealing?.air_changes_per_hour);
  if (Number.isFinite(ach50) && ach50 > 0) return Math.max(0.05, ach50 / ACH50_TO_NATURAL);
  return 0.7;
}

/*
References (key sources used in equations below):
- ASHRAE Handbook—Fundamentals (Heat Transfer, Infiltration, Internal Gains, Degree-Hour bin methods)
- U.S. EPA eGRID 2022 (CO2 emission factors)
- U.S. DOE EnergyPlus Engineering Reference (Balance point, load components)
- NREL PVWatts v6 documentation (solar modeling; used elsewhere in app)
- CIBSE Guide A (typical internal gains and air change rates)
*/

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { audit_id, interval_data_file_uri, people_count_override, people_watts_override } = body || {};

    if (!audit_id) {
      return Response.json({ error: 'audit_id is required' }, { status: 400 });
    }

    // Load the requested audit directly instead of paging the whole collection
    const auditData = await base44.entities.EnergyAudit.get(audit_id)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!auditData) {
      return Response.json({ error: 'Audit not found' }, { status: 404 });
    }

    // Check the inputs are physically plausible before running any physics on them
    const inputCheck = validateAuditInputs(auditData);

    // Apply per-run occupancy overrides for this specific audit (non-persistent)
    const augmentedAudit = {
      ...auditData,
      occupancy_hours: {
        ...(auditData.occupancy_hours || {}),
        ...(Number.isFinite(people_count_override) ? { people_count: people_count_override } : {}),
        ...(Number.isFinite(people_watts_override) ? { people_watts: people_watts_override } : {}),
      },
    };

    // Compute advanced analysis with preference for 15-min interval-driven bins when available
    let intervalResult = null;
    if (interval_data_file_uri) {
      intervalResult = await analyzeIntervalData(base44, interval_data_file_uri, augmentedAudit);
    } else if (Array.isArray(auditData?.energy_data?.monthly_utility_data) && auditData.energy_data.monthly_utility_data.some((m: any) => toNum(m?.electricity_kwh, 0) > 0)) {
      // NEW: synthesize 15-min from monthly when no CSV
      intervalResult = await analyzeFromMonthly(base44, augmentedAudit);
    }
    let binAnalysis = intervalResult?.bin_analysis_15min || null;
    if (!binAnalysis) {
      try { binAnalysis = await runBinAnalysis(base44, augmentedAudit); } catch (e) { console.error("Bin analysis failed:", e); binAnalysis = null; }
    }
    const intervalAnalysis = intervalResult?.interval_analysis || auditData.advanced_analysis_results?.interval_analysis || null;

    const results = { bin_analysis: binAnalysis, interval_analysis: intervalAnalysis };

    // Generate ECM recommendations using EnergyPlus-style equations
    const recommendations = await generateECMRecommendations(base44, augmentedAudit);

    // Cap savings against the building's real annual energy spend and strip impossible values
    const electricityRate = toNum(auditData?.energy_data?.electricity_cost_per_kwh, 0.12) || 0.12;
    const gasRate = toNum(auditData?.energy_data?.gas_cost_per_therm, 1.25) || 1.25;
    const meteredCost =
      (toNum(auditData?.energy_data?.annual_electricity_kwh, 0) || 0) * electricityRate +
      (toNum(auditData?.energy_data?.annual_gas_therms, 0) || 0) * gasRate;
    const baselineAnnualCost = meteredCost > 0 ? meteredCost : 0;

    const cleanRecommendations = sanitizeRecommendations(recommendations, baselineAnnualCost);
    const resultChecks = checkAnalysisResults(augmentedAudit, results);
    const validation = {
      inputs: inputCheck,
      results: resultChecks,
      baseline_annual_cost_usd: Math.round(baselineAnnualCost),
    };

    // Replace only the recommendations this analysis (or the built-in calculator) produced;
    // keep AI suggestions and anything added by hand.
    const analysisRecs = cleanRecommendations.map((r: any) => ({ ...r, source: 'analysis' }));
    const newTitles = new Set(analysisRecs.map((r: any) => String(r.title || '').toLowerCase()));
    const keptRecs = (Array.isArray(auditData?.recommendations) ? auditData.recommendations : []).filter((r: any) =>
      r && !['analysis', 'calculated'].includes(r.source) && !newTitles.has(String(r.title || '').toLowerCase())
    );
    await base44.entities.EnergyAudit.update(audit_id, {
      advanced_analysis_results: results,
      recommendations: [...analysisRecs, ...keptRecs],
    });

    return Response.json({ success: true, results, recommendations: analysisRecs, validation });
  } catch (error) {
    console.error('Error in runAdvancedAnalysis:', error);
    return Response.json(
      { error: 'Failed to run advanced analysis', details: error.message },
      { status: 500 }
    );
  }
});

// Real-weather helpers (geocoding + hourly temps via Open-Meteo ERA5)
async function geocodeLocation(query, contactEmail) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': `EnergyAuditPro/1.0 (${contactEmail || 'contact@example.com'})` },
    signal: AbortSignal.timeout(10000)
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!Array.isArray(data) || data.length === 0) return null;
  const item = data[0];
  const lat = parseFloat(item.lat);
  const lon = parseFloat(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon, display_name: item.display_name };
}

async function fetchHourlyTemps(lat, lon) {
  const url = `https://archive-api.open-meteo.com/v1/era5?latitude=${lat}&longitude=${lon}&start_date=2020-01-01&end_date=2020-12-31&hourly=temperature_2m&temperature_unit=fahrenheit&timezone=UTC`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) return null;
  const data = await res.json();
  const time = data?.hourly?.time;
  const tempsF = data?.hourly?.temperature_2m;
  if (!Array.isArray(time) || !Array.isArray(tempsF) || time.length !== tempsF.length || time.length === 0) return null;
  return { time, tempsF };
}

function getAuditLatLon(audit) {
  const lat = toNum(audit?.location?.latitude, null);
  const lon = toNum(audit?.location?.longitude, null);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}

function getAuditLocationQuery(audit) {
  const city = audit?.location?.city;
  const state = audit?.location?.state;
  const zip = audit?.location?.zip_code;
  const address = audit?.location?.address;
  return address || (city && state ? `${city}, ${state}${zip ? ' ' + zip : ''}` : (zip || city || null));
}

function buildBinsFromHourly(time, tempsF) {
  const finiteTemps = tempsF.filter((t)=>Number.isFinite(t));
  if (finiteTemps.length === 0) return null;
  const minT = Math.min(...finiteTemps);
  const maxT = Math.max(...finiteTemps);
  const start = Math.floor(minT/5)*5;
  const end = Math.ceil(maxT/5)*5;
  const binMap = new Map();
  for (let t of finiteTemps) {
    const key = Math.round(t/5)*5;
    binMap.set(key, (binMap.get(key) || 0) + 1);
  }
  for (let k=start; k<=end; k+=5) { if (!binMap.has(k)) binMap.set(k, 0); }
  return Array.from(binMap.entries()).sort((a,b)=>a[0]-b[0]).map(([temp_f, hours])=>({ temp_f, hours }));
}

async function getBinsForAudit(audit) {
        try {
          const coords = getAuditLatLon(audit);
          if (coords) {
            const hourly = await fetchHourlyTemps(coords.lat, coords.lon);
            if (hourly) {
              const bins = buildBinsFromHourly(hourly.time, hourly.tempsF);
              if (bins && bins.length) return bins;
            }
          }
          const query = getAuditLocationQuery(audit);
          if (query) {
            const contactEmail = Deno.env.get('NREL_EMAIL');
            const geo = await geocodeLocation(query, contactEmail);
            if (geo) {
              const hourly = await fetchHourlyTemps(geo.lat, geo.lon);
              if (hourly) {
                const bins = buildBinsFromHourly(hourly.time, hourly.tempsF);
                if (bins && bins.length) return bins;
              }
            }
          }
        } catch (_e) {}
        // Fallback synthetic (~warm-dry) scaled to 8760 hrs
  const pairs = [
    { temp_f: 30, hours: 400 }, { temp_f: 40, hours: 900 }, { temp_f: 50, hours: 1200 }, { temp_f: 60, hours: 1700 },
    { temp_f: 70, hours: 1800 }, { temp_f: 80, hours: 1400 }, { temp_f: 90, hours: 1000 }, { temp_f: 100, hours: 360 }
  ];
  const total = pairs.reduce((s, p) => s + p.hours, 0);
  const scale = 8760 / total;
  return pairs.map(p => ({ temp_f: p.temp_f, hours: Math.round(p.hours * scale) }));
}

/*
BIN METHOD IMPLEMENTATION (referencable):
- UA_total = Σ(U_i * A_i) + UA_infiltration          [ASHRAE Fundamentals]
- UA_infiltration ≈ 1.08 * CFM                        [BTU/hr-F], CFM from ACH and building volume
  where CFM = (ACH * Volume) / 60
- Internal gains sensible heat:
  Q_internal = (Lighting_W + Equipment_W) * 3.412 * schedule + People * 245 BTU/hr
  (schedule = occupied fraction of the year + 20% baseload while unoccupied)
  3.412 BTU/hr per watt (electric to heat); People sensible ≈ 245 BTU/hr-person (sedentary) [ASHRAE Fundamentals]
- Heating balance point:
  T_hbp = T_heat_set - Q_internal / UA_total          [derived steady-state balance]
- Cooling balance point (sensible-only approximation):
  T_cbp = T_cool_set - (Q_internal + Q_solar_avg) / UA_total
  (we approximate Q_solar_avg with a conservative window-area-based constant)
- Degree-hour summation over bins (temp T, hours H):
  Heating_BTU = Σ max( UA*(T_hbp - T), 0 ) * H
  Cooling_BTU = Σ max( UA*(T - T_cbp), 0 ) * H
  (T_cbp already includes internal + solar gains; adding them again double counts)
  [ASHRAE bin method]
- Energy conversions:
  kWh = BTU / (EER * 1000) for cooling (EER typical default 10.0–11.5 if unknown)
  Therms = BTU / (100,000 * AFUE) for heating (AFUE default 0.85–0.9 if unknown)
*/

async function runBinAnalysis(base44, audit) {
  // Essentials
  const floorArea = toNum(audit.floor_area, 0);
  if (!(floorArea > 0)) {
    // Cannot compute physically without geometry
    return null;
  }

  // Geometry assumptions (common practice, ref: ASHRAE / DOE prototypes)
  const stories = Math.max(1, Math.round(toNum(audit.number_of_stories, 1)));
  const storyHeightFt = 10; // ft/story (typical commercial)
  const buildingHeightFt = storyHeightFt * stories;

  // For perimeter of approx. square footprint: P ≈ 4 * sqrt(A)
  const perimeterFt = 4 * Math.sqrt(floorArea / stories);
  const wallAreaFt2 = perimeterFt * buildingHeightFt;
  const roofAreaFt2 = floorArea / stories;

  // Envelope properties with realistic defaults (R-values from ASHRAE/Fundamentals typical)
  const R_wall = clampMin(toNum(audit.building_envelope?.wall_construction?.insulation_r_value, 13), 1);
  const R_roof = clampMin(toNum(audit.building_envelope?.roof_construction?.insulation_r_value, 30), 1);
  const U_wall = 1 / R_wall;
  const U_roof = 1 / R_roof;

  // Window area: use provided or default WWR ≈ 15% of wall area
  const providedWindowArea = (audit.windows_doors?.windows || []).reduce(
    (sum, w) => sum + toNum(w?.total_area_sqft, 0),
    0
  );
  const windowAreaFt2 = providedWindowArea > 0 ? providedWindowArea : 0.15 * wallAreaFt2;
  // Typical double-pane U-value ~0.5 BTU/hr-ft2-F
  const U_window = 0.5;

  // Infiltration: ACH sensible default (ASHRAE ranges widely; 0.5–1.0 ACH for older stock)
  const ach = naturalAchFromAudit(audit);
  const volumeFt3 = floorArea * storyHeightFt; // floor_area is total floor area across all stories
  const cfm = (ach * volumeFt3) / 60; // ft3/min
  const UA_infiltration = 1.08 * cfm; // BTU/hr-F

  const UA_walls = U_wall * wallAreaFt2;
  const UA_roof = U_roof * roofAreaFt2;
  const UA_windows = U_window * windowAreaFt2;
  const UA_total = UA_walls + UA_roof + UA_windows + UA_infiltration;

  if (!(UA_total > 0)) {
    return null;
  }

  // Internal gains:
  // If not provided, use typical densities: lighting 1.0 W/ft2 (older), equipment 0.75 W/ft2 (office)
  const lightWattsProvided = (audit.lighting_systems || []).reduce(
    (sum, z) => sum + (toNum(z.wattage_per_fixture, 0) * toNum(z.quantity, 0)),
    0
  );
  const equipWattsProvided = (audit.appliances_equipment || []).reduce(
    (sum, a) => sum + (toNum(a.power_rating_watts, 0) * toNum(a.quantity, 0)),
    0
  );
  const lightingW = lightWattsProvided > 0 ? lightWattsProvided : 1.0 * floorArea;
  const equipmentW = equipWattsProvided > 0 ? equipWattsProvided : 0.75 * floorArea;

  // Occupancy: allow explicit people watts and apply only during occupancy schedule
  const peopleCount =
    toNum(audit.occupancy_hours?.people_count, 0) > 0
      ? Math.round(audit.occupancy_hours.people_count)
      : Math.max(1, Math.round(floorArea / 200));
  const peopleWattsPerPerson = toNum(audit.occupancy_hours?.people_watts, 60);
  const hoursPerDay = toNum(audit.occupancy_hours?.hours_per_day, 10) || 10;
  const daysPerWeek = toNum(audit.occupancy_hours?.days_per_week, 5) || 5;
  const weeksPerYear = toNum(audit.occupancy_hours?.weeks_per_year, 52) || 52;
  const opHours = hoursPerDay * daysPerWeek * weeksPerYear;
  const occupancyDuty = clamp(opHours / 8760, 0, 1);
  const Q_people_BTUh = peopleCount * peopleWattsPerPerson * 3.412 * occupancyDuty;
  const Q_internal_BTUh = (lightingW + equipmentW) * 3.412 * (occupancyDuty + UNOCCUPIED_LOAD_FRACTION * (1 - occupancyDuty)) + Q_people_BTUh;

  // Solar gains (very simplified, averaged) — reference: ASHRAE window SHGC effects; here a constant proxy
  // Typical range is large; use conservative average 8 BTU/hr-ft2 across the year for gross estimation when no solar model present.
  const Q_solar_avg_BTUh = windowAreaFt2 * 8;

  // Setpoints (typical values, ref. ASHRAE/DOE prototypes)
  const T_heat_set = 68; // °F
  const T_cool_set = 75; // °F

  // Balance points
  let T_hbp = T_heat_set - Q_internal_BTUh / UA_total;
  let T_cbp = T_cool_set - (Q_internal_BTUh + Q_solar_avg_BTUh) / UA_total;

  // Sanity window: real buildings typically 35–75°F for balance points (avoid physically impossible outputs driven by extreme inputs)
  // NOTE: This is only a guardrail; main drivers above are physically-based.
  T_hbp = clamp(T_hbp, 35, 75);
  T_cbp = clamp(T_cbp, 35, 80);

  // Get temperature bin data (°F bins with hours per bin) from real weather if possible
  const bins = await getBinsForAudit(audit);
  // bins guaranteed populated

  // Degree-hour summations
  let annualHeatingBTU = 0;
  let annualCoolingBTU = 0;

  for (const bin of bins) {
    const T = toNum(bin.temp_f, null);
    const H = toNum(bin.hours, 0);
    if (T === null || H <= 0) continue;

    // Heating sensible load
    const heatRate = UA_total * Math.max(T_hbp - T, 0); // BTU/hr
    annualHeatingBTU += heatRate * H;

    // Cooling sensible load (include internal and simplified solar)
    const coolRate = Math.max(UA_total * (T - T_cbp), 0);
    annualCoolingBTU += coolRate * H;
  }

  // Equipment efficiencies (defaults if unknown)
  // Cooling: EER (Btu/Wh), typical packaged ~10.0; SEER≈EER*1.12; when unknown we use EER=11.0
  const coolingEER = auditCoolingEER(audit);
  const cooling_kWh = annualCoolingBTU / (coolingEER * 1000); // EER is BTU per watt-hour

  // Heating: derive baseline AFUE from audit (gas furnace) if available, otherwise default 0.9
  let baselineAFUE = 0.9;
  const hvacSystemsRB = audit.hvac_systems || [];
  for (const sys of hvacSystemsRB) {
    if ((sys.system_type === 'furnace' || sys.system_type === 'boiler') && sys.fuel_type === 'natural_gas') {
      const effNum = parseFloat(sys.efficiency_rating?.match(/[\d.]+/)?.[0]);
      if (Number.isFinite(effNum) && effNum > 0 && effNum <= 100) {
        baselineAFUE = Math.max(0.5, Math.min(0.98, effNum / 100));
        break;
      }
    }
  }
  const AFUE = baselineAFUE;
  const heating_therms = annualHeatingBTU / (100000 * AFUE);

  // Emissions (EPA eGRID / EPA factors)
  // Avg U.S. grid (2022): ~0.417 kg CO2/kWh => 0.000417 metric tons/kWh
  // Natural gas: 53.06 kg CO2/MMBtu => 5.3 kg/therm => 0.0053 metric tons/therm
  const CO2_tons_per_kWh = 0.000417;
  const CO2_tons_per_therm = 0.0053;
  const co2_cooling_tons = cooling_kWh * CO2_tons_per_kWh;
  const co2_heating_tons = heating_therms * CO2_tons_per_therm;

  return {
    balance_point_f: round1(T_hbp),
    cooling_balance_point_f: round1(T_cbp),
    annual_cooling_btu: Math.round(annualCoolingBTU),
    annual_heating_btu: Math.round(annualHeatingBTU),
    annual_cooling_kwh: round1(cooling_kWh),
    annual_heating_therms: round1(heating_therms),
    // Same field names the interval-data path uses, which is what the
    // dashboard reads; without these it showed 0 kWh / 0 therms.
    heating_kwh: 0,
    heating_therms: round1(heating_therms),
    cooling_kwh: round1(cooling_kWh),
    co2_cooling_tons: round3(co2_cooling_tons),
    co2_heating_tons: round3(co2_heating_tons),
    assumptions: {
      stories,
      story_height_ft: storyHeightFt,
      wall_area_ft2: Math.round(wallAreaFt2),
      roof_area_ft2: Math.round(roofAreaFt2),
      window_area_ft2: Math.round(windowAreaFt2),
      U_wall: round3(U_wall),
      U_roof: round3(U_roof),
      U_window: U_window,
      UA_total: Math.round(UA_total),
      ach,
      cfm: Math.round(cfm),
      internal_gains_btuh: Math.round(Q_internal_BTUh),
      solar_gains_avg_btuh: Math.round(Q_solar_avg_BTUh),
      setpoints_f: { heat: T_heat_set, cool: T_cool_set },
      refs: [
        'ASHRAE Handbook—Fundamentals (Heat Transfer, Infiltration, Internal Gains, Degree-Hour Methods)',
        'EPA eGRID 2022 (CO2 factors): https://www.epa.gov/egrid',
        'DOE EnergyPlus Engineering Reference: https://energyplus.net/documentation',
      ],
    },
  };
}

// Minimal interval analysis + 15-min temperature-aligned bin method (uses audit location)
async function analyzeIntervalData(base44, fileUri, audit) {
  try {
    const res = await base44.functions.invoke('getPrivateFile', { file_uri: fileUri });
    const csv = res?.data?.content || '';
    if (!csv) return { interval_analysis: null, bin_analysis_15min: null };

    // Parse simple CSV: timestamp,kW (header tolerant)
    const rows = csv.trim().split(/\r?\n/);
    const header = rows[0].toLowerCase();
    const dataRows = header.includes('timestamp') ? rows.slice(1) : rows;

    const intervals = []; // {tsMs, kW}
    let peakKW = 0; let totalKWh = 0; let count = 0;
    const hourBuckets = {}; // hour -> sum kW, n

    for (const line of dataRows) {
      const parts = line.split(',');
      if (parts.length < 2) continue;
      const ts = new Date(parts[0]);
      const kW = parseFloat(parts[1]);
      if (isNaN(ts.getTime()) || !isFinite(kW)) continue;
      const tsMs = ts.getTime();
      intervals.push({ tsMs, kW });
      peakKW = Math.max(peakKW, kW);
      totalKWh += kW * 0.25; // 15-min
      count += 1;
      const hour = ts.getHours();
      if (!hourBuckets[hour]) hourBuckets[hour] = { sum: 0, n: 0 };
      hourBuckets[hour].sum += kW; hourBuckets[hour].n += 1;
    }

    if (intervals.length === 0) {
      return { interval_analysis: null, bin_analysis_15min: null };
    }

    intervals.sort((a,b)=>a.tsMs-b.tsMs);

    // Fetch hourly weather for audit location (prefer explicit audit coordinates)
    let hourly = null;
    try {
      const coords = getAuditLatLon(audit);
      if (coords) {
        hourly = await fetchHourlyTemps(coords.lat, coords.lon);
      }
      if (!hourly) {
        const query = getAuditLocationQuery(audit);
        if (query) {
          const contactEmail = Deno.env.get('NREL_EMAIL');
          const geo = await geocodeLocation(query, contactEmail);
          if (geo) hourly = await fetchHourlyTemps(geo.lat, geo.lon);
        }
      }
    } catch (_e) {}

    let temps = [];
    if (hourly?.time?.length && hourly?.tempsF?.length && hourly.time.length === hourly.tempsF.length) {
      // Build interpolator aligned to interval timestamps
      const timeMs = hourly.time.map(t => new Date(t).getTime());
      const vals = hourly.tempsF;
      let idx = 0;
      for (const r of intervals) {
        while (idx + 1 < timeMs.length && timeMs[idx + 1] <= r.tsMs) idx++;
        const t0 = timeMs[idx]; const t1 = timeMs[Math.min(idx+1, timeMs.length-1)];
        const v0 = vals[idx]; const v1 = vals[Math.min(idx+1, vals.length-1)];
        const frac = t1 > t0 ? (r.tsMs - t0) / (t1 - t0) : 0;
        const tempF = (v0 != null && v1 != null) ? (v0 + (v1 - v0) * Math.max(0, Math.min(1, frac))) : null;
        temps.push(tempF);
      }
    } else {
      // No weather available
      temps = new Array(intervals.length).fill(null);
    }

    // Build 5°F bins with 15-min weighting
    const binMap = new Map(); // key -> {count, hours, sum_kw, min_kw, max_kw}
    const seriesT = []; const seriesKW = [];
    for (let i=0; i<intervals.length; i++) {
      const tF = temps[i];
      const kW = intervals[i].kW;
      if (tF == null || !isFinite(kW)) continue;
      seriesT.push(tF); seriesKW.push(kW);
      const key = Math.round(tF/5)*5;
      const cur = binMap.get(key) || { count:0, hours:0, sum_kw:0, min_kw:Infinity, max_kw:-Infinity };
      cur.count += 1; cur.hours += 0.25; cur.sum_kw += kW; cur.min_kw = Math.min(cur.min_kw, kW); cur.max_kw = Math.max(cur.max_kw, kW);
      binMap.set(key, cur);
    }

    const bins_5f = Array.from(binMap.entries()).sort((a,b)=>a[0]-b[0]).map(([temp_f, v]) => ({
      temp_f,
      intervals: v.count,
      hours: Number(v.hours.toFixed(2)),
      avg_kw: Number((v.sum_kw / Math.max(1, v.count)).toFixed(2)),
      min_kw: Number(v.min_kw.toFixed(2)),
      max_kw: Number(v.max_kw.toFixed(2)),
      total_kwh: Number((v.sum_kw * 0.25).toFixed(1))
    }));

    // Helper: percentile and slope
    function percentile(arr, p) {
      if (!arr?.length) return null; const s=[...arr].sort((a,b)=>a-b); const i=(s.length-1)*p; const lo=Math.floor(i), hi=Math.ceil(i); return lo===hi?s[lo]:s[lo]+(s[hi]-s[lo])*(i-lo);
    }
    function linSlope(xs, ys) {
      const n = Math.min(xs.length, ys.length); if (n<2) return 0;
      let sumX=0,sumY=0,sumXY=0,sumXX=0; for (let i=0;i<n;i++){ const x=xs[i], y=ys[i]; sumX+=x; sumY+=y; sumXY+=x*y; sumXX+=x*x; }
      const denom = n*sumXX - sumX*sumX; if (denom===0) return 0; return (n*sumXY - sumX*sumY)/denom;
    }

    // Estimate balance point by maximizing opposite slopes magnitude
    const base_kw = percentile(seriesKW, 0.10) ?? 0;
    let bestBP = 60; let bestScore = -Infinity;
    for (let bp=45; bp<=75; bp++) {
      const coldX=[]; const coldY=[]; const hotX=[]; const hotY=[];
      for (let i=0;i<seriesT.length;i++) {
        const T = seriesT[i]; const K = seriesKW[i];
        if (T < bp) { coldX.push(T); coldY.push(K); } else if (T > bp) { hotX.push(T); hotY.push(K); }
      }
      const slopeCold = linSlope(coldX, coldY); // expect negative for elec heat
      const slopeHot = linSlope(hotX, hotY);   // expect positive for cooling
      const score = Math.max(0, -slopeCold) + Math.max(0, slopeHot);
      if (score > bestScore && (coldX.length>=10 || hotX.length>=10)) { bestScore = score; bestBP = bp; }
    }

    // Attribute energy above base_kw to heating/cooling by side of BP
    let heatingKwh = 0; let coolingKwh = 0; let alignedCount = 0;
    for (let i=0;i<seriesT.length;i++) {
      const T = seriesT[i]; const K = seriesKW[i]; const delta = Math.max(0, K - base_kw);
      if (T < bestBP) heatingKwh += delta * 0.25; else if (T > bestBP) coolingKwh += delta * 0.25;
      alignedCount++;
    }

    // Build interval summary
    const hours = Object.keys(hourBuckets).map(h=>parseInt(h,10)).sort((a,b)=>a-b);
    const hourlyProfile = hours.map(h=>({ hour: h, average_kw: Number((hourBuckets[h].sum/hourBuckets[h].n).toFixed(2)) }));
    const totalHours = count * 0.25; const avgKW = totalHours>0 ? totalKWh/totalHours : 0; const loadFactor = peakKW>0 ? (avgKW/peakKW)*100 : 0;

    const interval_analysis = {
      peak_demand_kw: Number(peakKW.toFixed(2)),
      average_load_kw: Number(avgKW.toFixed(2)),
      load_factor_percent: Number(loadFactor.toFixed(1)),
      total_kwh: Number(totalKWh.toFixed(0)),
      load_profile_data: hourlyProfile,
      intervals_parsed: intervals.length,
      intervals_aligned: alignedCount
    };

    const bin_analysis_15min = {
      balance_point_f: bestBP,
      heating_kwh: Number(heatingKwh.toFixed(1)),
      heating_therms: 0,
      cooling_kwh: Number(coolingKwh.toFixed(1)),
      bins_5f,
      assumptions: {
        method: '15min_interval_regression',
        base_kw: Number((base_kw||0).toFixed(2)),
        bin_size_f: 5
      }
    };

    return { interval_analysis, bin_analysis_15min };
  } catch (_e) {
    return { interval_analysis: null, bin_analysis_15min: null };
  }
}

// Synthetic 15-min interval generation from monthly utility data
async function analyzeFromMonthly(base44, audit) {
  try {
    // Build monthly electricity totals map (index 0-11)
    const monthly = new Array(12).fill(0);
    const items = Array.isArray(audit?.energy_data?.monthly_utility_data) ? audit.energy_data.monthly_utility_data : [];
    const monthNameToIndex = {
      jan: 0, january: 0,
      feb: 1, february: 1,
      mar: 2, march: 2,
      apr: 3, april: 3,
      may: 4,
      jun: 5, june: 5,
      jul: 6, july: 6,
      aug: 7, august: 7,
      sep: 8, sept: 8, september: 8,
      oct: 9, october: 9,
      nov: 10, november: 10,
      dec: 11, december: 11,
    };
    for (const it of items) {
      const mRaw = (it?.month || '').toString().trim();
      let mIdx = null;
      if (/^\d+$/.test(mRaw)) {
        const n = parseInt(mRaw, 10);
        if (n >= 1 && n <= 12) mIdx = n - 1;
      } else if (mRaw) {
        const key = mRaw.toLowerCase();
        if (key in monthNameToIndex) mIdx = monthNameToIndex[key];
      }
      if (mIdx != null) {
        const kwh = Number(it?.electricity_kwh) || 0;
        monthly[mIdx] += Math.max(0, kwh);
      }
    }
    const totalMonthly = monthly.reduce((s,v)=>s+v,0);
    if (!(totalMonthly > 0)) {
      return { interval_analysis: null, bin_analysis_15min: null };
    }

    // Geocode + hourly temps for alignment (2020 ERA5 as in other flows)
    let hourly = null;
    try {
      const coords = getAuditLatLon(audit);
      if (coords) {
        hourly = await fetchHourlyTemps(coords.lat, coords.lon);
      }
      if (!hourly) {
        const query = getAuditLocationQuery(audit);
        if (query) {
          const contactEmail = Deno.env.get('NREL_EMAIL');
          const geo = await geocodeLocation(query, contactEmail);
          if (geo) hourly = await fetchHourlyTemps(geo.lat, geo.lon);
        }
      }
    } catch (_e) {}
    if (!hourly?.time?.length || !hourly?.tempsF?.length || hourly.time.length !== hourly.tempsF.length) {
      return { interval_analysis: null, bin_analysis_15min: null };
    }

    // Build hourly weights by temperature deviation around 60°F, then scale to monthly totals
    const bp = 60;
    const time = hourly.time; const tempsF = hourly.tempsF;
    const hourWeights = new Array(time.length).fill(0);
    const monthHours = Array.from({length:12}, ()=>({ idxs: [], sumW: 0 }));

    for (let i=0; i<time.length; i++) {
      const ts = new Date(time[i]);
      const m = ts.getUTCMonth();
      const T = tempsF[i];
      const w = 0.3 + 0.7 * Math.min(1, Math.max(0, Math.abs((T ?? bp) - bp) / 30)); // 0.3..1.0
      hourWeights[i] = w;
      monthHours[m].idxs.push(i);
      monthHours[m].sumW += w;
    }

    // Distribute monthly kWh to each hour, then expand to 15-min intervals
    const intervals = []; // {tsMs, kW}
    let peakKW = 0; let totalKWh = 0; let count = 0;
    const hourBuckets = {};

    for (let m=0; m<12; m++) {
      const monthKwh = monthly[m] || 0;
      const sumW = monthHours[m].sumW || 0;
      for (const i of monthHours[m].idxs) {
        const ts = new Date(time[i]);
        const kwhHour = sumW > 0 ? monthKwh * (hourWeights[i] / sumW) : 0;
        const kW = kwhHour; // since 1 hour period
        // Expand to 4 quarters
        for (let q=0; q<4; q++) {
          const tsMs = ts.getTime() + q * 15 * 60 * 1000;
          intervals.push({ tsMs, kW });
          peakKW = Math.max(peakKW, kW);
          totalKWh += kW * 0.25;
          count += 1;
          const h = new Date(tsMs).getHours();
          if (!hourBuckets[h]) hourBuckets[h] = { sum: 0, n: 0 };
          hourBuckets[h].sum += kW; hourBuckets[h].n += 1;
        }
      }
    }

    // Interpolate temps to 15-min intervals
    const timeMs = time.map(t => new Date(t).getTime());
    const vals = tempsF;
    const temps = [];
    let idx = 0;
    for (const r of intervals) {
      while (idx + 1 < timeMs.length && timeMs[idx + 1] <= r.tsMs) idx++;
      const t0 = timeMs[idx]; const t1 = timeMs[Math.min(idx+1, timeMs.length-1)];
      const v0 = vals[idx]; const v1 = vals[Math.min(idx+1, vals.length-1)];
      const frac = t1 > t0 ? (r.tsMs - t0) / (t1 - t0) : 0;
      const tempF = (v0 != null && v1 != null) ? (v0 + (v1 - v0) * Math.max(0, Math.min(1, frac))) : null;
      temps.push(tempF);
    }

    // Build 5°F bins with 15-min weighting
    const binMap = new Map();
    const seriesT = []; const seriesKW = [];
    for (let i=0; i<intervals.length; i++) {
      const tF = temps[i]; const kW = intervals[i].kW;
      if (tF == null || !isFinite(kW)) continue;
      seriesT.push(tF); seriesKW.push(kW);
      const key = Math.round(tF/5)*5;
      const cur = binMap.get(key) || { count:0, hours:0, sum_kw:0, min_kw:Infinity, max_kw:-Infinity };
      cur.count += 1; cur.hours += 0.25; cur.sum_kw += kW; cur.min_kw = Math.min(cur.min_kw, kW); cur.max_kw = Math.max(cur.max_kw, kW);
      binMap.set(key, cur);
    }

    const bins_5f = Array.from(binMap.entries()).sort((a,b)=>a[0]-b[0]).map(([temp_f, v]) => ({
      temp_f,
      intervals: v.count,
      hours: Number(v.hours.toFixed(2)),
      avg_kw: Number((v.sum_kw / Math.max(1, v.count)).toFixed(2)),
      min_kw: Number(v.min_kw.toFixed(2)),
      max_kw: Number(v.max_kw.toFixed(2)),
      total_kwh: Number((v.sum_kw * 0.25).toFixed(1))
    }));

    function percentile(arr, p) {
      if (!arr?.length) return null; const s=[...arr].sort((a,b)=>a-b); const i=(s.length-1)*p; const lo=Math.floor(i), hi=Math.ceil(i); return lo===hi?s[lo]:s[lo]+(s[hi]-s[lo])*(i-lo);
    }
    function linSlope(xs, ys) {
      const n = Math.min(xs.length, ys.length); if (n<2) return 0;
      let sumX=0,sumY=0,sumXY=0,sumXX=0; for (let i=0;i<n;i++){ const x=xs[i], y=ys[i]; sumX+=x; sumY+=y; sumXY+=x*y; sumXX+=x*x; }
      const denom = n*sumXX - sumX*sumX; if (denom===0) return 0; return (n*sumXY - sumX*sumY)/denom;
    }

    const base_kw = percentile(seriesKW, 0.10) ?? 0;
    let bestBP = 60; let bestScore = -Infinity;
    for (let bpTest=45; bpTest<=75; bpTest++) {
      const coldX=[]; const coldY=[]; const hotX=[]; const hotY=[];
      for (let i=0;i<seriesT.length;i++) {
        const T = seriesT[i]; const K = seriesKW[i];
        if (T < bpTest) { coldX.push(T); coldY.push(K); } else if (T > bpTest) { hotX.push(T); hotY.push(K); }
      }
      const slopeCold = linSlope(coldX, coldY);
      const slopeHot = linSlope(hotX, hotY);
      const score = Math.max(0, -slopeCold) + Math.max(0, slopeHot);
      if (score > bestScore && (coldX.length>=10 || hotX.length>=10)) { bestScore = score; bestBP = bpTest; }
    }

    let heatingKwh = 0; let coolingKwh = 0; let alignedCount = 0;
    for (let i=0;i<seriesT.length;i++) {
      const T = seriesT[i]; const K = seriesKW[i]; const delta = Math.max(0, K - base_kw);
      if (T < bestBP) heatingKwh += delta * 0.25; else if (T > bestBP) coolingKwh += delta * 0.25;
      alignedCount++;
    }

    const hours = Object.keys(hourBuckets).map(h=>parseInt(h,10)).sort((a,b)=>a-b);
    const hourlyProfile = hours.map(h=>({ hour: h, average_kw: Number((hourBuckets[h].sum/hourBuckets[h].n).toFixed(2)) }));
    const totalHours = count * 0.25; const avgKW = totalHours>0 ? totalKWh/totalHours : 0; const loadFactor = peakKW>0 ? (avgKW/peakKW)*100 : 0;

    const interval_analysis = {
      peak_demand_kw: Number(peakKW.toFixed(2)),
      average_load_kw: Number(avgKW.toFixed(2)),
      load_factor_percent: Number(loadFactor.toFixed(1)),
      total_kwh: Number(totalMonthly.toFixed(0)),
      load_profile_data: hourlyProfile,
      intervals_parsed: intervals.length,
      intervals_aligned: alignedCount
    };

    const bin_analysis_15min = {
      balance_point_f: bestBP,
      heating_kwh: Number(heatingKwh.toFixed(1)),
      heating_therms: 0,
      cooling_kwh: Number(coolingKwh.toFixed(1)),
      bins_5f,
      assumptions: {
        method: 'synthetic_15min_from_monthly',
        base_kw: Number((base_kw||0).toFixed(2)),
        bin_size_f: 5
      }
    };

    return { interval_analysis, bin_analysis_15min };
  } catch (_e) {
    return { interval_analysis: null, bin_analysis_15min: null };
  }
}

// EnergyPlus-style engine: compute annual energy using heat balance equations and bin weather
function epComputeAnnual(audit, overrides = {}) {
  // Geometry and envelope (same basis as runBinAnalysis but supports overrides)
  const floorArea = toNum(audit.floor_area, 0) || 1000;
  const stories = Math.max(1, Math.round(toNum(audit.number_of_stories, 1)));
  const storyHeightFt = 10;
  const buildingHeightFt = storyHeightFt * stories;
  const perimeterFt = 4 * Math.sqrt(floorArea / stories);
  const wallAreaFt2 = perimeterFt * buildingHeightFt;
  const roofAreaFt2 = floorArea / stories;

  const baseRWall = clampMin(toNum(audit.building_envelope?.wall_construction?.insulation_r_value, 13), 1);
  const R_wall = overrides.wall_r_value ? clampMin(toNum(overrides.wall_r_value, baseRWall), 1) : baseRWall;
  const R_roof = clampMin(toNum(audit.building_envelope?.roof_construction?.insulation_r_value, 30), 1);
  const U_wall = 1 / R_wall;
  const U_roof = 1 / R_roof;
  const providedWindowArea = (audit.windows_doors?.windows || []).reduce((sum, w) => sum + toNum(w?.total_area_sqft, 0), 0);
  const windowAreaFt2 = providedWindowArea > 0 ? providedWindowArea : 0.15 * wallAreaFt2;
  const U_window = 0.5; // double-pane default

  const ach = naturalAchFromAudit(audit);
  const volumeFt3 = floorArea * storyHeightFt; // floor_area is total floor area across all stories
  const cfm = (ach * volumeFt3) / 60;
  const UA_infiltration = 1.08 * cfm; // BTU/hr-F

  const UA_total = U_wall * wallAreaFt2 + U_roof * roofAreaFt2 + U_window * windowAreaFt2 + UA_infiltration;

  // Internal gains (lighting/equipment baseline, then apply overrides)
  const lightWattsProvided = (audit.lighting_systems || []).reduce((sum, z) => sum + (toNum(z.wattage_per_fixture, 0) * toNum(z.quantity, 0)), 0);
  const equipWattsProvided = (audit.appliances_equipment || []).reduce((sum, a) => sum + (toNum(a.power_rating_watts, 0) * toNum(a.quantity, 0)), 0);
  let lightingW = lightWattsProvided > 0 ? lightWattsProvided : 1.0 * floorArea;
  let equipmentW = equipWattsProvided > 0 ? equipWattsProvided : 0.75 * floorArea;
  if (Number.isFinite(overrides.delta_lighting_watts)) {
    lightingW = Math.max(0, lightingW + overrides.delta_lighting_watts);
  }

  // Annual operating hours estimate
  const hoursPerDay = toNum(audit.occupancy_hours?.hours_per_day, 10) || 10;
  const daysPerWeek = toNum(audit.occupancy_hours?.days_per_week, 5) || 5;
  const weeksPerYear = toNum(audit.occupancy_hours?.weeks_per_year, 52) || 52;
  const opHours = hoursPerDay * daysPerWeek * weeksPerYear; // ~2600 default

  // People gains (sensible)
  const peopleCount = toNum(audit.occupancy_hours?.people_count, Math.max(1, Math.round(floorArea / 200)));
  const occupancyDuty = clamp(opHours / 8760, 0, 1);
  const peopleWattsPerPerson = toNum(audit.occupancy_hours?.people_watts, 60);
  const Q_people_BTUh = peopleCount * peopleWattsPerPerson * 3.412 * occupancyDuty;
  const Q_internal_BTUh = (lightingW + equipmentW) * 3.412 * (occupancyDuty + UNOCCUPIED_LOAD_FRACTION * (1 - occupancyDuty)) + Q_people_BTUh;

  // Solar gains (average) via windows
  const Q_solar_avg_BTUh = windowAreaFt2 * 8; // proxy per EP Eng Ref guidance for simple method

  const T_heat_set = 68; const T_cool_set = 75;
  let T_hbp = clamp(T_heat_set - Q_internal_BTUh / UA_total, 35, 75);
  let T_cbp = clamp(T_cool_set - (Q_internal_BTUh + Q_solar_avg_BTUh) / UA_total, 35, 80);

  // Weather bins
  // NOTE: We rely on same bin source as runBinAnalysis; this function expects caller to pass bins for performance.
  // For simplicity within this server function, fetch bins synchronously using the audit location each call.
  // In practice we'd cache, but this is acceptable for audit-scale calls.
  const bins = globalThis.__cachedBins || null; // simple cache

  // Since we can't await here (non-async), epComputeAnnual is used only inside async wrapper below that populates bins.
  return {
    __needs_bins: true,
    computeWithBins: (binData) => {
      let annualHeatingBTU = 0; let annualCoolingBTU = 0;
      for (const bin of binData) {
        const T = toNum(bin.temp_f, null); const H = toNum(bin.hours, 0);
        if (T === null || H <= 0) continue;
        const heatRate = UA_total * Math.max(T_hbp - T, 0);
        annualHeatingBTU += heatRate * H;
        const coolRate = Math.max(UA_total * (T - T_cbp), 0);
        annualCoolingBTU += coolRate * H;
      }

      // HVAC performance
      const coolingEER = Number.isFinite(overrides.cooling_eer) ? overrides.cooling_eer : auditCoolingEER(audit);
      const cooling_kWh = annualCoolingBTU / (coolingEER * 1000); // EER is BTU per watt-hour

      let heating_therms = 0; let heating_kWh = 0;
      const heatingFuel = overrides.heating_fuel || 'gas';
      if (heatingFuel === 'electric') {
        const COP = Number.isFinite(overrides.heating_cop) ? overrides.heating_cop : 3.0;
        heating_kWh = annualHeatingBTU / (COP * 3412);
      } else {
        const AFUE = Number.isFinite(overrides.heating_afue) ? overrides.heating_afue : 0.9;
        heating_therms = annualHeatingBTU / (100000 * AFUE);
      }

      // Other end-uses
      const lighting_kwh = (lightingW * opHours) / 1000;
      const equipment_kwh = (equipmentW * opHours) / 1000;
      const fans_kwh = 0.05 * cooling_kWh; // simple proxy

      const electricityRate = audit.energy_data?.electricity_cost_per_kwh || 0.12;
      const gasRate = audit.energy_data?.gas_cost_per_therm || 1.25;

      const total_kwh = lighting_kwh + equipment_kwh + fans_kwh + cooling_kWh + heating_kWh;
      const total_therms = heating_therms;
      const annual_cost = total_kwh * electricityRate + total_therms * gasRate;

      const CO2_tons_per_kWh = 0.000417; const CO2_tons_per_therm = 0.0053;
      const co2_total = total_kwh * CO2_tons_per_kWh + total_therms * CO2_tons_per_therm;

      return {
        totals: {
          electric_kwh: round1(total_kwh),
          gas_therms: round1(total_therms),
          annual_cost: Math.round(annual_cost),
          co2_tons: round3(co2_total),
        },
        end_uses: {
          cooling_kwh: round1(cooling_kWh),
          heating_kwh: round1(heating_kWh),
          heating_therms: round1(heating_therms),
          lighting_kwh: Math.round(lighting_kwh),
          equipment_kwh: Math.round(equipment_kwh),
          fans_kwh: Math.round(fans_kwh),
        },
      };
    },
  };
}

// Generate ECM Recommendations via EP-style baseline vs scenario simulation
async function generateECMRecommendations(base44, audit) {
        const electricityRate = audit.energy_data?.electricity_cost_per_kwh || 0.12;
        const gasRate = audit.energy_data?.gas_cost_per_therm || 1.25;
        const floorArea = audit.floor_area || 1000;

        // Financial assumptions from audit (user preference)
        const fin = {
          discountRate: Number.isFinite(audit.financial_assumptions?.discount_rate_percent)
            ? (audit.financial_assumptions.discount_rate_percent / 100)
            : 0.05,
          escalationRate: Number.isFinite(audit.financial_assumptions?.energy_escalation_rate_percent)
            ? (audit.financial_assumptions.energy_escalation_rate_percent / 100)
            : 0.02,
          analysisYears: Number.isFinite(audit.financial_assumptions?.analysis_period_years)
            ? audit.financial_assumptions.analysis_period_years
            : 20,
        };

        // Demand charge handling from utility_rate_data when present
        const demandRate = extractDemandRate(audit.energy_data?.utility_rate_data) || 0;
        const baselinePeakKW = toNum(audit.advanced_analysis_results?.interval_analysis?.peak_demand_kw, 0) || 0;

        // Load ECM database for incentives/maintenance/demand reduction percents
        const ecmDb = await base44.entities.ECMDatabase.list().catch(() => []);

        function getDbMatch(title, category) {
          if (!Array.isArray(ecmDb) || ecmDb.length === 0) return null;
          const t = (title || '').toLowerCase();
          const c = (category || '').toLowerCase();
          // simple contains matching
          return ecmDb.find(e => {
            const name = (e.name || '').toLowerCase();
            const cat = (e.category || '').toLowerCase();
            const sub = (e.subcategory || '').toLowerCase();
            return (
              (t && (name.includes(t) || t.includes(name) || sub.includes(t))) ||
              (c && cat === c)
            );
          }) || null;
        }

        function computeFinancials(baseAnnualSavingsUSD, baseCostUSD, category, title) {
          const match = getDbMatch(title, category);
          // Incentives
          let incentivePct = 0;
          if (match?.cost_data?.incentives_available && Number.isFinite(match?.cost_data?.typical_incentive_percent)) {
            const p = match.cost_data.typical_incentive_percent;
            incentivePct = p > 1 ? p / 100 : p;
          }
          const netCost = Math.max(0, baseCostUSD * (1 - incentivePct));

          // Maintenance (annual % of initial)
          let maintenancePct = 0;
          if (Number.isFinite(match?.technical_specs?.maintenance_factor)) {
            const m = match.technical_specs.maintenance_factor;
            maintenancePct = m > 1 ? m / 100 : m;
          }
          const maintenanceAnnual = netCost * maintenancePct;

          // Demand savings
          let demandReductionPct = 0;
          if (Number.isFinite(match?.technical_specs?.demand_reduction_percent)) {
            const d = match.technical_specs.demand_reduction_percent;
            demandReductionPct = d > 1 ? d / 100 : d; // accept 20 or 0.2
          }
          const demandSavingsUSD = demandRate > 0 && baselinePeakKW > 0
            ? baselinePeakKW * demandReductionPct * demandRate * 12
            : 0;

          const firstYearSavingsUSD = Math.max(0, (baseAnnualSavingsUSD || 0) + demandSavingsUSD - maintenanceAnnual);

          const npv = calculateNPVAdvanced(firstYearSavingsUSD, netCost, fin.analysisYears, fin.discountRate, fin.escalationRate, maintenanceAnnual);
          const irr = calculateIRRAdvanced(firstYearSavingsUSD, netCost, fin.analysisYears, fin.escalationRate, maintenanceAnnual);
          const payback = firstYearSavingsUSD > 0 ? Math.round((netCost / firstYearSavingsUSD) * 10) / 10 : null;

          return { netCost, firstYearSavingsUSD, npv, irr, payback };
        }

        // Determine baseline heating AFUE from audit if gas furnace exists
        const hvacSystems = audit.hvac_systems || [];
        let baselineAFUE = 0.9;
        for (const sys of hvacSystems) {
          if ((sys.system_type === 'furnace' || sys.system_type === 'boiler') && sys.fuel_type === 'natural_gas') {
            const effNum = parseFloat(sys.efficiency_rating?.match(/[\d.]+/)?.[0]);
            if (Number.isFinite(effNum) && effNum > 0 && effNum <= 100) {
              baselineAFUE = Math.max(0.5, Math.min(0.98, effNum / 100));
              break;
            }
          }
        }

        // Helper: fetch climate bins once per call and reuse across every ECM scenario
        let binsPromise = null;
        async function getBins() {
          if (!binsPromise) binsPromise = getBinsForAudit(audit);
          return await binsPromise;
        }

        // Thin wrapper to compute EP totals given overrides (same basis as runBinAnalysis)
        async function computeWithOverrides(overrides) {
          const floorArea = toNum(audit.floor_area, 0);
          if (!(floorArea > 0)) return null;

          const stories = Math.max(1, Math.round(toNum(audit.number_of_stories, 1)));
          const storyHeightFt = 10; const buildingHeightFt = storyHeightFt * stories;
          const perimeterFt = 4 * Math.sqrt(floorArea / stories);
          const wallAreaFt2 = perimeterFt * buildingHeightFt;
          const roofAreaFt2 = floorArea / stories;

          const baseRWall = clampMin(toNum(audit.building_envelope?.wall_construction?.insulation_r_value, 13), 1);
          const R_wall = overrides.wall_r_value ? clampMin(toNum(overrides.wall_r_value, baseRWall), 1) : baseRWall;
          const baseRRoof = clampMin(toNum(audit.building_envelope?.roof_construction?.insulation_r_value, 30), 1);
          const R_roof = overrides.roof_r_value ? clampMin(toNum(overrides.roof_r_value, baseRRoof), 1) : baseRRoof;
          const U_wall = 1 / R_wall; const U_roof = 1 / R_roof;
          const providedWindowArea = (audit.windows_doors?.windows || []).reduce((sum, w) => sum + toNum(w?.total_area_sqft, 0), 0);
          const windowAreaFt2 = providedWindowArea > 0 ? providedWindowArea : 0.15 * wallAreaFt2;
          const U_window = 0.5;

          const ach = naturalAchFromAudit(audit);
          const volumeFt3 = floorArea * storyHeightFt; const cfm = (ach * volumeFt3) / 60;
          const UA_infiltration = 1.08 * cfm; const UA_total = U_wall * wallAreaFt2 + U_roof * roofAreaFt2 + U_window * windowAreaFt2 + UA_infiltration;

          const lightWattsProvided = (audit.lighting_systems || []).reduce((sum, z) => sum + (toNum(z.wattage_per_fixture, 0) * toNum(z.quantity, 0)), 0);
          const equipWattsProvided = (audit.appliances_equipment || []).reduce((sum, a) => sum + (toNum(a.power_rating_watts, 0) * toNum(a.quantity, 0)), 0);
          let lightingW = lightWattsProvided > 0 ? lightWattsProvided : 1.0 * floorArea;
          let equipmentW = equipWattsProvided > 0 ? equipWattsProvided : 0.75 * floorArea;
          if (Number.isFinite(overrides.delta_lighting_watts)) lightingW = Math.max(0, lightingW + overrides.delta_lighting_watts);

          const peopleCount = toNum(audit.occupancy_hours?.people_count, Math.max(1, Math.round(floorArea / 200)));
          const opHoursPerDay = toNum(audit.occupancy_hours?.hours_per_day, 10) || 10;
          const opDaysPerWeek = toNum(audit.occupancy_hours?.days_per_week, 5) || 5;
          const opWeeksPerYear = toNum(audit.occupancy_hours?.weeks_per_year, 52) || 52;
          const opHours = opHoursPerDay * opDaysPerWeek * opWeeksPerYear;
          const occupancyDuty = clamp(opHours / 8760, 0, 1);
          const peopleWattsPerPerson = toNum(audit.occupancy_hours?.people_watts, 60);
          const Q_people_BTUh = peopleCount * peopleWattsPerPerson * 3.412 * occupancyDuty;
          const Q_internal_BTUh = (lightingW + equipmentW) * 3.412 * (occupancyDuty + UNOCCUPIED_LOAD_FRACTION * (1 - occupancyDuty)) + Q_people_BTUh;
          const Q_solar_avg_BTUh = windowAreaFt2 * 8;

          const T_heat_set = 68; const T_cool_set = 75;
          let T_hbp = clamp(T_heat_set - Q_internal_BTUh / UA_total, 35, 75);
          let T_cbp = clamp(T_cool_set - (Q_internal_BTUh + Q_solar_avg_BTUh) / UA_total, 35, 80);

          const binData = await getBins();
          if (!Array.isArray(binData) || binData.length === 0) return null;

          let annualHeatingBTU = 0; let annualCoolingBTU = 0;
          for (const bin of binData) {
            const T = toNum(bin.temp_f, null); const H = toNum(bin.hours, 0);
            if (T === null || H <= 0) continue;
            const heatRate = UA_total * Math.max(T_hbp - T, 0);
            annualHeatingBTU += heatRate * H;
            const coolRate = Math.max(UA_total * (T - T_cbp), 0);
            annualCoolingBTU += coolRate * H;
          }

          const coolingEER = Number.isFinite(overrides.cooling_eer) ? overrides.cooling_eer : auditCoolingEER(audit);
          const cooling_kWh = annualCoolingBTU / (coolingEER * 1000); // EER is BTU per watt-hour

          let heating_therms = 0; let heating_kWh = 0;
          const heatingFuel = overrides.heating_fuel || 'gas';
          if (heatingFuel === 'electric') {
            const COP = Number.isFinite(overrides.heating_cop) ? overrides.heating_cop : 3.0;
            heating_kWh = annualHeatingBTU / (COP * 3412);
          } else {
            const AFUE = Number.isFinite(overrides.heating_afue) ? overrides.heating_afue : 0.9;
            heating_therms = annualHeatingBTU / (100000 * AFUE);
          }

          // Reuse opHours computed earlier
          const lighting_kwh = (lightingW * opHours) / 1000;
          const equipment_kwh = (equipmentW * opHours) / 1000;
          const fans_kwh = 0.05 * cooling_kWh;

          const total_kwh = lighting_kwh + equipment_kwh + fans_kwh + cooling_kWh + heating_kWh;
          const total_therms = heating_therms;

          const annual_cost = total_kwh * electricityRate + total_therms * gasRate;

          const CO2_tons_per_kWh = 0.000417; const CO2_tons_per_therm = 0.0053;
          const co2_total = total_kwh * CO2_tons_per_kWh + total_therms * CO2_tons_per_therm;

          return {
            totals: { electric_kwh: round1(total_kwh), gas_therms: round1(total_therms), annual_cost: Math.round(annual_cost), co2_tons: round3(co2_total) },
            end_uses: { cooling_kwh: round1(cooling_kWh), heating_kwh: round1(heating_kWh), heating_therms: round1(heating_therms), lighting_kwh: Math.round(lighting_kwh), equipment_kwh: Math.round(equipment_kwh), fans_kwh: Math.round(fans_kwh) },
          };
        }

        const base = await computeWithOverrides({ heating_afue: baselineAFUE });

        let engineered = [];

        // 1) Envelope: Wall insulation to R-20
        const wallR = audit.building_envelope?.wall_construction?.insulation_r_value;
        if (base && (!wallR || wallR < 20)) {
          const after = await computeWithOverrides({ wall_r_value: 20 });
          if (after) {
            const annualSavings = Math.max(0, base.totals.annual_cost - after.totals.annual_cost);
            const co2Saved = Math.max(0, base.totals.co2_tons - after.totals.co2_tons);
            const nStories = Math.max(1, Math.round(toNum(audit.number_of_stories, 1))); const wallArea = (4 * Math.sqrt(floorArea / nStories)) * (10 * nStories);
            const cost = Math.round((wallArea || floorArea * 0.4) * 2.5);
            engineered.push({
              category: 'Envelope',
              title: 'Wall Insulation Upgrade',
              description: `Upgrade wall insulation from ${wallR ? `R-${wallR}` : 'unknown'} to R-20`,
              specificModel: `Insulation to achieve R-20`,
              estimated_savings: Math.round(annualSavings),
              co2_reduction_tons: round3(co2Saved),
              implementation_cost: cost,
              simple_payback_years: annualSavings > 0 ? Math.round((cost / annualSavings) * 10) / 10 : null,
              npv: calculateNPV(annualSavings, cost, 30, 0.05),
              irr_percent: calculateIRR(annualSavings, cost, 30),
              lifespan_years: 30,
              priority: annualSavings > 500 ? 'High' : 'Medium'
            });
          }
        }

        // Roof Insulation (to R-30)
        const roofR = audit.building_envelope?.roof_construction?.insulation_r_value;
        if (base && (!roofR || roofR < 30)) {
          const after = await computeWithOverrides({ roof_r_value: 30, heating_afue: baselineAFUE });
          if (after) {
            const annualSavings = Math.max(0, base.totals.annual_cost - after.totals.annual_cost);
            const co2Saved = Math.max(0, base.totals.co2_tons - after.totals.co2_tons);
            const roofArea = floorArea / Math.max(1, Math.round(toNum(audit.number_of_stories, 1)));
            const cost = Math.round(roofArea * 2.0);
            engineered.push({
              category: 'Envelope',
              title: 'Roof Insulation Upgrade',
              description: `Increase roof insulation to R-30`,
              specificModel: `Blown-in insulation to achieve R-30`,
              estimated_savings: Math.round(annualSavings),
              co2_reduction_tons: round3(co2Saved),
              implementation_cost: cost,
              simple_payback_years: annualSavings > 0 ? Math.round((cost / annualSavings) * 10) / 10 : null,
              npv: calculateNPV(annualSavings, cost, 25, 0.05),
              irr_percent: calculateIRR(annualSavings, cost, 25),
              lifespan_years: 25,
              priority: annualSavings > 300 ? 'High' : 'Medium'
            });
          }
        }

        // 2) Lighting: zone-level LED retrofits (simulate cooling interaction via internal gains)
        const lightingSystems = audit.lighting_systems || [];
        for (const system of lightingSystems) {
          if (base && system.lamp_type !== 'led') {
            const watts = toNum(system.wattage_per_fixture, 0); const quantity = toNum(system.quantity, 0);
            if (watts > 0 && quantity > 0) {
              // LED uses ~50% of fluorescent/HID wattage, ~15% of incandescent/halogen, ~60% of CFL
              const ledFactor = ['incandescent', 'halogen'].includes(system.lamp_type) ? 0.15 : system.lamp_type === 'cfl' ? 0.6 : 0.5;
              const deltaW = -(watts * (1 - ledFactor)) * quantity;
              const after = await computeWithOverrides({ delta_lighting_watts: deltaW });
              if (after) {
                const annualSavings = Math.max(0, base.totals.annual_cost - after.totals.annual_cost);
                const co2Saved = Math.max(0, base.totals.co2_tons - after.totals.co2_tons);
                const cost = quantity * (system.fixture_type === 'high_bay' ? 250 : 75);
                if (annualSavings > 10) {
                  engineered.push({
                    category: 'Lighting',
                    title: `LED Retrofit - ${system.location || 'Lighting Zone'}`,
                    description: `Replace ${system.lamp_type} with LED`,
                    specificModel: `${Math.round(watts * ledFactor)}W LED fixtures (${quantity} units)`,
                    estimated_savings: Math.round(annualSavings),
                    co2_reduction_tons: round3(co2Saved),
                    implementation_cost: cost,
                    simple_payback_years: annualSavings > 0 ? Math.round((cost / annualSavings) * 10) / 10 : null,
                    npv: calculateNPV(annualSavings, cost, 15, 0.05),
                    irr_percent: calculateIRR(annualSavings, cost, 15),
                    lifespan_years: 15,
                    priority: annualSavings > 300 ? 'High' : 'Medium'
                  });
                }
              }
            }
          }
        }

        // 3) HVAC cooling efficiency upgrade to EER 16 (per system; evaluated vs baseline)
        for (const system of hvacSystems) {
          const currentEff = coolingEerFromRating(system);
          if (base && currentEff && currentEff < 14) {
            const after = await computeWithOverrides({ cooling_eer: 16 });
            if (after) {
              const annualSavings = Math.max(0, base.totals.annual_cost - after.totals.annual_cost);
              const co2Saved = Math.max(0, base.totals.co2_tons - after.totals.co2_tons);
              const cost = Math.round((toNum(system.capacity_btu, floorArea * 30)) * 0.08);
              if (annualSavings > 50) {
                engineered.push({
                  category: 'HVAC',
                  title: `HVAC Efficiency Upgrade - ${system.system_name || 'System'}`,
                  description: `Upgrade cooling from about EER ${currentEff.toFixed(1)} to EER 16 (about 18 SEER)`,
                  specificModel: `High-efficiency heat pump / RTU`,
                  estimated_savings: Math.round(annualSavings),
                  co2_reduction_tons: round3(co2Saved),
                  implementation_cost: cost,
                  simple_payback_years: annualSavings > 0 ? Math.round((cost / annualSavings) * 10) / 10 : null,
                  npv: calculateNPV(annualSavings, cost, 20, 0.05),
                  irr_percent: calculateIRR(annualSavings, cost, 20),
                  lifespan_years: 20,
                  priority: 'High'
                });
              }
            }
          }
        }

        // 3b) Heating system upgrade to 95% AFUE (if baseline AFUE is low)
        if (base && baselineAFUE < 0.92) {
          const after = await computeWithOverrides({ heating_afue: 0.95 });
          if (after) {
            const annualSavings = Math.max(0, base.totals.annual_cost - after.totals.annual_cost);
            const co2Saved = Math.max(0, base.totals.co2_tons - after.totals.co2_tons);
            const furnace = (hvacSystems || []).find(s => (s.system_type === 'furnace' || s.system_type === 'boiler') && s.capacity_btu);
            const capacity = toNum(furnace?.capacity_btu, floorArea * 30);
            const cost = Math.round((capacity || floorArea * 30) * 0.04);
            if (annualSavings > 25) {
              engineered.push({
                category: 'HVAC',
                title: 'High-Efficiency Furnace Upgrade',
                description: `Upgrade heating from ~${Math.round(baselineAFUE*100)}% AFUE to 95% AFUE`,
                specificModel: `Condensing furnace (95% AFUE)`,
                estimated_savings: Math.round(annualSavings),
                co2_reduction_tons: round3(co2Saved),
                implementation_cost: cost,
                simple_payback_years: annualSavings > 0 ? Math.round((cost / annualSavings) * 10) / 10 : null,
                npv: calculateNPV(annualSavings, cost, 20, 0.05),
                irr_percent: calculateIRR(annualSavings, cost, 20),
                lifespan_years: 20,
                priority: annualSavings > 300 ? 'High' : 'Medium'
              });
            }
          }
        }

        // Solar PV ECM (via PVWatts; offsets site kWh up to system size)
        try {
          const measuredKwh = toNum(audit.energy_data?.annual_electricity_kwh, 0);
          const monthlyKwh = Array.isArray(audit.energy_data?.monthly_utility_data)
            ? audit.energy_data.monthly_utility_data.reduce((s, m) => s + toNum(m?.electricity_kwh, 0), 0)
            : 0;
          const breakdownKwh =
            toNum(audit.energy_data?.lighting_kwh, 0) +
            toNum(audit.energy_data?.equipment_kwh, 0) +
            toNum(audit.energy_data?.hvac_cooling_kwh, 0) +
            toNum(audit.energy_data?.hvac_heating_kwh, 0);
          const baselineKwh = (base?.totals?.electric_kwh || 0) || measuredKwh || monthlyKwh || breakdownKwh;
          const city = audit.location?.city;
          const state = audit.location?.state;
          const zip = audit.location?.zip_code;
          const fullAddress = audit.location?.address || (city && state ? `${city}, ${state}${zip ? ' ' + zip : ''}` : null);

          if (baselineKwh > 0) {
            let array_type = 0;
            const tracking = audit.solar_potential?.tracking_type;
            if (tracking === 'single_axis') array_type = 1;
            else if (tracking === 'dual_axis') array_type = 2;

            let systemKW = toNum(audit.solar_potential?.system_size_kw, 0);
            if (!(systemKW > 0)) {
              let perKwSafe = 1300;
              const probePayload = { system_capacity: 1, array_type };
              if (fullAddress) {
                probePayload.address = fullAddress;
              } else if (city && state) {
                probePayload.city = city;
                probePayload.state = state;
                if (zip) probePayload.zip_code = zip;
              }
              if (probePayload.address || (probePayload.city && probePayload.state)) {
                try {
                  const probeRes = await base44.functions.invoke('getPVWattsData', probePayload);
                  const perKw = probeRes?.data?.system_metrics?.annual_production_kwh;
                  if (Number.isFinite(perKw) && perKw > 0) perKwSafe = perKw;
                } catch (_e) {}
              }
              systemKW = Math.max(1, Math.round(baselineKwh / perKwSafe));
            }

            const pvPayload = { system_capacity: systemKW, array_type };
            if (fullAddress) {
              pvPayload.address = fullAddress;
            } else if (city && state) {
              pvPayload.city = city;
              pvPayload.state = state;
              if (zip) pvPayload.zip_code = zip;
            }
            let pv = null;
            let annualProd = Math.round(systemKW * 1300);
            let estimated_cost = Math.round(systemKW * 1000 * 3.0);
            try {
              const pvRes = await base44.functions.invoke('getPVWattsData', pvPayload);
              pv = pvRes?.data;
              const pvAnnual = pv?.system_metrics?.annual_production_kwh;
              if (Number.isFinite(pvAnnual) && pvAnnual > 0) annualProd = pvAnnual;
              const pvCost = pv?.system_metrics?.estimated_cost;
              if (Number.isFinite(pvCost) && pvCost > 0) estimated_cost = pvCost;
            } catch (_) {}

            const offsetKwh = Math.max(0, Math.min(annualProd, baselineKwh));
            const electricityRateLocal = audit.energy_data?.electricity_cost_per_kwh || 0.12;
            const CO2_tons_per_kWh = 0.000417;
            const annualSavings = offsetKwh * electricityRateLocal;
            const co2Saved = offsetKwh * CO2_tons_per_kWh;

            engineered.push({
              category: 'Renewable',
              title: `Solar PV - ${systemKW} kW`,
              description: 'Install rooftop PV to offset site electricity consumption (PVWatts-based or estimated).',
              specificModel: pv?.system_metrics?.tracking_type ? `${pv.system_metrics.tracking_type} tracking` : 'PV system',
              estimated_savings: Math.round(annualSavings),
              co2_reduction_tons: round3(co2Saved),
              implementation_cost: estimated_cost,
              simple_payback_years: annualSavings > 0 ? Math.round((estimated_cost / annualSavings) * 10) / 10 : null,
              npv: calculateNPV(annualSavings, estimated_cost, 25, 0.05),
              irr_percent: calculateIRR(annualSavings, estimated_cost, 25),
              lifespan_years: 25,
              priority: annualSavings > 500 ? 'High' : 'Medium'
            });
          }
        } catch (_e) { }

        // Recalculate engineered ECM financials with audit assumptions, demand, incentives, maintenance
        const recomputedEngineered = engineered.map((rec) => {
          const extras = computeFinancials(rec.estimated_savings || 0, rec.implementation_cost || 0, rec.category, rec.title);
          return {
            ...rec,
            estimated_savings: Math.round(extras.firstYearSavingsUSD),
            implementation_cost: Math.round(extras.netCost),
            simple_payback_years: extras.payback,
            npv: extras.npv,
            irr_percent: Math.round((extras.irr || 0) * 10) / 10,
          };
        });

        engineered = recomputedEngineered;

        // =============== AI-POWERED SUGGESTIONS (merge with engineered) ===============
        function pick(obj, keys) {
          const out = {}; keys.forEach(k => { if (obj?.[k] !== undefined) out[k] = obj[k]; }); return out;
        }
        const complianceItems = audit.code_compliance?.analysis_results?.compliance_items || [];
        const nonCompliant = complianceItems.filter(ci => ci?.status === 'non_compliant');

        const minimalAudit = {
          project_name: audit.project_name,
          building_name: audit.building_name,
          building_type: audit.building_type,
          floor_area: audit.floor_area,
          location: pick(audit.location || {}, ['address','city','state','zip_code','latitude','longitude','climate_zone']),
          energy_rates: { electricity_cost_per_kwh: electricityRate, gas_cost_per_therm: gasRate },
          energy_data: pick(audit.energy_data || {}, ['annual_electricity_kwh','annual_gas_therms','peak_demand_kw']),
          hvac_systems: (audit.hvac_systems || []).map(s => pick(s, ['system_name','system_type','fuel_type','capacity_btu','efficiency_rating','age_years','condition'])),
          lighting_summary: {
            total_watts: (audit.lighting_systems || []).reduce((sum,z)=> sum + (toNum(z.wattage_per_fixture,0)*toNum(z.quantity,0)),0),
            non_led_fixtures: (audit.lighting_systems || []).filter(z => (z.lamp_type||'').toLowerCase() !== 'led').length
          },
          code_compliance_gaps: nonCompliant.map(ci => pick(ci, ['category','requirement','code_value','actual_value','priority'])) ,
          analysis_results: audit.advanced_analysis_results || null
        };

        async function generateAiEcmSuggestions() {
          const prompt = `You are an expert energy auditor. Given the building audit data below, suggest the most impactful Energy Conservation Measures (ECMs). Each ECM must include: category (hvac, lighting, envelope, controls, renewable), title, description, targeted_code_items (IDs or brief names) if it addresses a non-compliant item, savings_kwh, savings_therms, cost_savings_usd (using provided energy rates), co2_reduction_tons, implementation_cost, simple_payback_years, npv, irr_percent, lifespan_years, and priority (critical|high|medium|low).

Use the building type, floor area, climate/location, energy usage, existing systems, and compliance gaps to tailor the list. Prefer measures with strong ROI and those fixing code gaps. Keep numbers reasonable and consistent with provided rates (electricity ${electricityRate}/kWh, gas ${gasRate}/therm). Return 6–10 ECMs.

Existing engineered ECMs (avoid exact duplicates by title): ${JSON.stringify(engineered.map(e=>({title:e.title, category:e.category}))).slice(0, 2000)}

AUDIT DATA (trimmed):\n${JSON.stringify(minimalAudit).slice(0, 7000)}`;

          const schema = {
            type: 'object',
            properties: {
              recommendations: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    category: { type: 'string' },
                    title: { type: 'string' },
                    description: { type: 'string' },
                    targeted_code_items: { type: 'array', items: { type: 'string' } },
                    savings_kwh: { type: 'number' },
                    savings_therms: { type: 'number' },
                    cost_savings_usd: { type: 'number' },
                    co2_reduction_tons: { type: 'number' },
                    implementation_cost: { type: 'number' },
                    simple_payback_years: { type: 'number' },
                    npv: { type: 'number' },
                    irr_percent: { type: 'number' },
                    lifespan_years: { type: 'number' },
                    priority: { type: 'string' }
                  }
                }
              }
            },
            required: ['recommendations']
          };

          const ai = await base44.integrations.Core.InvokeLLM({ prompt, response_json_schema: schema });
          const aiList = Array.isArray(ai?.recommendations) ? ai.recommendations : [];
          return aiList;
        }

        function sanitizeAndMap(rec) {
          const es = Number.isFinite(rec.cost_savings_usd) ? rec.cost_savings_usd : (
            (Number(rec.savings_kwh)||0) * electricityRate + (Number(rec.savings_therms)||0) * gasRate
          );
          const payback = (es > 0 && Number.isFinite(rec.implementation_cost) && rec.implementation_cost > 0)
            ? Math.round((rec.implementation_cost / es) * 10) / 10
            : null;
          const out = {
            category: rec.category || 'Other',
            title: rec.title || 'ECM',
            description: rec.description || '',
            specificModel: rec.specificModel || undefined,
            estimated_savings: Math.round(es || 0),
            co2_reduction_tons: Number.isFinite(rec.co2_reduction_tons) ? round3(rec.co2_reduction_tons) : undefined,
            implementation_cost: Number.isFinite(rec.implementation_cost) ? Math.round(rec.implementation_cost) : undefined,
            simple_payback_years: Number.isFinite(rec.simple_payback_years) ? rec.simple_payback_years : payback,
            npv: Number.isFinite(rec.npv) ? Math.round(rec.npv) : undefined,
            irr_percent: Number.isFinite(rec.irr_percent) ? Math.round(rec.irr_percent*10)/10 : undefined,
            lifespan_years: Number.isFinite(rec.lifespan_years) ? Math.round(rec.lifespan_years) : undefined,
            priority: rec.priority || 'Medium',
            // extras (not required in schema but useful in UI)
            savings_kwh: Number.isFinite(rec.savings_kwh) ? Math.round(rec.savings_kwh) : undefined,
            savings_therms: Number.isFinite(rec.savings_therms) ? Math.round(rec.savings_therms) : undefined,
            code_compliance_related: Array.isArray(rec.targeted_code_items) && rec.targeted_code_items.length > 0 ? true : undefined,
            targeted_code_items: Array.isArray(rec.targeted_code_items) ? rec.targeted_code_items.slice(0,5) : undefined,
            ai_generated: true
          };
          return out;
        }

        const aiListRaw = await generateAiEcmSuggestions().catch(() => []);
        const aiMapped = aiListRaw.map(sanitizeAndMap);
        const aiMappedRecalc = aiMapped.map((rec) => {
          const extras = computeFinancials(rec.estimated_savings || (rec.cost_savings_usd || 0), rec.implementation_cost || 0, rec.category, rec.title);
          return {
            ...rec,
            estimated_savings: Math.round(extras.firstYearSavingsUSD),
            implementation_cost: Math.round(extras.netCost),
            simple_payback_years: extras.payback,
            npv: extras.npv,
            irr_percent: Math.round((extras.irr || 0) * 10) / 10,
          };
        });

        // Merge engineered + AI, dedupe by title (case-insensitive)
        const seen = new Set();
        const merged = [];
        for (const rec of [...engineered, ...aiMappedRecalc]) {
          const key = (rec.title || '').toLowerCase().trim();
          if (key && !seen.has(key)) { seen.add(key); merged.push(rec); }
        }

        return merged.sort((a, b) => (b.estimated_savings || 0) - (a.estimated_savings || 0));
      }

function calculateNPV(annualSavings, initialCost, lifespan, discountRate) {
  let npv = -initialCost;
  for (let year = 1; year <= lifespan; year++) {
    npv += annualSavings / Math.pow(1 + discountRate, year);
  }
  return Math.round(npv);
}

function calculateIRR(annualSavings, initialCost, lifespan) {
  // True IRR (bisection), not simple ROI
  return calculateIRRAdvanced(annualSavings, initialCost, lifespan);
}

      // Extract demand rate ($/kW-month) from utility rate data if present
      function extractDemandRate(utilityRateData) {
        try {
          if (!utilityRateData || typeof utilityRateData !== 'object') return 0;
          // Look for numeric fields with keywords
          const stack = [utilityRateData];
          let best = 0;
          while (stack.length) {
            const obj = stack.pop();
            for (const [k, v] of Object.entries(obj)) {
              if (v && typeof v === 'object') { stack.push(v); continue; }
              const key = (k || '').toLowerCase();
              if (typeof v === 'number' && isFinite(v) && v >= 0) {
                if ((key.includes('demand') && key.includes('kw') && (key.includes('charge') || key.includes('rate'))) || key.includes('per_kw')) {
                  // Heuristic: likely $/kW-month if value is reasonable (1..100)
                  if (v > best) best = v;
                }
              }
            }
          }
          return best || 0;
        } catch { return 0; }
      }

      // Advanced NPV with escalation and maintenance
      function calculateNPVAdvanced(firstYearSavings, initialCost, years, discountRate, escalationRate = 0, annualMaintenance = 0) {
        let npv = -initialCost;
        for (let y = 1; y <= years; y++) {
          const savingsY = (firstYearSavings * Math.pow(1 + escalationRate, y - 1)) - annualMaintenance;
          npv += savingsY / Math.pow(1 + discountRate, y);
        }
        return Math.round(npv);
      }

      // IRR via bisection on escalated cashflows
      function calculateIRRAdvanced(firstYearSavings, initialCost, years, escalationRate = 0, annualMaintenance = 0) {
        if (!(initialCost > 0) || !(firstYearSavings > 0)) return 0;
        const cashflows = [-initialCost];
        for (let y = 1; y <= years; y++) {
          const cf = (firstYearSavings * Math.pow(1 + escalationRate, y - 1)) - annualMaintenance;
          cashflows.push(cf);
        }
        const npvAt = (rate) => cashflows.reduce((acc, cf, i) => acc + cf / Math.pow(1 + rate, i), 0);
        if (npvAt(0) <= 0) return 0; // never pays back within the period
        let lo = 0, hi = 1;
        while (npvAt(hi) > 0 && hi < 1000) hi *= 2;
        for (let i = 0; i < 100 && hi - lo > 1e-7; i++) {
          const mid = (lo + hi) / 2;
          if (npvAt(mid) > 0) lo = mid; else hi = mid;
        }
        return Math.round(((lo + hi) / 2) * 1000) / 10; // percent with 0.1 precision
      }

// Cooling EER of a system from its rating string ("10 EER", "13 SEER", "3.2 COP"); null if not a cooling rating.
function coolingEerFromRating(system: any): number | null {
  if (!system || ['furnace', 'boiler', 'radiant'].includes(system.system_type)) return null;
  const str = String(system.efficiency_rating || '').toUpperCase();
  const v = parseFloat(str.match(/[\d.]+/)?.[0] || '');
  if (!Number.isFinite(v) || v <= 0) return null;
  if (str.includes('AFUE') || str.includes('%') || str.includes('HSPF')) return null;
  if (str.includes('SEER')) return v / 1.12;
  if (str.includes('EER')) return v;
  if (str.includes('COP')) return v * 3.412;
  if (v > 40) return null; // looks like an AFUE percentage
  return v <= 6 ? v * 3.412 : v / 1.12; // bare number: small = COP, else treat as SEER
}

// Baseline cooling EER for the building (first rated cooling system), default 11
function auditCoolingEER(audit: any): number {
  for (const sys of audit?.hvac_systems || []) {
    const eer = coolingEerFromRating(sys);
    if (eer) return Math.min(25, Math.max(6, eer));
  }
  return 11.0;
}

// utils
function toNum(v, dflt) {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : dflt;
}
function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}
function clampMin(x, lo) {
  return Math.max(lo, x);
}
function round1(x) {
  return Math.round((x + Number.EPSILON) * 10) / 10;
}
function round3(x) {
  return Math.round((x + Number.EPSILON) * 1000) / 1000;
}
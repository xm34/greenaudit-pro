import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

// Helper function to generate sample temperature bin data
function generateSampleBins(minTemp, maxTemp) {
    const bins = [];
    const tempRange = maxTemp - minTemp;
    const midPoint = (maxTemp + minTemp) / 2;
    
    for (let temp = Math.floor(minTemp / 5) * 5; temp <= Math.ceil(maxTemp / 5) * 5; temp += 5) {
        const distanceFromMid = Math.abs(temp - midPoint);
        const hours = 2000 * Math.exp(-0.5 * Math.pow(distanceFromMid / (tempRange / 4), 2));
        bins.push({ temp_f: temp, hours: Math.round(hours) });
    }
    
    const totalHours = bins.reduce((sum, bin) => sum + bin.hours, 0);
    if (totalHours === 0) return [];
    const normalizationFactor = 8760 / totalHours;

    return bins.map(bin => ({ temp_f: bin.temp_f, hours: Math.round(bin.hours * normalizationFactor) }));
}

// Expanded fallback database with more New Mexico cities and climate-appropriate temps
function getFallbackClimateData(city, state) {
    const cityLower = (city || '').toLowerCase().trim();
    const stateLower = (state || '').toLowerCase().trim();
    
    // New Mexico cities - with realistic temperature ranges
    if (stateLower === 'nm' || stateLower === 'new mexico') {
        if (cityLower.includes('las cruces')) {
            // Las Cruces: Hot desert climate, elevation ~3900 ft
            return {
                location: 'Las Cruces, NM',
                hdd65: 2400,
                cdd65: 2800,
                design_temp_cooling: 98,
                design_temp_heating: 20,
                bin_data_f: generateSampleBins(20, 98),
                monthly_avg_temps_f: [44, 49, 55, 62, 71, 80, 84, 82, 76, 64, 52, 44]
            };
        } else if (cityLower.includes('santa fe')) {
            // Santa Fe: High desert, elevation ~7200 ft - MUCH COOLER than Las Cruces
            return {
                location: 'Santa Fe, NM',
                hdd65: 5800,
                cdd65: 450,
                design_temp_cooling: 88,
                design_temp_heating: 5,
                bin_data_f: generateSampleBins(5, 88),
                monthly_avg_temps_f: [30, 34, 40, 48, 57, 67, 71, 69, 62, 51, 38, 30]
            };
        } else if (cityLower.includes('albuquerque')) {
            // Albuquerque: High desert, elevation ~5300 ft
            return {
                location: 'Albuquerque, NM',
                hdd65: 4200,
                cdd65: 1450,
                design_temp_cooling: 94,
                design_temp_heating: 14,
                bin_data_f: generateSampleBins(14, 94),
                monthly_avg_temps_f: [37, 41, 48, 56, 65, 75, 79, 77, 70, 58, 45, 37]
            };
        } else if (cityLower.includes('roswell')) {
            // Roswell: Similar to Las Cruces
            return {
                location: 'Roswell, NM',
                hdd65: 2800,
                cdd65: 2400,
                design_temp_cooling: 99,
                design_temp_heating: 15,
                bin_data_f: generateSampleBins(15, 99),
                monthly_avg_temps_f: [42, 47, 54, 62, 70, 79, 83, 81, 74, 63, 51, 42]
            };
        } else if (cityLower.includes('farmington')) {
            // Farmington: Northern NM, cooler
            return {
                location: 'Farmington, NM',
                hdd65: 5200,
                cdd65: 950,
                design_temp_cooling: 95,
                design_temp_heating: 8,
                bin_data_f: generateSampleBins(8, 95),
                monthly_avg_temps_f: [32, 38, 45, 53, 62, 72, 78, 76, 67, 54, 41, 32]
            };
        }
        // Default NM (use Albuquerque as middle ground)
        return {
            location: 'New Mexico (Default)',
            hdd65: 4200,
            cdd65: 1450,
            design_temp_cooling: 94,
            design_temp_heating: 14,
            bin_data_f: generateSampleBins(14, 94),
            monthly_avg_temps_f: [37, 41, 48, 56, 65, 75, 79, 77, 70, 58, 45, 37]
        };
    }
    
    // Other states with location-specific data
    const locationDb = {
        'phoenix, az': { hdd65: 1000, cdd65: 4300, design_temp_cooling: 108, design_temp_heating: 35, monthly_avg_temps_f: [58, 62, 68, 75, 84, 93, 99, 97, 91, 79, 66, 57] },
        'tucson, az': { hdd65: 1400, cdd65: 3400, design_temp_cooling: 105, design_temp_heating: 32, monthly_avg_temps_f: [54, 57, 62, 69, 77, 87, 91, 89, 84, 73, 61, 53] },
        'denver, co': { hdd65: 6000, cdd65: 700, design_temp_cooling: 93, design_temp_heating: -2, monthly_avg_temps_f: [31, 34, 42, 49, 59, 69, 76, 74, 65, 52, 39, 31] },
        'el paso, tx': { hdd65: 2300, cdd65: 2900, design_temp_cooling: 100, design_temp_heating: 20, monthly_avg_temps_f: [46, 51, 58, 66, 74, 83, 85, 83, 77, 66, 54, 45] },
        'new york, ny': { hdd65: 4800, cdd65: 1100, design_temp_cooling: 89, design_temp_heating: 14, monthly_avg_temps_f: [33, 36, 43, 54, 64, 73, 78, 77, 69, 58, 47, 38] },
        'los angeles, ca': { hdd65: 1400, cdd65: 1200, design_temp_cooling: 85, design_temp_heating: 45, monthly_avg_temps_f: [58, 59, 61, 63, 66, 69, 73, 74, 73, 69, 63, 58] },
        'chicago, il': { hdd65: 6300, cdd65: 850, design_temp_cooling: 91, design_temp_heating: -5, monthly_avg_temps_f: [27, 31, 42, 53, 63, 73, 77, 76, 68, 56, 43, 32] },
        'houston, tx': { hdd65: 1200, cdd65: 3300, design_temp_cooling: 95, design_temp_heating: 30, monthly_avg_temps_f: [54, 58, 64, 71, 77, 83, 85, 85, 81, 73, 63, 56] },
        'miami, fl': { hdd65: 150, cdd65: 4400, design_temp_cooling: 91, design_temp_heating: 47, monthly_avg_temps_f: [69, 71, 73, 76, 79, 82, 83, 84, 83, 80, 75, 71] },
        'seattle, wa': { hdd65: 4800, cdd65: 150, design_temp_cooling: 84, design_temp_heating: 28, monthly_avg_temps_f: [43, 45, 48, 52, 58, 63, 67, 68, 63, 55, 47, 42] },
        'minneapolis, mn': { hdd65: 7800, cdd65: 800, design_temp_cooling: 90, design_temp_heating: -14, monthly_avg_temps_f: [16, 22, 34, 48, 60, 70, 75, 73, 63, 50, 34, 21] },
        'atlanta, ga': { hdd65: 2800, cdd65: 1800, design_temp_cooling: 92, design_temp_heating: 22, monthly_avg_temps_f: [45, 49, 56, 64, 72, 79, 82, 81, 76, 65, 55, 47] },
    };
    
    const key = `${cityLower}, ${stateLower}`;
    let data = locationDb[key];
    
    if (!data) {
        // Generic default based on mid-US climate
        data = { hdd65: 5000, cdd65: 1000, design_temp_cooling: 90, design_temp_heating: 15, monthly_avg_temps_f: [32, 36, 45, 56, 66, 75, 80, 78, 70, 58, 45, 35] };
    }
    
    if (!data.bin_data_f) {
        data.bin_data_f = generateSampleBins(data.design_temp_heating, data.design_temp_cooling);
    }
    
    return {
        location: key,
        ...data
    };
}

// Real-weather helpers (geocoding + hourly temps via Open-Meteo ERA5)
async function geocodeLocation(query, contactEmail) {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
        headers: {
            'User-Agent': `EnergyAuditPro/1.0 (${contactEmail || 'contact@example.com'})`
        }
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
    // Use ERA5 reanalysis from Open-Meteo (no API key required), full calendar year as typical basis
    const url = `https://archive-api.open-meteo.com/v1/era5?latitude=${lat}&longitude=${lon}&start_date=2020-01-01&end_date=2020-12-31&hourly=temperature_2m&temperature_unit=fahrenheit&timezone=UTC`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const time = data?.hourly?.time;
    const tempsF = data?.hourly?.temperature_2m;
    if (!Array.isArray(time) || !Array.isArray(tempsF) || time.length !== tempsF.length || time.length === 0) return null;
    return { time, tempsF };
}

// Extended hourly weather fetch with more parameters suitable for simulation
async function fetchHourlyWeather(lat, lon) {
  const url = `https://archive-api.open-meteo.com/v1/era5?latitude=${lat}&longitude=${lon}&start_date=2020-01-01&end_date=2020-12-31&hourly=temperature_2m,dewpoint_2m,relative_humidity_2m,wind_speed_10m,direct_normal_irradiance,direct_radiation,diffuse_radiation&temperature_unit=fahrenheit&windspeed_unit=ms&timezone=UTC`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const time = data?.hourly?.time;
  const tempsF = data?.hourly?.temperature_2m;
  const dewF = data?.hourly?.dewpoint_2m || data?.hourly?.dew_point_2m;
  const rh = data?.hourly?.relative_humidity_2m;
  const wind = data?.hourly?.wind_speed_10m;
  const dni = data?.hourly?.direct_normal_irradiance || data?.hourly?.direct_normal_irradiance_instant || data?.hourly?.direct_radiation;
  const dhi = data?.hourly?.diffuse_radiation;
  if (!Array.isArray(time) || !Array.isArray(tempsF) || time.length !== tempsF.length) return null;
  return { time, tempsF, dewF, rh, wind, dni, dhi };
}

function percentile(arr, p) {
    if (!arr?.length) return null;
    const sorted = [...arr].sort((a,b)=>a-b);
    const idx = (sorted.length - 1) * p;
    const lo = Math.floor(idx), hi = Math.ceil(idx);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function buildClimateFromHourly(time, tempsF) {
    // Monthly averages
    const monthlySums = Array(12).fill(0);
    const monthlyCounts = Array(12).fill(0);
    for (let i=0;i<time.length;i++) {
        const month = new Date(time[i]).getUTCMonth(); // 0..11
        const t = tempsF[i];
        if (Number.isFinite(t)) {
            monthlySums[month] += t;
            monthlyCounts[month] += 1;
        }
    }
    const monthly_avg_temps_f = monthlySums.map((s, i) => monthlyCounts[i] ? Math.round((s/monthlyCounts[i]) * 10)/10 : null);

    // Bins (5°F)
    const finiteTemps = tempsF.filter((t)=>Number.isFinite(t));
    if (finiteTemps.length === 0) return null;
    const minT = Math.min(...finiteTemps);
    const maxT = Math.max(...finiteTemps);
    const start = Math.floor(minT/5)*5;
    const end = Math.ceil(maxT/5)*5;
    const binMap = new Map();
    for (let t of finiteTemps) {
        const key = Math.round(t/5)*5; // nearest 5°F bin center
        binMap.set(key, (binMap.get(key) || 0) + 1);
    }
    // Ensure full range coverage
    for (let k=start; k<=end; k+=5) { if (!binMap.has(k)) binMap.set(k, 0); }
    const bin_data_f = Array.from(binMap.entries()).sort((a,b)=>a[0]-b[0]).map(([temp_f, hours])=>({ temp_f, hours }));

    // Design temps: heating = 1st percentile, cooling = 99th percentile
    const p01 = percentile(finiteTemps, 0.01);
    const p99 = percentile(finiteTemps, 0.99);

    // HDD/CDD (base 65°F) using daily mean
    const dailyMap = new Map(); // date -> {sum, n}
    for (let i=0;i<time.length;i++) {
        const d = new Date(time[i]);
        const dayKey = `${d.getUTCFullYear()}-${d.getUTCMonth()+1}-${d.getUTCDate()}`;
        const t = tempsF[i];
        if (!Number.isFinite(t)) continue;
        const cur = dailyMap.get(dayKey) || { sum: 0, n: 0 };
        cur.sum += t; cur.n += 1; dailyMap.set(dayKey, cur);
    }
    let hdd65 = 0, cdd65 = 0;
    for (const { sum, n } of dailyMap.values()) {
        const mean = sum / n;
        if (mean < 65) hdd65 += (65 - mean);
        if (mean > 65) cdd65 += (mean - 65);
    }
    hdd65 = Math.round(hdd65);
    cdd65 = Math.round(cdd65);

    return {
        hdd65,
        cdd65,
        design_temp_cooling: Math.round(p99),
        design_temp_heating: Math.round(p01),
        bin_data_f,
        monthly_avg_temps_f,
    };
}

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

        const body = await req.json();
        const { city, state, zip_code, address, latitude, longitude } = body || {};
        if (!city && !address) {
            return Response.json({ error: 'city/state or address is required' }, { status: 400 });
        }

        // Prefer full address if provided
        const query = address ? address : `${city || ''}${city && state ? ', ' : ''}${state || ''}${zip_code ? ' ' + zip_code : ''}`.trim();

        // Try real data path: manual lat/lon override -> geocode -> hourly temps -> build climate
        const contactEmail = Deno.env.get('NREL_EMAIL') || user?.email;
        let climateData = null;
        try {
            if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
                const hourly = await fetchHourlyTemps(latitude, longitude);
                const hw = await fetchHourlyWeather(latitude, longitude);
                if (hourly) {
                    const real = buildClimateFromHourly(hourly.time, hourly.tempsF);
                    if (real) {
                        let hourly_epw_like = [];
                        if (hw && Array.isArray(hw.time)) {
                            hourly_epw_like = hw.time.map((t, i) => {
                                const d = new Date(t);
                                return {
                                    month: d.getUTCMonth() + 1,
                                    day: d.getUTCDate(),
                                    hour: d.getUTCHours() + 1,
                                    dryBulbC: ((hw.tempsF?.[i] ?? 0) - 32) * 5/9,
                                    dewPointC: hw.dewF?.[i] != null ? ((hw.dewF[i] - 32) * 5/9) : null,
                                    relHum: hw.rh?.[i] ?? null,
                                    windSpeed: hw.wind?.[i] ?? null,
                                    dni: hw.dni?.[i] ?? null,
                                    dhi: hw.dhi?.[i] ?? null
                                };
                            });
                        }
                        const locLabel = city && state ? `${city}, ${state}` : `${latitude}, ${longitude}`;
                        return Response.json({ success: true, data: { location: locLabel, ...real, hourly_epw_like }, source: 'open-meteo_era5' });
                    }
                }
            }

            const geo = await geocodeLocation(query, contactEmail);
            if (geo) {
                const hourly = await fetchHourlyTemps(geo.lat, geo.lon);
                const hw = await fetchHourlyWeather(geo.lat, geo.lon);
                if (hourly) {
                    const real = buildClimateFromHourly(hourly.time, hourly.tempsF);
                    if (real) {
                        let hourly_epw_like = [];
                        if (hw && Array.isArray(hw.time)) {
                            hourly_epw_like = hw.time.map((t, i) => {
                                const d = new Date(t);
                                return {
                                    month: d.getUTCMonth() + 1,
                                    day: d.getUTCDate(),
                                    hour: d.getUTCHours() + 1,
                                    dryBulbC: ((hw.tempsF?.[i] ?? 0) - 32) * 5/9,
                                    dewPointC: hw.dewF?.[i] != null ? ((hw.dewF[i] - 32) * 5/9) : null,
                                    relHum: hw.rh?.[i] ?? null,
                                    windSpeed: hw.wind?.[i] ?? null,
                                    dni: hw.dni?.[i] ?? null,
                                    dhi: hw.dhi?.[i] ?? null
                                };
                            });
                        }
                        return Response.json({ success: true, data: { location: geo.display_name, ...real, hourly_epw_like }, source: 'open-meteo_era5' });
                    }
                }
            }
        } catch (_e) {
            // fall through to fallback
        }

        // Fallback to curated database by state/city
        const fb = getFallbackClimateData(city || '', state || '');
        return Response.json({ success: true, data: fb, source: 'fallback_database' });

    } catch (error) {
        console.error('Error in getClimateData:', error);
        return Response.json({ 
            error: 'Failed to get climate data',
            details: error.message 
        }, { status: 500 });
    }
});
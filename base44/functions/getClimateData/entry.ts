import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { hourlyWeather } from '../../../src/lib/weather.js';
import { summarizeHours } from '../../../src/lib/climate.js';

const toC = (f) => (f == null ? null : ((f - 32) * 5) / 9);

// Climate summary and hourly weather for an audit's location. Recorded weather when online,
// otherwise the typical climate of the city, climate zone or state (see `source` and `label`).
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const location = (await req.json()) || {};
    const weather = await hourlyWeather(location);
    const cityState = [location.city, location.state].filter(Boolean).join(', ');
    return Response.json({
      success: true,
      source: weather.source,
      label: weather.label,
      data: {
        location: cityState || weather.location || 'Location not set',
        ...summarizeHours(weather.hours),
        hourly_epw_like: weather.hours.map((h) => ({
          month: h.month,
          day: h.day,
          hour: h.hour + 1,
          dryBulbC: toC(h.tempF),
          dewPointC: toC(h.dewF),
          relHum: h.rh ?? null,
          windSpeed: h.wind ?? null,
          dni: h.dni ?? null,
          dhi: h.dhi ?? null,
        })),
      },
    });
  } catch (error) {
    console.error('Error in getClimateData:', error);
    return Response.json({ error: 'Failed to get climate data', details: error.message }, { status: 500 });
  }
});

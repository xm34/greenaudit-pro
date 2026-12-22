import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { degreeDays } from '../../../src/lib/weather.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Heating and cooling degree days for a list of { start, end } date ranges.
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { location, periods } = (await req.json()) || {};
    if (!Array.isArray(periods) || periods.some((p) => !DATE.test(p?.start) || !DATE.test(p?.end) || p.end < p.start)) {
      return Response.json({ error: 'periods must be a list of { start, end } dates (YYYY-MM-DD)' }, { status: 400 });
    }
    return Response.json(await degreeDays(location, periods));
  } catch (error) {
    console.error('Error in getDegreeDays:', error);
    return Response.json({ error: 'Failed to get degree days', details: error.message }, { status: 500 });
  }
});

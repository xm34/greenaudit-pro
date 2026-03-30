import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();

        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const {
            lat,
            lon,
            address,
            city,
            state,
            zip_code,
            system_capacity,
            array_type = 0, // 0 = Fixed, 1 = 1-axis, 2 = 2-axis
            module_type = 0, // 0 = Standard, 1 = Premium, 2 = Thin film
            losses = 14, // System losses percentage
            dc_ac_ratio = 1.2,
            inv_eff = 96,
            tilt = 20,
            azimuth = 180
        } = body;

        // Validate required parameters
        const hasLatLon = (typeof lat === 'number' && typeof lon === 'number') || (lat && lon);
        const hasAddress = !!address || (!!city && !!state);
        if (!system_capacity || (!hasLatLon && !hasAddress)) {
            return Response.json({
                error: 'Missing required parameters: system_capacity and either (lat & lon) or (address or city & state)'
            }, { status: 400 });
        }

        // Use the user's API key if available, otherwise fall back to the demo key
        const apiKey = Deno.env.get("NREL_API_KEY") || 'DEMO_KEY';

        // Build PVWatts API URL
        const pvwattsUrl = new URL('https://developer.nrel.gov/api/pvwatts/v6.json');
        pvwattsUrl.searchParams.set('api_key', apiKey);
        if (hasLatLon) {
            pvwattsUrl.searchParams.set('lat', lat.toString());
            pvwattsUrl.searchParams.set('lon', lon.toString());
        } else {
            const addr = address || `${city}, ${state}${zip_code ? ' ' + zip_code : ''}`;
            pvwattsUrl.searchParams.set('address', addr);
        }
        pvwattsUrl.searchParams.set('system_capacity', system_capacity.toString());
        pvwattsUrl.searchParams.set('array_type', array_type.toString());
        pvwattsUrl.searchParams.set('module_type', module_type.toString());
        pvwattsUrl.searchParams.set('losses', losses.toString());
        pvwattsUrl.searchParams.set('dc_ac_ratio', dc_ac_ratio.toString());
        pvwattsUrl.searchParams.set('inv_eff', inv_eff.toString());
        pvwattsUrl.searchParams.set('tilt', tilt.toString());
        pvwattsUrl.searchParams.set('azimuth', azimuth.toString());
        pvwattsUrl.searchParams.set('dataset', 'nsrdb'); // Use NSRDB weather data
        pvwattsUrl.searchParams.set('timeframe', 'monthly');

        // Make API call to NREL PVWatts
        const response = await fetch(pvwattsUrl.toString());
        
        if (!response.ok) {
            const errorText = await response.text();
            let errorJson = {};
            try {
                errorJson = JSON.parse(errorText);
            } catch(e) { /* ignore parse error */ }

            console.error('PVWatts API Error:', errorText);

            // Check for rate limit error specifically
            if (response.status === 429 || (errorJson.error && errorJson.error.code === 'OVER_RATE_LIMIT')) {
                 return Response.json({ 
                    error: 'NREL API rate limit exceeded. Please add a personal NREL_API_KEY in your app settings for accurate solar calculations.',
                    details: errorText
                }, { status: 429 }); // Use 429 for Too Many Requests
            }

            return Response.json({ 
                error: 'Failed to fetch solar data from NREL PVWatts API. Please check the location coordinates.',
                details: errorText
            }, { status: response.status });
        }

        const pvwattsData = await response.json();

        if (pvwattsData.errors && pvwattsData.errors.length > 0) {
            return Response.json({ 
                error: 'PVWatts API returned errors',
                details: pvwattsData.errors
            }, { status: 400 });
        }

        const outputs = pvwattsData.outputs;
        const inputs = pvwattsData.inputs;
        const electricityRate = 0.12;
        const systemCostPerWatt = 3.0;
        const annualProduction = outputs.ac_annual || 0;
        const systemCost = system_capacity * 1000 * systemCostPerWatt;
        const annualSavings = annualProduction * electricityRate;
        const paybackPeriod = annualSavings > 0 ? systemCost / annualSavings : 0;
        const lifetimeSavings = (annualSavings * 25) - systemCost;
        const panelEfficiency = 0.20;
        const panelAreaSqFt = (system_capacity * 1000) / (1000 * panelEfficiency) * 10.764;

        const result = {
            pvwatts_data: {
                annual_ac_kwh: outputs.ac_annual,
                monthly_ac_kwh: outputs.ac_monthly,
                capacity_factor: outputs.capacity_factor,
                annual_poa_irradiance: outputs.poa_annual,
                solrad_annual: outputs.solrad_annual,
                dc_monthly: outputs.dc_monthly,
                ac_monthly: outputs.ac_monthly,
            },
            system_metrics: {
                system_size_kw: system_capacity,
                panel_area_sqft: Math.round(panelAreaSqFt),
                annual_production_kwh: Math.round(annualProduction),
                capacity_factor_percent: Math.round(outputs.capacity_factor * 10) / 10,
                estimated_cost: Math.round(systemCost),
                annual_savings: Math.round(annualSavings),
                payback_period_years: Math.round(paybackPeriod * 10) / 10,
                lifetime_savings: Math.round(lifetimeSavings),
                tracking_type: array_type === 0 ? 'fixed' : array_type === 1 ? 'single_axis' : 'dual_axis'
            },
            inputs_used: {
                latitude: parseFloat(inputs.lat),
                longitude: parseFloat(inputs.lon),
                array_type: parseInt(inputs.array_type),
                module_type: parseInt(inputs.module_type),
                losses: parseFloat(inputs.losses),
                tilt: parseFloat(inputs.tilt),
                azimuth: parseFloat(inputs.azimuth)
            }
        };

        return Response.json(result);

    } catch (error) {
        console.error('Error in getPVWattsData function:', error);
        return Response.json({ 
            error: 'Internal server error',
            details: error.message 
        }, { status: 500 });
    }
});
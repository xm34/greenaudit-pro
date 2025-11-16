import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { building_type, floor_area, annual_kwh, annual_therms, climate_zone } = await req.json();

        const prompt = `You are an energy benchmarking expert with access to CBECS, ENERGY STAR Portfolio Manager, and DOE building performance databases.

Calculate comprehensive energy benchmarks for this building:
- Building Type: ${building_type}
- Floor Area: ${floor_area} sq ft
- Annual Electricity: ${annual_kwh} kWh
- Annual Gas: ${annual_therms} therms
- Climate Zone: ${climate_zone}

**Provide accurate benchmarking data as JSON:**
{
  "energy_star_score": <1-100, estimated based on EUI>,
  "site_eui": <calculated from actual usage>,
  "source_eui": <site EUI with source conversion factor>,
  "peer_median_eui": <median for this building type>,
  "peer_75th_percentile_eui": <top 25% performers>,
  "building_archetype": "<DOE archetype>",
  "ghg_emissions_intensity": <kg CO2e/sqft/year>,
  "water_use_intensity": <if water data provided>
}

Use real CBECS and ENERGY STAR data. Calculate EUI using:
- Site EUI = ((annual_kwh × 3.412) + (annual_therms × 100)) / floor_area
- Estimate ENERGY STAR score based on how the building compares to national median`;

        const benchmarks = await base44.asServiceRole.integrations.Core.InvokeLLM({
            prompt: prompt,
            add_context_from_internet: true,
            response_json_schema: {
                type: "object",
                properties: {
                    energy_star_score: { type: "number" },
                    site_eui: { type: "number" },
                    source_eui: { type: "number" },
                    peer_median_eui: { type: "number" },
                    peer_75th_percentile_eui: { type: "number" },
                    building_archetype: { type: "string" },
                    ghg_emissions_intensity: { type: "number" },
                    water_use_intensity: { type: "number" }
                }
            }
        });

        return Response.json({ 
            benchmarks: benchmarks
        });

    } catch (error) {
        console.error('Error calculating benchmarks:', error);
        return Response.json({ 
            error: `Server error: ${error.message}` 
        }, { status: 500 });
    }
});
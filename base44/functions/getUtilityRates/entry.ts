import { createClientFromRequest } from 'npm:@base44/sdk@0.7.0';

const API_KEY = Deno.env.get("NREL_API_KEY");
const BASE_URL = 'https://developer.nrel.gov/api/utility_rates/v3.json';

// Fallback regional utility rates (US averages and by state)
const REGIONAL_RATES = {
  // National averages
  'US': {
    electricity_rate: 0.1268, // $/kWh - 2024 US average
    gas_rate: 1.094, // $/therm - 2024 US average
  },
  // State-specific rates
  'AL': { electricity_rate: 0.1124, gas_rate: 1.085 },
  'AZ': { electricity_rate: 0.1289, gas_rate: 1.098 },
  'CA': { electricity_rate: 0.2280, gas_rate: 1.654 },
  'CO': { electricity_rate: 0.1298, gas_rate: 0.923 },
  'FL': { electricity_rate: 0.1189, gas_rate: 1.345 },
  'GA': { electricity_rate: 0.1158, gas_rate: 1.098 },
  'IL': { electricity_rate: 0.1287, gas_rate: 0.878 },
  'NM': { electricity_rate: 0.1170, gas_rate: 0.778 }, // New Mexico specific
  'NY': { electricity_rate: 0.1923, gas_rate: 1.234 },
  'TX': { electricity_rate: 0.1198, gas_rate: 0.856 },
  // Add more states as needed...
};

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const requestBody = await req.json();
        const { address } = requestBody;
        
        if (!address) {
            return Response.json({ error: "Address is required." }, { status: 400 });
        }

        // Extract state from address for fallback rates
        const stateMatch = address.match(/\b([A-Z]{2})\b/);
        const state = stateMatch ? stateMatch[1] : null;
        
        // Get fallback rates
        const fallbackRates = REGIONAL_RATES[state] || REGIONAL_RATES['US'];

        // Try NREL API if we have a key, otherwise use fallback immediately
        if (!API_KEY) {
            return Response.json({ 
                rates: {
                    electricity_cost_per_kwh: fallbackRates.electricity_rate,
                    gas_cost_per_therm: fallbackRates.gas_rate
                },
                message: `Using regional average rates for ${state || 'US'}. NREL API key not configured.`,
                source: 'regional_average'
            });
        }

        try {
            const params = new URLSearchParams();
            params.append('api_key', API_KEY);
            params.append('address', address);
            
            const url = `${BASE_URL}?${params.toString()}`;
            
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json',
                    'User-Agent': 'EnergyAuditPro/1.0'
                },
                // Add timeout to prevent hanging
                signal: AbortSignal.timeout(10000) // 10 second timeout
            });

            if (!response.ok) {
                throw new Error(`NREL API returned ${response.status}`);
            }

            const data = await response.json();

            if (data.errors && data.errors.length > 0) {
                throw new Error(`NREL API Error: ${data.errors.join(', ')}`);
            }
            
            // Try to extract rates from NREL response
            if (data.outputs) {
                const rates = data.outputs.commercial !== "no data" ? data.outputs.commercial : data.outputs.residential;
                
                if (rates && rates !== "no data") {
                    // Extract electricity and gas rates from complex NREL structure
                    let electricityRate = fallbackRates.electricity_rate;
                    let gasRate = fallbackRates.gas_rate;
                    
                    if (rates.energyratestructure && Array.isArray(rates.energyratestructure)) {
                        const electricityRateEntry = rates.energyratestructure[0]?.find(r => 
                            r.rate !== undefined && r.rate !== null && !isNaN(parseFloat(r.rate))
                        );
                        if (electricityRateEntry) {
                            electricityRate = parseFloat(electricityRateEntry.rate);
                        }
                    }
                    
                    if (rates.gasratestructure && Array.isArray(rates.gasratestructure)) {
                        const gasRateEntry = rates.gasratestructure[0]?.find(r => 
                            r.rate !== undefined && r.rate !== null && !isNaN(parseFloat(r.rate))
                        );
                        if (gasRateEntry) {
                            gasRate = parseFloat(gasRateEntry.rate);
                        }
                    }
                    
                    return Response.json({ 
                        rates: {
                            electricity_cost_per_kwh: electricityRate,
                            gas_cost_per_therm: gasRate,
                            utility_rate_data: rates // Store full data for advanced calculations
                        },
                        message: "Utility rates retrieved from NREL database.",
                        source: 'nrel_api'
                    });
                }
            }
            
            // If NREL didn't have data, fall back to regional rates
            throw new Error('No utility data found in NREL response');
            
        } catch (apiError) {
            console.log('NREL API failed, using fallback rates:', apiError.message);
            
            // Return fallback rates with helpful message
            return Response.json({ 
                rates: {
                    electricity_cost_per_kwh: fallbackRates.electricity_rate,
                    gas_cost_per_therm: fallbackRates.gas_rate
                },
                message: `Using regional average rates for ${state || 'US'}. NREL API unavailable.`,
                source: 'regional_average'
            });
        }

    } catch (error) {
        console.error('Error in getUtilityRates function:', error);
        
        // Even if everything fails, try to return some reasonable rates
        return Response.json({ 
            rates: {
                electricity_cost_per_kwh: 0.1268, // US average
                gas_cost_per_therm: 1.094 // US average
            },
            message: "Using national average utility rates.",
            source: 'national_average'
        });
    }
});
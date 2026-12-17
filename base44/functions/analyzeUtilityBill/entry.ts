import { createClientFromRequest } from 'npm:@base44/sdk@0.7.1';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();

        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { file_url, utility_type = 'auto' } = body;

        if (!file_url) {
            return Response.json({ 
                error: 'file_url is required' 
            }, { status: 400 });
        }

        // Enhanced OCR and data extraction using LLM
        const extractedData = await extractUtilityDataWithAI(base44, file_url, utility_type);

        // Validate and clean the extracted data
        const validatedData = validateUtilityData(extractedData);

        // Calculate additional insights
        const insights = calculateUtilityInsights(validatedData);

        return Response.json({
            success: true,
            extracted_data: validatedData,
            insights: insights,
            confidence_score: extractedData.confidence_score || 0.85,
            data_quality: assessDataQuality(validatedData),
            recommendations: generateBillRecommendations(validatedData, insights)
        });

    } catch (error) {
        console.error('Error analyzing utility bill:', error);
        return Response.json({ 
            error: 'Failed to analyze utility bill',
            details: error.message 
        }, { status: 500 });
    }
});

async function extractUtilityDataWithAI(base44, fileUrl, utilityType) {
    // Use InvokeLLM with the uploaded file for sophisticated extraction
    const extractionPrompt = `
    You are an expert utility bill analyzer. Extract ALL available data from this utility bill image/PDF with maximum accuracy.

    Extract the following information if present:
    
    BILLING INFORMATION:
    - Utility company name
    - Account holder name
    - Service address
    - Account number
    - Billing period (start date, end date)
    - Bill date
    - Due date
    - Previous balance
    - Current charges
    - Total amount due

    ELECTRICITY DATA (if applicable):
    - Current month kWh usage
    - Previous month kWh usage  
    - 12-month usage history if shown
    - Peak demand (kW) - current and previous
    - Rate schedule/tariff name
    - Energy charges ($/kWh)
    - Demand charges ($/kW)
    - Time-of-use rates if applicable
    - Power factor if shown
    - Connection charge/service charge

    NATURAL GAS DATA (if applicable):
    - Current month therms/CCF/MCF usage
    - Previous month usage
    - 12-month usage history if shown
    - Rate per therm/CCF/MCF
    - Base/connection charges
    - Delivery charges

    USAGE PATTERNS:
    - Daily average usage
    - Comparison to same month previous year
    - Weather normalization data if shown
    - Degree days if mentioned

    RATE STRUCTURE:
    - Tiered rates (if multiple rate blocks)
    - Seasonal rates
    - Time-of-use periods and rates
    - Demand rate structure

    ADDITIONAL FEES:
    - Regulatory charges
    - Environmental fees  
    - Taxes
    - Late fees
    - Connection fees

    Return the data in the exact JSON format specified below. If data is not available, use null for that field.
    Be extremely precise with numbers - extract exactly what's shown.
    For dates, use YYYY-MM-DD format.
    For usage history, provide as much historical data as shown on the bill.

    IMPORTANT: This is a real utility bill analysis for energy auditing purposes. Accuracy is critical.
    `;

    const responseSchema = {
        type: "object",
        properties: {
            confidence_score: { type: "number" },
            utility_company: { type: "string" },
            account_holder: { type: "string" },
            service_address: { type: "string" },
            account_number: { type: "string" },
            billing_period: {
                type: "object",
                properties: {
                    start_date: { type: "string" },
                    end_date: { type: "string" },
                    days_in_period: { type: "number" }
                }
            },
            bill_date: { type: "string" },
            due_date: { type: "string" },
            total_amount_due: { type: "number" },
            electricity: {
                type: "object",
                properties: {
                    current_usage_kwh: { type: "number" },
                    previous_usage_kwh: { type: "number" },
                    current_demand_kw: { type: "number" },
                    previous_demand_kw: { type: "number" },
                    energy_rate_per_kwh: { type: "number" },
                    demand_rate_per_kw: { type: "number" },
                    energy_charges: { type: "number" },
                    demand_charges: { type: "number" },
                    total_electricity_charges: { type: "number" },
                    rate_schedule: { type: "string" },
                    monthly_history: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                month: { type: "string" },
                                usage_kwh: { type: "number" },
                                demand_kw: { type: "number" },
                                cost: { type: "number" }
                            }
                        }
                    }
                }
            },
            natural_gas: {
                type: "object", 
                properties: {
                    current_usage_therms: { type: "number" },
                    previous_usage_therms: { type: "number" },
                    rate_per_therm: { type: "number" },
                    supply_charges: { type: "number" },
                    delivery_charges: { type: "number" },
                    total_gas_charges: { type: "number" },
                    monthly_history: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                month: { type: "string" },
                                usage_therms: { type: "number" },
                                cost: { type: "number" }
                            }
                        }
                    }
                }
            },
            rate_structure: {
                type: "object",
                properties: {
                    is_time_of_use: { type: "boolean" },
                    is_tiered: { type: "boolean" },
                    peak_hours: { type: "string" },
                    off_peak_rate: { type: "number" },
                    peak_rate: { type: "number" }
                }
            },
            usage_insights: {
                type: "object",
                properties: {
                    daily_average_kwh: { type: "number" },
                    year_over_year_change_percent: { type: "number" },
                    weather_adjusted_usage: { type: "number" }
                }
            }
        }
    };

    try {
        // '@/integrations/Core' only exists in the frontend; backend code
        // must go through the SDK client it was given.
        const result = await base44.integrations.Core.InvokeLLM({
            prompt: extractionPrompt,
            file_urls: [fileUrl],
            response_json_schema: responseSchema
        });

        return result;
    } catch (error) {
        console.error('LLM extraction failed:', error);
        throw new Error('Failed to extract data from utility bill');
    }
}

function validateUtilityData(rawData) {
    // Clean and validate the extracted data
    const validated = { ...rawData };

    // Ensure numeric values are properly parsed
    if (validated.electricity) {
        const elec = validated.electricity;
        elec.current_usage_kwh = parseFloat(elec.current_usage_kwh) || null;
        elec.previous_usage_kwh = parseFloat(elec.previous_usage_kwh) || null;
        elec.current_demand_kw = parseFloat(elec.current_demand_kw) || null;
        elec.energy_rate_per_kwh = parseFloat(elec.energy_rate_per_kwh) || null;
        elec.demand_rate_per_kw = parseFloat(elec.demand_rate_per_kw) || null;
    }

    if (validated.natural_gas) {
        const gas = validated.natural_gas;
        gas.current_usage_therms = parseFloat(gas.current_usage_therms) || null;
        gas.previous_usage_therms = parseFloat(gas.previous_usage_therms) || null;
        gas.rate_per_therm = parseFloat(gas.rate_per_therm) || null;
    }

    return validated;
}

function calculateUtilityInsights(data) {
    const insights = {
        load_factor: null,
        cost_per_kwh_effective: null,
        demand_charges_percentage: null,
        usage_trend: null,
        peak_shaving_potential: null,
        rate_optimization_opportunity: null
    };

    if (data.electricity) {
        const elec = data.electricity;
        
        // Calculate load factor (average load / peak load)
        if (elec.current_usage_kwh && elec.current_demand_kw && data.billing_period?.days_in_period) {
            const avgKw = elec.current_usage_kwh / (data.billing_period.days_in_period * 24);
            insights.load_factor = (avgKw / elec.current_demand_kw * 100).toFixed(1);
        }

        // Calculate effective cost per kWh
        if (elec.total_electricity_charges && elec.current_usage_kwh) {
            insights.cost_per_kwh_effective = (elec.total_electricity_charges / elec.current_usage_kwh).toFixed(4);
        }

        // Calculate demand charges as percentage of total
        if (elec.demand_charges && elec.total_electricity_charges) {
            insights.demand_charges_percentage = (elec.demand_charges / elec.total_electricity_charges * 100).toFixed(1);
        }

        // Usage trend analysis
        if (elec.current_usage_kwh && elec.previous_usage_kwh) {
            const change = ((elec.current_usage_kwh - elec.previous_usage_kwh) / elec.previous_usage_kwh * 100);
            insights.usage_trend = change.toFixed(1);
        }

        // Peak shaving potential (high demand charges indicate opportunity)
        if (insights.demand_charges_percentage && parseFloat(insights.demand_charges_percentage) > 30) {
            insights.peak_shaving_potential = 'HIGH';
        } else if (parseFloat(insights.demand_charges_percentage) > 15) {
            insights.peak_shaving_potential = 'MEDIUM';
        } else {
            insights.peak_shaving_potential = 'LOW';
        }
    }

    return insights;
}

function assessDataQuality(data) {
    let score = 0;
    let maxScore = 0;

    // Check completeness of key fields
    const keyFields = [
        'utility_company', 'billing_period', 'total_amount_due'
    ];

    keyFields.forEach(field => {
        maxScore += 10;
        if (data[field]) score += 10;
    });

    if (data.electricity) {
        maxScore += 30;
        if (data.electricity.current_usage_kwh) score += 15;
        if (data.electricity.energy_rate_per_kwh) score += 15;
    }

    if (data.natural_gas) {
        maxScore += 20;
        if (data.natural_gas.current_usage_therms) score += 10;
        if (data.natural_gas.rate_per_therm) score += 10;
    }

    const qualityScore = (score / maxScore * 100).toFixed(1);
    
    let quality = 'POOR';
    if (qualityScore >= 80) quality = 'EXCELLENT';
    else if (qualityScore >= 60) quality = 'GOOD';
    else if (qualityScore >= 40) quality = 'FAIR';

    return {
        score: qualityScore,
        rating: quality,
        missing_critical_data: score < maxScore * 0.6
    };
}

function generateBillRecommendations(data, insights) {
    const recommendations = [];

    // High demand charges
    if (insights.demand_charges_percentage && parseFloat(insights.demand_charges_percentage) > 20) {
        recommendations.push({
            type: 'demand_management',
            priority: 'HIGH',
            title: 'Reduce Peak Demand Charges',
            description: `Demand charges represent ${insights.demand_charges_percentage}% of your electricity costs. Consider load scheduling, energy storage, or demand response programs.`,
            potential_savings: `${(parseFloat(insights.demand_charges_percentage) - 15).toFixed(0)}% of electric bill`
        });
    }

    // Low load factor
    if (insights.load_factor && parseFloat(insights.load_factor) < 40) {
        recommendations.push({
            type: 'load_factor',
            priority: 'MEDIUM', 
            title: 'Improve Load Factor',
            description: `Your load factor is ${insights.load_factor}%. Improving equipment scheduling and adding baseload can reduce costs.`,
            potential_savings: 'Up to 15% on demand charges'
        });
    }

    // Rising usage trend
    if (insights.usage_trend && parseFloat(insights.usage_trend) > 10) {
        recommendations.push({
            type: 'efficiency',
            priority: 'HIGH',
            title: 'Address Rising Energy Usage',
            description: `Your energy usage increased by ${insights.usage_trend}% compared to last month. An energy audit can identify efficiency opportunities.`,
            potential_savings: 'Return to baseline usage levels'
        });
    }

    return recommendations;
}
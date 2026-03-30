import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { envelope_data, audit_id } = await req.json();
        
        if (!envelope_data) {
            return Response.json({ error: 'Missing envelope_data' }, { status: 400 });
        }

        // Get audit context
        let auditContext = "";
        let floorArea = 1000;
        let climateZone = "4A";
        
        if (audit_id) {
            const audits = await base44.asServiceRole.entities.EnergyAudit.list();
            const audit = audits.find(a => a.id === audit_id);
            if (audit) {
                floorArea = audit.floor_area || 1000;
                climateZone = audit.location?.climate_zone || "4A";
                auditContext = `Building: ${audit.building_type}, ${floorArea} sq ft, Climate Zone: ${climateZone}`;
            }
        }

        const prompt = `You are a certified building science consultant. Analyze this building envelope using EnergyPlus heat transfer formulas and ASHRAE standards.

${auditContext}

**Envelope Data:**
${JSON.stringify(envelope_data, null, 2)}

**Analysis using EnergyPlus Heat Transfer Formulas:**

1. **Conduction Heat Transfer** - Calculate using Q = U × A × ΔT × hours
   - U-factor = 1/R-value (BTU/hr·ft²·°F)
   - Use actual R-values provided
   - Compare to IECC/ASHRAE 90.1 requirements for climate zone ${climateZone}

2. **Window Heat Transfer:**
   - Conduction: Q = U_window × A_window × ΔT
   - Solar gain: Q_solar = A × SHGC × Solar_Radiation
   - Use actual U-factors and SHGC values

3. **Infiltration Heat Loss:**
   - Q = 1.08 × CFM × ΔT or 0.018 × ACH × Volume × ΔT
   - Use actual blower door test results (ACH50 provided)
   - Calculate for floor area: ${floorArea} sq ft

4. **Calculate Annual Energy Impact:**
   - Use heating/cooling degree days for zone ${climateZone}
   - Separate heating (therms) and cooling (kWh) loads
   - Include real cost analysis

**Provide accurate calculations with these formulas in JSON format:**
{
  "summary": "<HTML with actual calculated heat loss/gain in BTU, kWh, therms>",
  "recommendations": [
    {
      "title": "Specific improvement",
      "category": "insulation|windows|air_sealing|roof",
      "description": "Technical details with calculations",
      "specific_products": "<HTML list with R-values, U-factors, specs>",
      "estimated_cost": <materials + labor per sqft>,
      "annual_savings": <based on actual heat transfer calculations>,
      "kwh_saved": <cooling energy reduction>,
      "therms_saved": <heating energy reduction>,
      "payback_years": <cost / annual_savings>,
      "priority": "high|medium|low"
    }
  ]
}

Base all calculations on real heat transfer physics, not estimates.`;

        const analysisResult = await base44.asServiceRole.integrations.Core.InvokeLLM({
            prompt: prompt,
            response_json_schema: {
                type: "object",
                properties: {
                    summary: { type: "string" },
                    recommendations: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                title: { type: "string" },
                                category: { type: "string" },
                                description: { type: "string" },
                                specific_products: { type: "string" },
                                estimated_cost: { type: "number" },
                                annual_savings: { type: "number" },
                                kwh_saved: { type: "number" },
                                therms_saved: { type: "number" },
                                payback_years: { type: "number" },
                                priority: { type: "string" }
                            }
                        }
                    }
                }
            }
        });

        return Response.json({ 
            analysis: analysisResult,
            generated_at: new Date().toISOString()
        });

    } catch (error) {
        console.error('Error analyzing envelope:', error);
        return Response.json({ 
            error: `Server error: ${error.message}` 
        }, { status: 500 });
    }
});
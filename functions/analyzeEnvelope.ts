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

        // Get audit data if available
        let auditContext = "";
        if (audit_id) {
            const audits = await base44.asServiceRole.entities.EnergyAudit.list();
            const audit = audits.find(a => a.id === audit_id);
            if (audit) {
                auditContext = `Building Context: ${audit.building_type}, ${audit.floor_area} sq ft, Built ${audit.year_built}, Climate Zone: ${audit.location?.climate_zone || 'Unknown'}`;
            }
        }

        const prompt = `You are a certified building science consultant and thermal envelope specialist. Analyze this building envelope data and provide detailed, actionable recommendations.

${auditContext}

**Building Envelope Data:**
${JSON.stringify(envelope_data, null, 2)}

**Analysis Requirements:**
1. Assess current thermal performance and identify weaknesses
2. Compare current R-values and U-factors to code requirements (IECC, ASHRAE 90.1)
3. Calculate estimated heat loss/gain through each envelope component
4. Prioritize improvements based on:
   - Energy savings potential
   - Cost-effectiveness
   - Code compliance gaps
   - Moisture/durability risks

**Recommendations Format:**
For each recommendation provide:
- Specific insulation types/products with R-values (e.g., "Owens Corning R-30 blown fiberglass")
- Window specifications (e.g., "Andersen 400 Series, U-0.27, SHGC 0.27")
- Air sealing products and techniques
- Implementation cost estimates (materials + labor)
- Annual energy savings in kWh and dollars
- Simple payback period
- Comfort improvements

**Response as JSON:**
{
  "summary": "<HTML formatted executive summary with key findings>",
  "recommendations": [
    {
      "title": "Recommendation title",
      "category": "insulation|windows|air_sealing|roof",
      "description": "Detailed description",
      "specific_products": "<HTML formatted list of specific products>",
      "estimated_cost": 5000,
      "annual_savings": 800,
      "payback_years": 6.3,
      "priority": "high|medium|low"
    }
  ]
}`;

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
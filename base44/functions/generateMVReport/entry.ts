import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { mv_plan, audit_data } = await req.json();
        
        if (!mv_plan) {
            return Response.json({ error: 'Missing mv_plan in request body' }, { status: 400 });
        }

        const promptSections = [];
        
        promptSections.push(`You are an IPMVP-certified Measurement & Verification specialist. Generate a comprehensive M&V report as a single, self-contained HTML file following IPMVP protocols.

**CRITICAL INSTRUCTIONS:**
1. Output MUST be complete, valid HTML with inline CSS
2. Follow IPMVP (International Performance Measurement & Verification Protocol) standards
3. Include all calculations with formulas shown
4. Use professional formatting suitable for stakeholders and utility companies
5. Never invent data - if missing, state "Data not available"

**HTML Report Structure:**
- **Cover Page:** M&V Report title, ECM name, facility details, report period
- **Executive Summary:** Key findings, savings realization rate, overall performance assessment (1 page)
- **M&V Plan Overview:** IPMVP Option used, measurement boundary, baseline period, reporting period
- **Baseline Energy Performance:** Pre-implementation consumption and costs with analysis
- **Post-Implementation Performance:** Actual measured data with trends
- **Savings Analysis:** 
  * Predicted vs. Actual comparison table
  * Savings calculations with formulas
  * Energy savings (kWh, therms)
  * Cost savings with ROI
  * Demand reduction
- **Variance Analysis:**
  * Percentage variance from predictions
  * Identified reasons for variance
  * Statistical analysis if applicable
- **Performance Charts:** Visual representations of consumption over time, predicted vs actual
- **KPI Tracking:** Each KPI with baseline, target, and actual values
- **Uncertainty Analysis:** Measurement accuracy and confidence intervals
- **Corrective Actions:** Recommendations for optimization
- **Appendices:** Measurement methods, data collection logs, calculation worksheets

**Styling:**
- Professional color scheme: blues (#0284c7), greens (#16a34a), grays (#64748b)
- Clear tables with alternating rows
- Charts using CSS (horizontal bars work well)
- Print-friendly with page breaks
- IPMVP logo placeholder

**Key Calculations:**
- Savings = Baseline Energy - Reporting Period Energy (adjusted)
- Savings Realization Rate = (Actual Savings / Predicted Savings) × 100%
- Cost Savings = Energy Savings × Utility Rate
- Variance = ((Actual - Predicted) / Predicted) × 100%
- Uncertainty = ±√(Baseline Error² + Reporting Period Error²)

**Data to Analyze:**
\`\`\`json
${JSON.stringify({ mv_plan, audit_data }, null, 2)}
\`\`\`

Generate the complete, professional IPMVP-compliant M&V report now.`);

        const fullPrompt = promptSections.join('\n\n');
        
        const reportHtml = await base44.asServiceRole.integrations.Core.InvokeLLM({
            prompt: fullPrompt,
        });

        if (!reportHtml) {
            return Response.json({ error: 'Failed to generate M&V report from AI service.' }, { status: 500 });
        }
        
        return Response.json({ 
            reportHtml: reportHtml,
            metadata: {
                generated_at: new Date().toISOString(),
                ecm_title: mv_plan.ecm_title,
                savings_realization: mv_plan.actual_savings?.savings_realization_rate || 0
            }
        });

    } catch (error) {
        console.error('Error generating M&V report:', error);
        return Response.json({ 
            error: `Server error: ${error.message}` 
        }, { status: 500 });
    }
});
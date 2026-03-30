
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { audit_payload, template_options } = await req.json();
        
        if (!audit_payload) {
            return Response.json({ error: 'Missing audit_payload in request body' }, { status: 400 });
        }

        // Default template options
        const options = {
            includeExecutiveSummary: true,
            includeTechnicalDetails: true,
            includeFinancialAnalysis: true,
            includeImplementationPlan: true,
            includeCharts: true,
            reportStyle: 'professional', // professional, technical, executive
            colorScheme: 'green-blue',
            ...template_options
        };

        // Build comprehensive prompt based on options
        let promptSections = [];
        
        // Base instructions
        promptSections.push(`You are an expert ASHRAE-certified energy auditor with 20+ years of experience. Generate a comprehensive, professional energy audit report as a single, self-contained HTML file that meets ASHRAE Level II standards.

**CRITICAL INSTRUCTIONS:**
1. Output MUST be a complete, valid HTML document
2. Use inline CSS for ALL styling - no external stylesheets
3. Make calculations accurate and show formulas where appropriate
4. If data is missing, state "Data not available" - never invent numbers
5. Use professional language suitable for facility managers and executives
6. Include data tables, calculation methodology, and clear recommendations
7. Style: ${options.reportStyle === 'executive' ? 'Executive-focused with high-level summaries' : options.reportStyle === 'technical' ? 'Detailed technical analysis with engineering calculations' : 'Balanced professional report with both technical and business perspectives'}`);

        // Color scheme CSS
        const colorSchemes = {
            'green-blue': {
                primary: '#16a34a',
                secondary: '#0284c7',
                accent: '#059669',
                text: '#1e293b'
            },
            'corporate-blue': {
                primary: '#2563eb',
                secondary: '#1e40af',
                accent: '#3b82f6',
                text: '#1e293b'
            },
            'earth-tones': {
                primary: '#78716c',
                secondary: '#a3a3a3',
                accent: '#d97706',
                text: '#1c1917'
            }
        };
        
        const colors = colorSchemes[options.colorScheme] || colorSchemes['green-blue'];

        // HTML structure requirements
        let structureSections = ['**HTML Report Structure:**'];
        
        structureSections.push('- **Cover Page:** Professional title page with project details, company logo placeholder, and report metadata');
        structureSections.push('- **Table of Contents:** Clickable links to all major sections');
        
        if (options.includeExecutiveSummary) {
            structureSections.push('- **Executive Summary:** 1-2 page overview with key findings, total energy savings potential, financial metrics (total investment, annual savings, simple payback), top 3 priority recommendations, and environmental impact (CO2 reduction)');
        }
        
        structureSections.push('- **Facility Overview:** Building characteristics (type, size, age, occupancy), location and climate zone, current energy profile with EUI calculation, and operational schedule');
        
        structureSections.push('- **Energy Benchmarking & Comparative Analysis:** ENERGY STAR score and rating, Site EUI vs. Source EUI with calculations, Comparison to peer median and top performers (75th percentile), Building archetype classification, Performance percentile ranking, Gap analysis showing improvement potential to reach median and top performer levels, Visual charts showing this building vs. benchmarks');
        
        structureSections.push('- **Baseline Energy Analysis:** Detailed utility usage tables (electricity, gas, water) with monthly breakdowns, cost analysis including demand charges, energy consumption patterns and trends, benchmarking against similar facilities, and energy end-use breakdown pie chart');
        
        structureSections.push('- **Equipment Inventory:** Complete cataloging of: HVAC systems with capacities and efficiency ratings, Lighting systems by fixture type and location, Major appliances and equipment, Building envelope details (insulation, windows, doors), and condition assessments for all equipment');
        
        structureSections.push('- **Energy Conservation Measures (ECMs):** For each recommendation provide: clear description and technical specifications, baseline vs. proposed comparison, detailed savings calculations (kWh, therms, cost), implementation cost breakdown, simple payback period and ROI, NPV and IRR calculations, lifetime savings projection, maintenance impacts, code compliance benefits, and impact on ENERGY STAR score and EUI');
        
        if (options.includeFinancialAnalysis) {
            structureSections.push('- **Financial Summary:** Comprehensive financial analysis table with all ECMs ranked by priority, total investment required, total annual savings, portfolio simple payback, cash flow analysis over analysis period, sensitivity analysis, utility incentives/rebates information, and projected ENERGY STAR score after improvements');
        }
        
        if (options.includeImplementationPlan) {
            structureSections.push('- **Implementation Roadmap:** Phased implementation plan (Immediate/Quick Wins, Short-term (0-12 months), Medium-term (1-3 years), Long-term (3+ years)), resource requirements, critical path considerations, and ongoing measurement & verification plan');
        }
        
        structureSections.push('- **Methodology & Assumptions:** Audit approach and standards followed, calculation methods and formulas used, financial assumptions (discount rate, energy escalation), benchmarking data sources (CBECS, ENERGY STAR), and data sources and limitations');
        
        structureSections.push('- **Appendices:** Equipment specifications and photos, utility bill analysis, calculation worksheets, benchmarking methodology, and relevant code requirements');

        promptSections.push(structureSections.join('\n'));

        // Styling instructions
        promptSections.push(`**Styling Requirements:**
- Use color scheme: Primary: ${colors.primary}, Secondary: ${colors.secondary}, Accent: ${colors.accent}, Text: ${colors.text}
- Professional fonts: Use system fonts like Arial, Helvetica, sans-serif
- Responsive design that works for both screen and print
- Clear visual hierarchy with consistent heading styles
- Professional tables with alternating row colors, borders, and proper alignment
- Page breaks for print: Use @media print and page-break-after CSS
- Charts: ${options.includeCharts ? 'Generate simple CSS-based bar charts for key metrics' : 'Use tables instead of charts'}
- White space: Adequate margins and spacing for readability`);

        // Add calculation examples
        promptSections.push(`**Key Calculations to Include:**
- EUI (Energy Use Intensity) = Annual kWh / Square Footage
- Energy Cost Intensity = Annual Energy Cost / Square Footage
- Simple Payback = Implementation Cost / Annual Savings
- NPV = Sum of (Annual Savings / (1 + Discount Rate)^Year) - Implementation Cost
- IRR = Internal rate where NPV = 0
- Lifetime Savings = (Annual Savings × Lifespan) - Implementation Cost
- CO2 Reduction = kWh Saved × 0.92 lbs CO2/kWh + Therms Saved × 11.7 lbs CO2/therm`);

        // Add the audit data
        promptSections.push(`**Audit Data (use this as the foundation for all analysis):**
\`\`\`json
${JSON.stringify(audit_payload, null, 2)}
\`\`\``);

        promptSections.push('Generate the complete, professional HTML report now. Include all sections, calculations, and styling. Make it client-ready and publication-quality.');

        const fullPrompt = promptSections.join('\n\n');
        
        // Call OpenAI via Base44 integration with longer response capability
        const reportHtml = await base44.asServiceRole.integrations.Core.InvokeLLM({
            prompt: fullPrompt,
        });

        if (!reportHtml) {
            return Response.json({ error: 'Failed to generate report from AI service.' }, { status: 500 });
        }
        
        return Response.json({ 
            reportHtml: reportHtml,
            metadata: {
                generated_at: new Date().toISOString(),
                template_options: options,
                sections_included: {
                    executive_summary: options.includeExecutiveSummary,
                    technical_details: options.includeTechnicalDetails,
                    financial_analysis: options.includeFinancialAnalysis,
                    implementation_plan: options.includeImplementationPlan
                }
            }
        });

    } catch (error) {
        console.error('Error generating energy audit report:', error);
        return Response.json({ 
            error: `Server error: ${error.message}` 
        }, { status: 500 });
    }
});

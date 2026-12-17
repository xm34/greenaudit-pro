import { ECMDatabase } from '@/api/entities';
import { InvokeLLM } from '@/api/integrations';
import { financialFields } from '@/lib/finance';

const fmtPayback = (cost, savings) => (savings > 0 ? Math.round((cost / savings) * 10) / 10 : null);

/**
 * Advanced ECM recommendation engine that uses AI analysis
 * and component-level calculations for sophisticated recommendations
 */
export class AdvancedECMEngine {
    constructor() {
        this.ecmDatabase = null;
    }

    async loadECMDatabase() {
        if (!this.ecmDatabase) {
            this.ecmDatabase = await ECMDatabase.list();
        }
        return this.ecmDatabase;
    }

    /**
     * Generate AI-powered ECM recommendations based on audit data
     */
    async generateAIRecommendations(auditData, simulationResults = null) {
        try {
            const sim = simulationResults || {};
            const endUse = sim.end_use_breakdown || {};
            const peak = sim.peak_loads || {};
            const ecElec = sim.energy_consumption?.electricity_kwh;
            const ecGas = sim.energy_consumption?.natural_gas_therms;
            const prompt = `You are an expert energy engineer analyzing a building audit and a recent simulation. Based on the provided data, identify the most impactful energy conservation measures (ECMs) and provide detailed analysis.

Building Data:
- Type: ${auditData.building_type}
- Floor Area: ${auditData.floor_area} sq ft
- Year Built: ${auditData.year_built}
- Location: ${auditData.location?.city}, ${auditData.location?.state}
- Climate Zone: ${auditData.location?.climate_zone}
- Annual Electricity: ${auditData.energy_data?.annual_electricity_kwh ?? ecElec} kWh
- Annual Gas: ${auditData.energy_data?.annual_gas_therms ?? ecGas} therms
- Electricity Rate: $${auditData.energy_data?.electricity_cost_per_kwh}/kWh
- Gas Rate: $${auditData.energy_data?.gas_cost_per_therm}/therm

Simulation Highlights:
- Cooling kWh: ${endUse.hvac_cooling_kwh ?? 'n/a'}; Heating gas (therms): ${endUse.heating_gas_therms ?? 'n/a'}; Lighting kWh: ${endUse.lighting_kwh ?? 'n/a'}; Equipment kWh: ${endUse.equipment_kwh ?? 'n/a'}
- Peak cooling load (BTU/hr): ${peak.cooling_load_btu_hr ?? 'n/a'}; Peak heating load (BTU/hr): ${peak.heating_load_btu_hr ?? 'n/a'}

HVAC Systems: ${JSON.stringify(auditData.hvac_systems || [])}
Lighting Systems: ${JSON.stringify(auditData.lighting_systems || [])}
Building Envelope: ${JSON.stringify(auditData.building_envelope || {})}

Recommend 5–8 specific ECMs prioritized by:
1) Energy savings potential; 2) Payback < 7 years; 3) Implementation feasibility; 4) Fit for building type & climate.
For each, return: name, category (hvac|lighting|envelope|controls|water_heating|other), description, energy_savings_kwh, energy_savings_therms, cost_estimate, annual_savings, payback_years, priority, technical_notes, implementation_complexity.
Be concrete and data-driven, referencing the simulation where useful.`;

            const aiResponse = await InvokeLLM({
                prompt: prompt,
                response_json_schema: {
                    type: "object",
                    properties: {
                        recommendations: {
                            type: "array",
                            items: {
                                type: "object",
                                properties: {
                                    name: { type: "string" },
                                    category: { type: "string" },
                                    description: { type: "string" },
                                    energy_savings_kwh: { type: "number" },
                                    energy_savings_therms: { type: "number" },
                                    cost_estimate: { type: "number" },
                                    annual_savings: { type: "number" },
                                    payback_years: { type: "number" },
                                    priority: { type: "string" },
                                    technical_notes: { type: "string" },
                                    implementation_complexity: { type: "string" }
                                }
                            }
                        },
                        building_summary: { type: "string" },
                        total_potential_savings: { type: "number" },
                        recommended_next_steps: { type: "string" }
                    }
                }
            });

            return aiResponse;
        } catch (error) {
            console.error('AI ECM generation failed:', error);
            // Keep going with the engineering heuristics, but tell the caller why AI results are missing
            return { recommendations: [], ai_error: error?.message || String(error) };
        }
    }

    /**
     * Generate normalized ECMs from simulation + AI + heuristics
     */
    async generateFromSimulation(auditData, simulationResults) {
        const ai = await this.generateAIRecommendations(auditData, simulationResults);
        this.lastAIError = ai?.ai_error || null;
        const recs = (ai?.recommendations || []).filter(r => r && r.name).map(r => this.mapToAuditRec(r, auditData));
        const end = simulationResults?.end_use_breakdown || {};
        const peak = simulationResults?.peak_loads || {};
        // Heuristic: lighting-heavy buildings
        if ((end.lighting_kwh || 0) > (end.hvac_cooling_kwh || 0)) {
            recs.push(this.mapToAuditRec({
                name: "LED Lighting Retrofit",
                source: "estimate",
                category: "lighting",
                description: "Replace legacy fixtures with high-efficacy LED and add controls",
                energy_savings_kwh: Math.round((end.lighting_kwh || 0) * 0.35),
                energy_savings_therms: 0,
                cost_estimate: (auditData.floor_area || 1000) * 3,
                annual_savings: Math.round(((end.lighting_kwh || 0) * 0.35) * (auditData.energy_data?.electricity_cost_per_kwh || 0.12)),
                priority: "High",
                technical_notes: "Target long-hour zones first; add occupancy and daylight sensors",
                implementation_complexity: "Low"
            }, auditData));
        }
        // Heuristic: high specific peak cooling load
        const specCool = (peak.cooling_load_btu_hr || 0) / Math.max(1, auditData.floor_area || 1);
        if (specCool > 25) {
            recs.push(this.mapToAuditRec({
                name: "HVAC Upgrade / Right-sizing",
                source: "estimate",
                category: "hvac",
                description: "Upgrade to higher-efficiency equipment and optimize controls",
                energy_savings_kwh: Math.round((end.hvac_cooling_kwh || 0) * 0.15),
                energy_savings_therms: 0,
                cost_estimate: (auditData.floor_area || 1000) * 6,
                annual_savings: Math.round(((end.hvac_cooling_kwh || 0) * 0.15) * (auditData.energy_data?.electricity_cost_per_kwh || 0.12)),
                priority: "Medium",
                technical_notes: "Consider VFDs on fans/pumps and tuning supply air temps",
                implementation_complexity: "Medium"
            }, auditData));
        }
        // Heuristic: heating gas present
        if ((end.heating_gas_therms || 0) > 0) {
            recs.push(this.mapToAuditRec({
                name: "Envelope Air Sealing & Insulation",
                source: "estimate",
                category: "envelope",
                description: "Reduce infiltration and improve roof/wall insulation where lacking",
                energy_savings_kwh: 0,
                energy_savings_therms: Math.round((end.heating_gas_therms || 0) * 0.12),
                cost_estimate: (auditData.floor_area || 1000) * 2.5,
                annual_savings: Math.round(((end.heating_gas_therms || 0) * 0.12) * (auditData.energy_data?.gas_cost_per_therm || 1.25)),
                priority: "Medium",
                technical_notes: "Focus on leakage paths and roof insulation upgrades",
                implementation_complexity: "Low"
            }, auditData));
        }
        return recs;
    }

    /**
     * Calculate detailed ECM savings using engineering methods
     */
    calculateECMSavings(ecm, auditData, applicableSystem = null) {
        const calculations = {
            hvac: this.calculateHVACSavings,
            lighting: this.calculateLightingSavings,
            envelope: this.calculateEnvelopeSavings,
            controls: this.calculateControlsSavings,
            water_heating: this.calculateWaterHeatingSavings
        };

        const calculator = calculations[ecm.category];
        if (calculator) {
            return calculator.call(this, ecm, auditData, applicableSystem);
        }

        return this.calculateSimpleFactorSavings(ecm, auditData);
    }

    calculateHVACSavings(ecm, auditData, hvacSystem) {
        if (!hvacSystem || !auditData.energy_data) return null;

        const annualKWh = parseFloat(auditData.energy_data.annual_electricity_kwh) || 0;
        const electricityRate = parseFloat(auditData.energy_data.electricity_cost_per_kwh) || 0.12;
        
        // Estimate HVAC portion (typically 40-60% of total)
        const hvacEnergyUse = annualKWh * 0.5;
        
        let energySavings = 0;
        let demandSavings = 0;

        if (ecm.subcategory === 'motor_controls') {
            // VFD savings calculation
            const motorHP = this.estimateMotorHP(hvacSystem);
            const annualOperatingHours = this.estimateOperatingHours(auditData);
            
            // VFD typically saves 20-30% on fan/pump energy
            energySavings = motorHP * 0.746 * annualOperatingHours * 0.25; // 25% savings
            demandSavings = motorHP * 0.746 * 0.15; // 15% demand reduction
        } else if (ecm.subcategory === 'system_replacement') {
            // Equipment replacement savings
            const currentEfficiency = this.parseEfficiency(hvacSystem.efficiency_rating);
            const newEfficiency = ecm.technical_specs.efficiency_improvement / 100 + 1;
            
            energySavings = currentEfficiency > 0 ? hvacEnergyUse * (1 - 1 / newEfficiency) : 0;
        }

        const annualSavings = energySavings * electricityRate;
        const implementationCost = this.calculateImplementationCost(ecm, hvacSystem, auditData);

        return {
            energy_savings_kwh: Math.round(energySavings),
            annual_cost_savings: Math.round(annualSavings),
            implementation_cost: Math.round(implementationCost),
            simple_payback_years: fmtPayback(implementationCost, annualSavings),
            demand_reduction_kw: Math.round(demandSavings * 10) / 10
        };
    }

    calculateLightingSavings(ecm, auditData, lightingSystem) {
        if (!lightingSystem || !auditData.energy_data) return null;

        const currentWattage = parseFloat(lightingSystem.wattage_per_fixture) || 0;
        const quantity = parseFloat(lightingSystem.quantity) || 0;
        const hoursPerDay = parseFloat(lightingSystem.hours_per_day) || 10;
        const electricityRate = parseFloat(auditData.energy_data.electricity_cost_per_kwh) || 0.12;

        // LED typically uses 50-70% less energy
        const reductionPercent = ecm.technical_specs.energy_reduction_percent / 100;
        const newWattage = currentWattage * (1 - reductionPercent);
        const wattageSavings = (currentWattage - newWattage) * quantity;
        
        const energySavings = (wattageSavings * hoursPerDay * this.operatingDaysPerYear(auditData)) / 1000; // kWh per year
        const annualSavings = energySavings * electricityRate;
        
        const implementationCost = ecm.cost_data.cost_per_unit * quantity * ecm.cost_data.installation_multiplier;

        return {
            energy_savings_kwh: Math.round(energySavings),
            annual_cost_savings: Math.round(annualSavings),
            implementation_cost: Math.round(implementationCost),
            simple_payback_years: fmtPayback(implementationCost, annualSavings),
            fixtures_affected: quantity
        };
    }

    calculateEnvelopeSavings(ecm, auditData) {
        if (!auditData.energy_data || !auditData.floor_area) return null;

        const floorArea = parseFloat(auditData.floor_area) || 0;
        const annualKWh = parseFloat(auditData.energy_data.annual_electricity_kwh) || 0;
        const annualTherms = parseFloat(auditData.energy_data.annual_gas_therms) || 0;
        const electricityRate = parseFloat(auditData.energy_data.electricity_cost_per_kwh) || 0.12;
        const gasRate = parseFloat(auditData.energy_data.gas_cost_per_therm) || 1.25;

        // Envelope improvements typically affect 10-20% of total energy use
        const reductionPercent = ecm.technical_specs.energy_reduction_percent / 100;
        
        const electricitySavings = annualKWh * reductionPercent;
        const gasSavings = annualTherms * reductionPercent;
        const annualSavings = (electricitySavings * electricityRate) + (gasSavings * gasRate);
        
        const implementationCost = ecm.cost_data.cost_per_unit * floorArea * ecm.cost_data.installation_multiplier;

        return {
            energy_savings_kwh: Math.round(electricitySavings),
            energy_savings_therms: Math.round(gasSavings * 10) / 10,
            annual_cost_savings: Math.round(annualSavings),
            implementation_cost: Math.round(implementationCost),
            simple_payback_years: fmtPayback(implementationCost, annualSavings),
            area_treated_sqft: floorArea
        };
    }

    mapToAuditRec(aiRec, auditData) {
        const catMap = { hvac: 'HVAC', lighting: 'Lighting', envelope: 'Envelope', controls: 'Controls', water_heating: 'Water Heating', other: 'Other' };
        const elecRate = parseFloat(auditData.energy_data?.electricity_cost_per_kwh) || 0.12;
        const gasRate = parseFloat(auditData.energy_data?.gas_cost_per_therm) || 1.25;
        const kwh = Math.max(0, Number(aiRec.energy_savings_kwh) || 0);
        const therms = Math.max(0, Number(aiRec.energy_savings_therms) || 0);
        // Prefer savings computed from the energy figures with this audit's rates; fall back to the AI's dollar figure
        const fromEnergy = kwh * elecRate + therms * gasRate;
        const annualSavings = fromEnergy > 0 ? fromEnergy : Math.max(0, Number(aiRec.annual_savings) || 0);
        const cost = Math.max(0, Number(aiRec.cost_estimate) || 0);
        const lifespanByCat = { hvac: 18, lighting: 15, envelope: 25, controls: 10, water_heating: 13, other: 15 };
        const lifespan = Number(aiRec.lifespan_years) > 0 ? Number(aiRec.lifespan_years) : (lifespanByCat[String(aiRec.category).toLowerCase()] || 15);
        const co2 = kwh * 0.000417 + therms * 0.0053;
        return {
            source: aiRec.source || 'ai',
            title: aiRec.name,
            category: catMap[String(aiRec.category).toLowerCase()] || 'Other',
            description: aiRec.description,
            technical_notes: aiRec.technical_notes,
            estimated_savings: Math.round(annualSavings),
            annual_kwh_savings: Math.round(kwh),
            annual_therms_savings: Math.round(therms),
            co2_reduction_tons: Math.round(co2 * 100) / 100,
            implementation_cost: Math.round(cost),
            ...financialFields(annualSavings, cost, lifespan, auditData),
            priority: (aiRec.priority || 'Medium').toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
        };
    }

    calculateControlsSavings(ecm, auditData) {
        return this.calculateSimpleFactorSavings(ecm, auditData);
    }

    calculateWaterHeatingSavings(ecm, auditData) {
        const therms = parseFloat(auditData.energy_data?.annual_gas_therms) || 0;
        const gasRate = parseFloat(auditData.energy_data?.gas_cost_per_therm) || 1.25;
        const electric = auditData.water_heating?.fuel_type === 'electricity';
        if (electric) return this.calculateSimpleFactorSavings(ecm, auditData);
        const reduction = (ecm.technical_specs?.energy_reduction_percent || 10) / 100;
        const thermsSaved = therms * 0.2 * reduction; // water heating ≈ 20% of building gas use
        const annualSavings = thermsSaved * gasRate;
        const implementationCost = (ecm.cost_data?.cost_per_unit || 2000) * (ecm.cost_data?.installation_multiplier || 1);
        return {
            energy_savings_therms: Math.round(thermsSaved),
            annual_cost_savings: Math.round(annualSavings),
            implementation_cost: Math.round(implementationCost),
            simple_payback_years: fmtPayback(implementationCost, annualSavings)
        };
    }

    operatingDaysPerYear(auditData) {
        const o = auditData.occupancy_hours || {};
        const days = Number(o.days_per_week) > 0 ? Math.min(7, Number(o.days_per_week)) : 5;
        const weeks = Number(o.weeks_per_year) > 0 ? Math.min(52, Number(o.weeks_per_year)) : 52;
        return days * weeks;
    }

    calculateSimpleFactorSavings(ecm, auditData) {
        // Fallback calculation method
        const annualKWh = parseFloat(auditData.energy_data?.annual_electricity_kwh) || 0;
        const electricityRate = parseFloat(auditData.energy_data?.electricity_cost_per_kwh) || 0.12;
        const floorArea = parseFloat(auditData.floor_area) || 1;
        
        const reductionPercent = (ecm.technical_specs?.energy_reduction_percent || 10) / 100;
        const energySavings = annualKWh * reductionPercent;
        const annualSavings = energySavings * electricityRate;
        const implementationCost = (ecm.cost_data?.cost_per_unit || 5) * floorArea;

        return {
            energy_savings_kwh: Math.round(energySavings),
            annual_cost_savings: Math.round(annualSavings),
            implementation_cost: Math.round(implementationCost),
            simple_payback_years: fmtPayback(implementationCost, annualSavings)
        };
    }

    // Helper methods
    estimateMotorHP(hvacSystem) {
        const capacityBtu = parseFloat(hvacSystem.capacity_btu) || 60000;
        return Math.max(5, Math.round(capacityBtu / 12000)); // Rough HP estimate
    }

    estimateOperatingHours(auditData) {
        const occupancyHours = auditData.occupancy_hours;
        if (occupancyHours?.hours_per_day && occupancyHours?.days_per_week && occupancyHours?.weeks_per_year) {
            return occupancyHours.hours_per_day * occupancyHours.days_per_week * occupancyHours.weeks_per_year;
        }
        return 2500; // Default assumption
    }

    parseEfficiency(efficiencyString) {
        if (!efficiencyString) return 1.0;
        const numbers = efficiencyString.match(/[\d.]+/);
        return numbers ? parseFloat(numbers[0]) : 1.0;
    }

    calculateImplementationCost(ecm, system, auditData) {
        const baseUnit = ecm.cost_data.cost_per_unit;
        const installationMultiplier = ecm.cost_data.installation_multiplier;
        
        let units = 1;
        if (ecm.cost_data.unit_type === 'per_sqft') {
            units = parseFloat(auditData.floor_area) || 1;
        } else if (ecm.cost_data.unit_type === 'per_fixture') {
            units = parseFloat(system.quantity) || 1;
        } else if (ecm.cost_data.unit_type === 'per_ton') {
            units = Math.round((parseFloat(system.capacity_btu) || 60000) / 12000);
        }
        
        return baseUnit * units * installationMultiplier;
    }

}

export default AdvancedECMEngine;
import React, { useState, useEffect } from "react";
import { EnergyAudit } from "@/api/entities";
import { base44 } from "@/api/base44Client";
import { useAuditDraft } from "@/lib/useAuditDraft";
import UnfinishedAudits from "../components/audit/UnfinishedAudits";
import { useLocation, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Building2,
  FileText,
  Zap,
  Lightbulb,
  Thermometer,
  Settings,
  Layers,
  Sun,
  DollarSign,
  AlertCircle,
  Loader2,
  FileCheck // New icon import
} from "lucide-react";

import {
  getEquipmentRecommendations
} from "../components/analysis/EnergyCalculations";
import BasicInfoStep from "../components/audit/BasicInfoStep";
import BuildingDetailsStep from "../components/audit/BuildingDetailsStep";
import EnergyDataStep from "../components/audit/EnergyDataStep";
import HVACSystemsStep from "../components/audit/HVACSystemsStep";
import LightingSystemsStep from "../components/audit/LightingSystemsStep";
import BuildingEnvelopeStep from "../components/audit/BuildingEnvelopeStep";
import EquipmentAppliancesStep from "../components/audit/EquipmentAppliancesStep";
import SolarCalculator from "../components/analysis/SolarCalculator"; // Component for Solar potential
import FinancialAssumptionsStep from "../components/audit/FinancialAssumptionsStep";
import ReviewStep from "../components/audit/ReviewStep";

// New imports for enhanced workflow
import ImageUploadSection from "../components/audit/ImageUploadSection";
import WorkflowProgress from "../components/audit/WorkflowProgress";
import { validateAuditStep, getAuditCompletionStatus } from "../components/audit/ValidationHelper";
import BuildingCodeComplianceStep from "../components/audit/BuildingCodeComplianceStep"; // New component import
import BenchmarkingStep from "../components/audit/BenchmarkingStep"; // New component import

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

// Enhanced steps with tips and components
const steps = [
  {
    key: 'basic_info',
    title: 'Project Information',
    icon: FileText,
    description: 'Basic project details and audit scope',
    tips: [
      'Use descriptive project names for easy identification',
      'Include client information for professional reports',
      'Set audit date to track project timeline'
    ],
    component: BasicInfoStep,
  },
  {
    key: 'building_details',
    title: 'Building Details',
    icon: Building2,
    description: 'Physical characteristics and location',
    tips: [
      'Accurate floor area is critical for per-square-foot calculations',
      'City/state enables automatic utility rate lookup',
      'Building age affects equipment recommendations'
    ],
    component: BuildingDetailsStep,
  },
  {
    key: 'energy_data',
    title: 'Energy Usage',
    icon: Zap,
    description: 'Utility bills and consumption data',
    tips: [
      'Upload utility bills for automatic data extraction',
      'Monthly data provides better analysis than annual totals',
      'Use the "Fetch Rates" button for local utility pricing'
    ],
    component: EnergyDataStep,
  },
  {
    key: 'benchmarking',
    title: 'Energy Benchmarking',
    icon: DollarSign,
    description: 'Compare against industry standards',
    tips: [
      'ENERGY STAR scores help identify savings potential',
      'Lower EUI indicates better energy performance',
      'Benchmarking validates improvement opportunities'
    ],
    component: BenchmarkingStep,
  },
  {
    key: 'hvac_systems',
    title: 'HVAC Systems',
    icon: Thermometer,
    description: 'Heating, ventilation, and cooling equipment',
    tips: [
      'Include all heating and cooling equipment',
      'Equipment age determines replacement recommendations',
      'Take photos of nameplates for accurate model information'
    ],
    component: HVACSystemsStep,
  },
  {
    key: 'lighting_systems',
    title: 'Lighting Systems',
    icon: Lightbulb,
    description: 'Light fixtures and controls throughout the building',
    tips: [
      'Group similar fixtures to speed data entry',
      'Include operating hours for accurate savings calculations',
      'Document existing controls (switches, sensors, dimmers)'
    ],
    component: LightingSystemsStep,
  },
  {
    key: 'building_envelope',
    title: 'Building Envelope',
    icon: Layers,
    description: 'Insulation, windows, doors, and air sealing',
    tips: [
      'Check insulation R-values in attics and walls',
      'Note window types and conditions',
      'Look for air leaks around doors and windows'
    ],
    component: BuildingEnvelopeStep,
  },
  {
    key: 'equipment_appliances',
    title: 'Equipment & Appliances',
    icon: Settings,
    description: 'Other energy-consuming equipment',
    tips: [
      'Include major plug loads and process equipment',
      'Look for ENERGY STAR labels',
      'Note equipment that runs 24/7'
    ],
    component: EquipmentAppliancesStep,
  },
  {
    key: 'code_compliance',
    title: 'Code Compliance',
    icon: FileCheck,
    description: 'Applicable building energy codes',
    tips: [
      'Select all codes that apply to your jurisdiction',
      'Include local amendments and requirements',
      'Code compliance analysis helps prioritize ECMs'
    ],
    component: BuildingCodeComplianceStep,
  },
  {
    key: 'solar_potential',
    title: 'Solar Analysis',
    icon: Sun,
    description: 'Renewable energy potential assessment',
    tips: [
      'Consider roof condition and shading',
      'Check local solar incentives and net metering policies',
      'Evaluate both rooftop and ground-mount options'
    ],
    component: SolarCalculator,
  },
  {
    key: 'financial_assumptions',
    title: 'Financial Parameters',
    icon: DollarSign,
    description: 'Economic analysis assumptions',
    tips: [
      'Use organization\'s standard discount rate',
      'Consider energy price escalation trends',
      'Match analysis period to decision-making timeframe'
    ],
    component: FinancialAssumptionsStep,
  },
  {
    key: 'review',
    title: 'Review & Submit',
    icon: CheckCircle,
    description: 'Final review of all audit information',
    tips: [
      'Review all sections for completeness',
      'Verify critical data like floor area and energy usage',
      'Add final notes or observations'
    ],
    component: ReviewStep,
  }
];

// Titles produced by the built-in calculator before recommendations carried a `source` field
const LEGACY_CALCULATED_TITLES = [/^wall insulation upgrade$/i, /^attic\/roof insulation upgrade$/i, /^comprehensive air sealing$/i, /^window replacement - /i, /^led retrofit - /i, /^hvac efficiency upgrade - /i];
const isLegacyCalculatedRec = (r) => !r.source && LEGACY_CALCULATED_TITLES.some(re => re.test(r.title || ''));

const optionalNumber = (value, integer = false) => {
  if (value === '' || value === null || value === undefined) return undefined;
  const n = integer ? parseInt(value, 10) : parseFloat(value);
  return Number.isFinite(n) ? n : undefined;
};

// Opening the page again (a new audit, another draft) starts a new form
export default function NewAudit() {
  const { key } = useLocation();
  return <AuditForm key={key} />;
}

function AuditForm() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0); // 0-indexed step
  const [isSubmitting, setIsSubmitting] = useState(false); // Renamed from isLoading
  const [isEditMode, setIsEditMode] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [editingId, setEditingId] = useState(null); // Renamed from editingAuditId
  const [completionStatus, setCompletionStatus] = useState({});
  const [validationErrors, setValidationErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [formReady, setFormReady] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [resumed, setResumed] = useState(null); // { id } of the draft this form continues

  const [auditData, setAuditData] = useState({
    project_name: "",
    building_name: "",
    client_name: "",
    building_type: "",
    floor_area: "",
    year_built: "",
    number_of_stories: "",
    audit_date: "",
    occupancy_hours: {
      hours_per_day: "",
      days_per_week: "",
      weeks_per_year: ""
    },
    location: {
      address: "",
      city: "",
      state: "",
      zip_code: "",
      climate_zone: ""
    },
    energy_data: {
      annual_electricity_kwh: "",
      annual_gas_therms: "",
      peak_demand_kw: "",
      electricity_cost_per_kwh: "",
      gas_cost_per_therm: "",
      annual_water_gallons: "",
      water_cost_per_gallon: "",
      sewer_cost_per_gallon: "",
      water_heating_fuel: "",
      monthly_utility_data: months.map(m => ({
        month: m,
        electricity_kwh: "",
        gas_therms: "",
        water_gallons: "",
        peak_demand_kw: ""
      }))
    },
    benchmarking: { // NEW FIELD
      energy_star_score: "",
      eui_kbtu_sqft: "",
      source_eui_kbtu_sqft: "",
      comparison_data: [],
    },
    hvac_systems: [],
    lighting_systems: [],
    windows_doors: {
      windows: [],
      doors: []
    },
    building_envelope: {
      wall_construction: {},
      roof_construction: {},
      foundation: {},
      air_sealing: {}
    },
    appliances_equipment: [],
    industrial_equipment: [],
    water_heating: {},
    phantom_loads: [],
    building_code_compliance: {}, // New field for code compliance
    solar_potential: {
      tracking_type: 'fixed',
      system_size_kw: 0,
      panel_area_sqft: 0,
      estimated_cost: 0,
      annual_production_kwh: 0,
      payback_period_years: 0,
      lifetime_savings: 0
    },
    financial_assumptions: {
      discount_rate_percent: 5,
      energy_escalation_rate_percent: 2,
      analysis_period_years: 20
    },
    notes: "",
    step_images: {} // New field to store images by step
  });

  const draft = useAuditDraft({ data: auditData, step: currentStep, ready: formReady, auditId: editingId });

  // Puts a draft into the form. The saved audit's results stay as they are now, not as they were in the draft.
  const resumeDraft = (record) => {
    const { recommendations: _r, advanced_analysis_results: _a, ...data } = record.data || {};
    setAuditData((prev) => ({ ...prev, ...data }));
    setCurrentStep(Math.min(Math.max(0, record.step || 0), steps.length - 1));
    draft.resume(record);
    setResumed(record);
  };

  const openForm = async (editId, duplicateId, draftId) => {
    try {
      if (editId || duplicateId) await loadExistingAudit(editId || duplicateId, !editId);
      const record = draftId
        ? await base44.entities.AuditDraft.get(draftId).catch(() => null)
        : editId && (await base44.entities.AuditDraft.filter({ audit_id: editId }, "-updated_date", 1))[0];
      if (record) resumeDraft(record);
      setFormReady(true);
    } catch (error) {
      console.error("Error loading existing audit:", error);
      setLoadError(error?.message || "This audit could not be opened.");
    }
  };

  const discardDraft = async () => {
    if (!window.confirm(isEditMode ? "Throw away these changes and go back to the saved audit?" : "Throw away this unfinished audit?")) return;
    await draft.close();
    navigate(createPageUrl(isEditMode ? `AuditDetails?id=${editingId}` : "Dashboard"));
  };

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const editId = urlParams.get('edit');
    const duplicateId = urlParams.get('duplicate');

    if (editId) {
      setIsEditMode(true);
      setEditingId(editId);
    } else if (duplicateId) {
      setIsEditMode(false);
      setEditingId(null);
      setIsDuplicating(true);
    }
    openForm(editId, duplicateId, urlParams.get('draft'));
  }, []);

  // Update validation when auditData changes
  useEffect(() => {
    const { status, errors } = getAuditCompletionStatus(auditData, steps);
    setCompletionStatus(status);
    setValidationErrors(errors);
  }, [auditData]);

  const loadExistingAudit = async (auditId, isDuplicateLoad = false) => {
    setIsSubmitting(true);
    try {
      const foundAudit = await EnergyAudit.get(auditId).catch((err) => {
        if (err?.status === 404) return null;
        throw err;
      });

      if (!foundAudit) throw new Error("This audit no longer exists.");
      {
        let dataToLoad = { ...foundAudit };

        if (isDuplicateLoad) {
          delete dataToLoad.id;
          dataToLoad.project_name = `Copy of ${dataToLoad.project_name}`;
          dataToLoad.step_images = {}; // Clear images on duplication
        } else {
          dataToLoad.step_images = dataToLoad.step_images || {}; // Ensure it's an object if editing
        }

        const existingMonthlyData = dataToLoad.energy_data?.monthly_utility_data || [];
        const formattedMonthlyData = months.map((m, i) => {
          const item = existingMonthlyData[i] || {};
          return {
            month: m,
            electricity_kwh: item.electricity_kwh?.toString() || "",
            gas_therms: item.gas_therms?.toString() || "",
            water_gallons: item.water_gallons?.toString() || "",
            peak_demand_kw: item.peak_demand_kw?.toString() || "",
          };
        });

        const formattedAudit = {
          ...dataToLoad,
          floor_area: dataToLoad.floor_area?.toString() || "",
          year_built: dataToLoad.year_built?.toString() || "",
          number_of_stories: dataToLoad.number_of_stories?.toString() || "",
          occupancy_hours: {
            ...dataToLoad.occupancy_hours,
            hours_per_day: dataToLoad.occupancy_hours?.hours_per_day?.toString() || "",
            days_per_week: dataToLoad.occupancy_hours?.days_per_week?.toString() || "",
            weeks_per_year: dataToLoad.occupancy_hours?.weeks_per_year?.toString() || ""
          },
          location: dataToLoad.location || {
            address: "",
            city: "",
            state: "",
            zip_code: "",
            climate_zone: ""
          },
          energy_data: {
            ...dataToLoad.energy_data,
            annual_electricity_kwh: dataToLoad.energy_data?.annual_electricity_kwh?.toString() || "",
            annual_gas_therms: dataToLoad.energy_data?.annual_gas_therms?.toString() || "",
            peak_demand_kw: dataToLoad.energy_data?.peak_demand_kw?.toString() || "",
            electricity_cost_per_kwh: dataToLoad.energy_data?.electricity_cost_per_kwh?.toString() || "",
            gas_cost_per_therm: dataToLoad.energy_data?.gas_cost_per_therm?.toString() || "",
            annual_water_gallons: dataToLoad.energy_data?.annual_water_gallons?.toString() || "",
            water_cost_per_gallon: dataToLoad.energy_data?.water_cost_per_gallon?.toString() || "",
            sewer_cost_per_gallon: dataToLoad.energy_data?.sewer_cost_per_gallon?.toString() || "",
            water_heating_fuel: dataToLoad.energy_data?.water_heating_fuel || "",
            monthly_utility_data: formattedMonthlyData
          },
          benchmarking: { // NEW FIELD: Ensure it's initialized and formatted
            energy_star_score: dataToLoad.benchmarking?.energy_star_score?.toString() || "",
            eui_kbtu_sqft: dataToLoad.benchmarking?.eui_kbtu_sqft?.toString() || "",
            source_eui_kbtu_sqft: dataToLoad.benchmarking?.source_eui_kbtu_sqft?.toString() || "",
            comparison_data: dataToLoad.benchmarking?.comparison_data || [],
          },
          hvac_systems: dataToLoad.hvac_systems || [],
          lighting_systems: dataToLoad.lighting_systems || [],
          windows_doors: dataToLoad.windows_doors || { windows: [], doors: [] },
          building_envelope: dataToLoad.building_envelope || {
            wall_construction: {},
            roof_construction: {},
            foundation: {},
            air_sealing: {}
          },
          appliances_equipment: dataToLoad.appliances_equipment || [],
          industrial_equipment: dataToLoad.industrial_equipment || [],
          water_heating: dataToLoad.water_heating || {},
          phantom_loads: dataToLoad.phantom_loads || [],
          building_code_compliance: dataToLoad.building_code_compliance || {}, // Ensure it's an object
          solar_potential: {
            tracking_type: dataToLoad.solar_potential?.tracking_type || 'fixed',
            system_size_kw: dataToLoad.solar_potential?.system_size_kw ?? 0,
            panel_area_sqft: dataToLoad.solar_potential?.panel_area_sqft ?? 0,
            estimated_cost: dataToLoad.solar_potential?.estimated_cost ?? 0,
            annual_production_kwh: dataToLoad.solar_potential?.annual_production_kwh ?? 0,
            payback_period_years: dataToLoad.solar_potential?.payback_period_years ?? 0,
            lifetime_savings: dataToLoad.solar_potential?.lifetime_savings ?? 0
          },
          financial_assumptions: {
            discount_rate_percent: dataToLoad.financial_assumptions?.discount_rate_percent ?? 5,
            energy_escalation_rate_percent: dataToLoad.financial_assumptions?.energy_escalation_rate_percent ?? 2,
            analysis_period_years: dataToLoad.financial_assumptions?.analysis_period_years ?? 20
          },
          notes: dataToLoad.notes || "",
          step_images: dataToLoad.step_images || {}
        };

        setAuditData(formattedAudit);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Enhanced updateData function with validation
  const updateData = (updates) => {
    setAuditData(prev => {
      let updatedState = { ...prev };

      const deepMergeKeys = [
        'occupancy_hours',
        'location',
        'energy_data',
        'benchmarking', // ADDED for deep merge
        'windows_doors',
        'building_envelope',
        'building_code_compliance',
        'solar_potential',
        'financial_assumptions',
        'step_images'
      ];

      for (const key in updates) {
        if (Object.prototype.hasOwnProperty.call(updates, key)) {
          if (
            deepMergeKeys.includes(key) &&
            typeof updates[key] === 'object' &&
            updates[key] !== null &&
            !Array.isArray(updates[key]) &&
            typeof prev[key] === 'object' &&
            prev[key] !== null &&
            !Array.isArray(prev[key])
          ) {
            updatedState[key] = { ...prev[key], ...updates[key] };
          } else {
            updatedState[key] = updates[key];
          }
        }
      }
      return updatedState;
    });

    // Validation is now handled by the useEffect hook watching auditData
  };

  const goToNextStep = () => {
    if (currentStep < steps.length - 1) { // 0-indexed check
      setCurrentStep(currentStep + 1);
    }
  };

  const goToPreviousStep = () => {
    if (currentStep > 0) { // 0-indexed check
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async () => {
    const missing = [];
    if (!String(auditData.project_name ?? '').trim()) missing.push('a project name');
    if (!String(auditData.building_name ?? '').trim()) missing.push('a building name');
    if (!(parseFloat(auditData.floor_area) > 0)) missing.push('a floor area greater than zero');
    if (missing.length > 0) {
      setSubmitError(`Add ${missing.join(', ')} before saving this audit.`);
      return;
    }
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const monthlyData = auditData.energy_data?.monthly_utility_data || [];
      const annual_electricity_kwh_calculated = monthlyData.reduce((sum, d) => sum + (parseFloat(d.electricity_kwh) || 0), 0);
      const annual_gas_therms_calculated = monthlyData.reduce((sum, d) => sum + (parseFloat(d.gas_therms) || 0), 0);
      const annual_water_gallons_calculated = monthlyData.reduce((sum, d) => sum + (parseFloat(d.water_gallons) || 0), 0);

      const processedData = {
        ...auditData,
        status: "completed",
        floor_area: parseFloat(auditData.floor_area) || undefined,
        year_built: parseInt(auditData.year_built) || undefined,
        number_of_stories: parseInt(auditData.number_of_stories) || undefined,
        occupancy_hours: {
          ...auditData.occupancy_hours,
          hours_per_day: parseFloat(auditData.occupancy_hours.hours_per_day) || undefined,
          days_per_week: parseFloat(auditData.occupancy_hours.days_per_week) || undefined,
          weeks_per_year: parseFloat(auditData.occupancy_hours.weeks_per_year) || undefined
        },
        location: auditData.location || {
          address: "",
          city: "",
          state: "",
          zip_code: "",
          climate_zone: ""
        },
        energy_data: {
          ...auditData.energy_data,
          annual_electricity_kwh: annual_electricity_kwh_calculated > 0 ? annual_electricity_kwh_calculated : (parseFloat(auditData.energy_data.annual_electricity_kwh) || undefined),
          annual_gas_therms: annual_gas_therms_calculated > 0 ? annual_gas_therms_calculated : (parseFloat(auditData.energy_data.annual_gas_therms) || undefined),
          annual_water_gallons: annual_water_gallons_calculated > 0 ? annual_water_gallons_calculated : (parseFloat(auditData.energy_data.annual_water_gallons) || undefined),
          peak_demand_kw: parseFloat(auditData.energy_data.peak_demand_kw) || undefined,
          electricity_cost_per_kwh: parseFloat(auditData.energy_data.electricity_cost_per_kwh) || undefined,
          gas_cost_per_therm: parseFloat(auditData.energy_data.gas_cost_per_therm) || undefined,
          water_cost_per_gallon: parseFloat(auditData.energy_data.water_cost_per_gallon) || undefined,
          sewer_cost_per_gallon: parseFloat(auditData.energy_data.sewer_cost_per_gallon) || undefined,
          water_heating_fuel: auditData.energy_data.water_heating_fuel || undefined,
          monthly_utility_data: monthlyData.map(m => ({
            ...m,
            electricity_kwh: parseFloat(m.electricity_kwh) || undefined,
            gas_therms: parseFloat(m.gas_therms) || undefined,
            water_gallons: parseFloat(m.water_gallons) || undefined,
            peak_demand_kw: parseFloat(m.peak_demand_kw) || undefined,
          })),
        },
        benchmarking: { // NEW FIELD: Parse numerical values
          ...auditData.benchmarking,
          energy_star_score: parseFloat(auditData.benchmarking.energy_star_score) || undefined,
          eui_kbtu_sqft: parseFloat(auditData.benchmarking.eui_kbtu_sqft) || undefined,
          source_eui_kbtu_sqft: parseFloat(auditData.benchmarking.source_eui_kbtu_sqft) || undefined,
          comparison_data: auditData.benchmarking.comparison_data || [],
        },
        hvac_systems: (auditData.hvac_systems || []).map(sys => ({
          ...sys,
          capacity_btu: parseFloat(sys.capacity_btu) || undefined,
          age_years: parseInt(sys.age_years) || undefined,
          zones_served: parseInt(sys.zones_served) || undefined,
        })),
        lighting_systems: (auditData.lighting_systems || []).map(sys => ({
          ...sys,
          wattage_per_fixture: parseFloat(sys.wattage_per_fixture) || undefined,
          quantity: parseInt(sys.quantity) || undefined,
          hours_per_day: parseFloat(sys.hours_per_day) || undefined,
          age_years: parseInt(sys.age_years) || undefined,
        })),
        windows_doors: {
          windows: (auditData.windows_doors?.windows || []).map(win => ({
            ...win,
            quantity: parseInt(win.quantity) || undefined,
            total_area_sqft: parseFloat(win.total_area_sqft) || undefined,
            age_years: parseInt(win.age_years) || undefined,
          })),
          doors: (auditData.windows_doors?.doors || []).map(door => ({
            ...door,
            quantity: parseInt(door.quantity) || undefined,
          })),
        },
        building_envelope: {
          ...auditData.building_envelope,
          wall_construction: {
            ...auditData.building_envelope?.wall_construction,
            insulation_r_value: parseFloat(auditData.building_envelope?.wall_construction?.insulation_r_value) || undefined,
          },
          roof_construction: {
            ...auditData.building_envelope?.roof_construction,
            insulation_r_value: parseFloat(auditData.building_envelope?.roof_construction?.insulation_r_value) || undefined,
            age_years: parseInt(auditData.building_envelope?.roof_construction?.age_years) || undefined,
          },
          air_sealing: {
            ...auditData.building_envelope?.air_sealing,
            blower_door_cfm50: parseFloat(auditData.building_envelope?.air_sealing?.blower_door_cfm50) || undefined,
            air_changes_per_hour: parseFloat(auditData.building_envelope?.air_sealing?.air_changes_per_hour) || undefined,
          },
          foundation: auditData.building_envelope?.foundation,
        },
        appliances_equipment: (auditData.appliances_equipment || []).map(app => ({
          ...app,
          quantity: parseInt(app.quantity) || undefined,
          power_rating_watts: parseFloat(app.power_rating_watts) || undefined,
          hours_per_day: parseFloat(app.hours_per_day) || undefined,
          age_years: parseInt(app.age_years) || undefined,
        })),
        phantom_loads: (auditData.phantom_loads || []).map(load => ({
          ...load,
          estimated_watts: parseFloat(load.estimated_watts) || undefined,
          quantity: parseInt(load.quantity) || undefined,
          hours_standby: parseFloat(load.hours_standby) || undefined,
        })),
        building_code_compliance: auditData.building_code_compliance || {}, // Include code compliance data
        solar_potential: {
          ...auditData.solar_potential,
          system_size_kw: parseFloat(auditData.solar_potential.system_size_kw) || 0,
          panel_area_sqft: parseFloat(auditData.solar_potential.panel_area_sqft) || 0,
          estimated_cost: parseFloat(auditData.solar_potential.estimated_cost) || 0,
          annual_production_kwh: parseFloat(auditData.solar_potential.annual_production_kwh) || 0,
          payback_period_years: parseFloat(auditData.solar_potential.payback_period_years) || 0,
          lifetime_savings: parseFloat(auditData.solar_potential.lifetime_savings) || 0
        },
        financial_assumptions: {
          ...auditData.financial_assumptions,
          // Blank fields stay unset so the calculations fall back to defaults (5% / 2% / measure life)
          discount_rate_percent: optionalNumber(auditData.financial_assumptions.discount_rate_percent),
          energy_escalation_rate_percent: optionalNumber(auditData.financial_assumptions.energy_escalation_rate_percent),
          analysis_period_years: optionalNumber(auditData.financial_assumptions.analysis_period_years, true),
        },
        step_images: auditData.step_images || {} // Ensure images are included
      };

      const calculated = await getEquipmentRecommendations(processedData);
      // Keep recommendations that came from AI analysis or were added by hand;
      // only the calculated ones are regenerated from the updated audit data.
      let kept = [];
      if (isEditMode && editingId) {
        const existing = await EnergyAudit.get(editingId).catch(() => null);
        const calculatedTitles = new Set(calculated.map(r => (r.title || '').toLowerCase()));
        kept = (existing?.recommendations || []).filter(r =>
          r && r.source !== 'calculated' && !calculatedTitles.has((r.title || '').toLowerCase()) && !isLegacyCalculatedRec(r)
        );
      }
      processedData.recommendations = [...calculated, ...kept];

      let audit;
      if (isEditMode && editingId) {
        audit = await EnergyAudit.update(editingId, processedData);
        audit = { ...processedData, id: editingId }; // Ensure ID is present for navigation
      } else {
        audit = await EnergyAudit.create(processedData);
      }

      await draft.close();
      navigate(createPageUrl(`AuditDetails?id=${audit.id}`));
    } catch (error) {
      setSubmitError(error?.message || "The audit could not be saved. Your entries are still here, so please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loadError) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-xl mx-auto text-center space-y-4 py-16">
          <p className="text-slate-900">{loadError}</p>
          <Button onClick={() => navigate(createPageUrl("Dashboard"))}>Back to Dashboard</Button>
        </div>
      </div>
    );
  }

  // The `isLoading` conditional render block is now using `isSubmitting`
  if (isSubmitting && (isEditMode || isDuplicating)) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-6xl mx-auto">
          <div className="animate-pulse space-y-6">
            <div className="h-8 bg-slate-200 rounded w-1/3"></div>
            <div className="h-64 bg-slate-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        {!isEditMode && !resumed && !draft.savedAt && <UnfinishedAudits newOnly />}
        {resumed && (
          <div className="mb-6 bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center justify-between gap-4 flex-wrap" role="status">
            <p className="text-sm text-slate-900">
              {isEditMode ? "These changes were not saved to the audit yet." : "You're continuing where you left off."}
            </p>
            <Button size="sm" variant="outline" onClick={discardDraft}>{isEditMode ? "Discard changes" : "Delete this draft"}</Button>
          </div>
        )}
        {/* Enhanced Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <Button
                variant="outline"
                onClick={() => navigate(createPageUrl(isEditMode ? `AuditDetails?id=${editingId}` : "Dashboard"))}
                className="mb-4 border-2 border-slate-200 text-slate-900 hover:bg-slate-50"
              >
                <ArrowLeft className="w-4 h-4 mr-2" /> Back
              </Button>
              <h1 className="text-4xl font-bold text-slate-900">
                {isEditMode ? 'Edit Energy Audit' : (isDuplicating ? 'Duplicate Energy Audit' : 'Create New Energy Audit')}
              </h1>
              <p className="text-slate-600 mt-2">
                {steps[currentStep]?.title} - {steps[currentStep]?.description}
              </p>
              <p className={`text-sm mt-1 h-5 ${draft.error ? "text-red-700" : "text-slate-500"}`} aria-live="polite">
                {draft.error
                  ? `Your latest changes are not saved yet: ${draft.error}`
                  : draft.savedAt && `Draft saved ${draft.savedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}. ${isEditMode ? "Update the audit on the last step to apply it." : "Create the audit on the last step."}`}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-slate-600">Step {currentStep + 1} of {steps.length}</p>
              <div className="flex items-center gap-2 mt-1">
                <div className="w-32 rounded-full h-2 bg-slate-200">
                  <div
                    className="h-2 rounded-full transition-all duration-300 bg-gradient-to-r from-green-500 to-emerald-600"
                    style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
                  />
                </div>
                <span className="text-sm font-medium text-slate-900">
                  {Math.round(((currentStep + 1) / steps.length) * 100)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-4 gap-8">
          {/* Progress Sidebar */}
          <div className="lg:col-span-1">
            <WorkflowProgress
              currentStep={currentStep}
              steps={steps}
              completionStatus={completionStatus}
              validationErrors={validationErrors}
              setCurrentStep={setCurrentStep}
              isEditMode={isEditMode}
            />
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3 space-y-6">
            {/* Step Content */}
            <Card className="shadow-lg border border-slate-200 bg-white">
              <CardHeader className="border-b border-slate-100 pb-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center bg-gradient-to-br from-green-500 to-emerald-600 text-white font-bold text-sm">
                      {currentStep + 1}
                    </div>
                    <div>
                      <CardTitle className="text-2xl text-slate-900">
                        {steps[currentStep]?.title}
                      </CardTitle>
                      <p className="text-slate-600">{steps[currentStep]?.description}</p>
                    </div>
                  </div>

                  {isEditMode && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
                        disabled={currentStep === 0}
                        className="text-xs border-2 border-slate-200 text-slate-900 hover:bg-slate-50"
                      >
                        ← Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentStep(Math.min(steps.length - 1, currentStep + 1))}
                        disabled={currentStep === steps.length - 1}
                        className="text-xs border-2 border-slate-200 text-slate-900 hover:bg-slate-50"
                      >
                        Next →
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-6">
                {React.createElement(steps[currentStep]?.component, {
                  data: auditData,
                  updateData
                })}
              </CardContent>
            </Card>

            {currentStep < steps.length - 1 && (
              <ImageUploadSection
                title={`${steps[currentStep]?.title} Documentation`}
                description="Upload photos, documents, or equipment nameplates related to this step"
                images={auditData.step_images?.[steps[currentStep]?.key] || []}
                onImagesChange={(images) => updateData({
                  step_images: {
                    ...auditData.step_images,
                    [steps[currentStep]?.key]: images
                  }
                })}
                maxImages={8}
              />
            )}

            {/* Navigation */}
            <Card className="border border-slate-200 shadow-lg bg-white">
              <CardContent className="p-6">
                <div className="flex justify-between items-center">
                  <Button
                    variant="outline"
                    onClick={goToPreviousStep}
                    disabled={currentStep === 0 || isSubmitting}
                    className="px-6 border-2 border-slate-200 text-slate-900 hover:bg-slate-50"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Previous
                  </Button>

                  <div className="flex items-center gap-4">
                    {isEditMode && currentStep < steps.length - 1 && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setCurrentStep(steps.length - 1)}
                          className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                        >
                          Skip to Review
                        </Button>
                      </div>
                    )}

                    {submitError && (
                      <div className="flex items-start gap-2 text-red-600 max-w-sm">
                        <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span className="text-sm">{submitError}</span>
                      </div>
                    )}

                    {validationErrors[steps[currentStep]?.key]?.length > 0 && (
                      <div className="flex items-center gap-2 text-orange-600">
                        <AlertCircle className="w-4 h-4" />
                        <span className="text-sm">
                          {validationErrors[steps[currentStep]?.key]?.length} issue(s) to resolve
                        </span>
                      </div>
                    )}

                    {currentStep === steps.length - 1 ? (
                      <Button
                        onClick={handleSubmit}
                        disabled={isSubmitting}
                        className="px-6 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <CheckCircle className="w-4 h-4 mr-2" />
                            {isEditMode ? 'Update Audit' : 'Create Audit'}
                          </>
                        )}
                      </Button>
                    ) : (
                      <Button
                        onClick={goToNextStep}
                        disabled={isSubmitting}
                        className="px-6 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white shadow-lg"
                      >
                        Next
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
import { base44 } from './base44Client';

// Entity handles used across the app. Importing from here (instead of the
// legacy "@/entities/*" paths) lets the app build without the Base44
// legacy-import shim being switched on.
export const EnergyAudit = base44.entities.EnergyAudit;
export const MVPlan = base44.entities.MVPlan;
export const FieldData = base44.entities.FieldData;
export const ECMDatabase = base44.entities.ECMDatabase;
export const HVACModel = base44.entities.HVACModel;
export const HVACReferenceMonth = base44.entities.HVACReferenceMonth;
export const LightingModel = base44.entities.LightingModel;
export const ApplianceModel = base44.entities.ApplianceModel;

export const Query = base44.entities.Query;

// auth sdk:
export const User = base44.auth;

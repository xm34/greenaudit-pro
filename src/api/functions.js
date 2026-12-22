import { base44 } from './base44Client';

// Thin wrappers around the backend functions in base44/functions/*.
const fn = (name) => (...args) => base44.functions.invoke(name, ...args);

export const analyzeCodeCompliance = fn('analyzeCodeCompliance');
export const analyzeEnvelope = fn('analyzeEnvelope');
export const analyzeUtilityBill = fn('analyzeUtilityBill');
export const buildEnergyPlusIdf = fn('buildEnergyPlusIdf');
export const calculateBenchmarks = fn('calculateBenchmarks');
export const generateEnergyAuditReport = fn('generateEnergyAuditReport');
export const generateMVReport = fn('generateMVReport');
export const getClimateData = fn('getClimateData');
export const getDegreeDays = fn('getDegreeDays');
export const getEquipmentData = fn('getEquipmentData');
export const getPVWattsData = fn('getPVWattsData');
export const getUtilityRates = fn('getUtilityRates');
export const runAdvancedAnalysis = fn('runAdvancedAnalysis');

/**
 * Energy use intensity (EUI) against published figures. No estimates: a property type
 * without a published figure has none here.
 */
import { energyBaseline } from './savings.js';

export const BENCHMARK_SOURCES = {
  energystar: {
    name: 'ENERGY STAR Portfolio Manager, U.S. Energy Use Intensity by Property Type (August 2024)',
    url: 'https://portfoliomanager.energystar.gov/pdf/reference/US%20National%20Median%20Table.pdf',
    measure: 'median',
  },
  recs: {
    name: 'U.S. EIA, Residential Energy Consumption Survey 2020, table CE1.1',
    url: 'https://www.eia.gov/consumption/residential/data/2020/',
    measure: 'average',
  },
};

// [property type, source EUI, site EUI] in kBtu/ft² a year
const ES = [
  ['Office', 116.4, 52.9],
  ['Medical office', 232.8, 97.7],
  ['Bank branch', 209.9, 88.3],
  ['Retail store', 120.0, 51.4],
  ['Strip mall', 228.8, 103.5],
  ['Enclosed mall', 170.7, 65.7],
  ['Supermarket / grocery store', 444.0, 196.0],
  ['Convenience store with gas station', 883.5, 350.9],
  ['Restaurant', 573.7, 325.6],
  ['Fast food restaurant', 886.4, 402.7],
  ['K-12 school', 104.4, 48.5],
  ['Preschool / daycare', 131.5, 64.8],
  ['College / university', 180.6, 84.3],
  ['Vocational school / adult education', 110.4, 52.4],
  ['Hospital', 426.9, 234.3],
  ['Outpatient surgery / rehabilitation', 138.3, 62.0],
  ['Urgent care / clinic', 145.8, 64.5],
  ['Senior living / residential care', 213.2, 99.0],
  ['Hotel', 146.7, 63.0],
  ['Multifamily housing', 118.1, 59.6],
  ['Residence hall / dormitory', 107.5, 57.9],
  ['Worship facility', 58.4, 30.5],
  ['Library', 143.6, 71.6],
  ['Museum / entertainment', 112.0, 56.2],
  ['Fitness center / recreation', 112.0, 50.8],
  ['Convention center / meeting hall', 109.6, 56.1],
  ['Warehouse / distribution center (not refrigerated)', 52.9, 22.7],
  ['Refrigerated warehouse', 235.6, 84.1],
  ['Self-storage', 47.8, 20.2],
  ['Courthouse', 211.4, 101.2],
  ['Fire / police station', 124.9, 63.5],
  ['Vehicle dealership', 138.2, 71.9],
  ['Repair or personal services', 96.9, 47.9],
  ['Laboratory', 318.2, 115.3],
  ['Mixed use / other', 89.3, 40.1],
];
const HOMES = [
  ['Single-family house, detached', 41.8],
  ['Single-family house, attached', 41.6],
  ['Apartment in a building with 2 to 4 units', 54.7],
  ['Apartment in a building with 5 or more units', 37.2],
  ['Mobile home', 50.5],
];

export const PROPERTY_TYPES = [
  ...ES.map(([name, source, site]) => ({ name, source, site, ref: 'energystar' })),
  ...HOMES.map(([name, site]) => ({ name, source: null, site, ref: 'recs' })),
];

export const propertyType = (name) => PROPERTY_TYPES.find((p) => p.name === name) || null;

const KBTU_PER_KWH = 3.412;
const KBTU_PER_THERM = 100;
// ENERGY STAR source-site ratios, August 2023
const SOURCE_ELECTRICITY = 2.8;
const SOURCE_GAS = 1.05;
const round1 = (v) => Math.round(v * 10) / 10;

/** Site and source EUI from the audit's bills, or null when bills or floor area are missing. */
export function auditEui(audit) {
  const area = parseFloat(audit?.floor_area) || 0;
  const base = energyBaseline(audit);
  if (!(area > 0) || !base.metered) return null;
  const kwh = (base.kwhMetered ? base.kwh : 0) * KBTU_PER_KWH;
  const gas = (base.thermsMetered ? base.therms : 0) * KBTU_PER_THERM;
  return {
    site: round1((kwh + gas) / area),
    source: round1((kwh * SOURCE_ELECTRICITY + gas * SOURCE_GAS) / area),
  };
}

/** Benchmark for an audit: { eui, peer, reference, percent } with percent > 0 meaning more use than the peer figure. */
export function benchmark(audit) {
  const eui = auditEui(audit);
  const peer = propertyType(audit?.benchmarking_data?.building_archetype);
  if (!eui) return null;
  return {
    eui,
    peer,
    reference: peer ? BENCHMARK_SOURCES[peer.ref] : null,
    percent: peer ? Math.round((eui.site / peer.site - 1) * 100) : null,
  };
}

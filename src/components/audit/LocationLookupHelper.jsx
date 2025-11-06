// Location-based data lookup helper for smart pre-filling
export const CLIMATE_ZONES_BY_STATE = {
  'AK': '7', 'AL': '3A', 'AR': '3A', 'AZ': '2B', 'CA': '3B',
  'CO': '5B', 'CT': '5A', 'DC': '4A', 'DE': '4A', 'FL': '2A',
  'GA': '3A', 'HI': '1A', 'IA': '5A', 'ID': '5B', 'IL': '5A',
  'IN': '5A', 'KS': '4A', 'KY': '4A', 'LA': '2A', 'MA': '5A',
  'MD': '4A', 'ME': '6A', 'MI': '5A', 'MN': '6A', 'MO': '4A',
  'MS': '3A', 'MT': '6B', 'NC': '4A', 'ND': '6A', 'NE': '5A',
  'NH': '6A', 'NJ': '4A', 'NM': '4B', 'NV': '3B', 'NY': '5A',
  'OH': '5A', 'OK': '3A', 'OR': '4C', 'PA': '5A', 'RI': '5A',
  'SC': '3A', 'SD': '6A', 'TN': '4A', 'TX': '2B', 'UT': '5B',
  'VA': '4A', 'VT': '6A', 'WA': '4C', 'WI': '6A', 'WV': '4A', 'WY': '6B'
};

export const CODES_BY_STATE = {
  'CA': [
    { code_name: 'CA_Title24_2022', version: '2022', jurisdiction: 'California' },
    { code_name: 'IECC_2021', version: '2021', jurisdiction: 'California' }
  ],
  'NY': [
    { code_name: 'IECC_2021', version: '2021', jurisdiction: 'New York' },
    { code_name: 'ASHRAE_90.1_2019', version: '2019', jurisdiction: 'New York' }
  ],
  'NYC': [
    { code_name: 'NYC_Energy_Code_2020', version: '2020', jurisdiction: 'New York City' }
  ],
  'TX': [
    { code_name: 'IECC_2021', version: '2021', jurisdiction: 'Texas' }
  ],
  'FL': [
    { code_name: 'IECC_2021', version: '2021', jurisdiction: 'Florida' }
  ],
  'NM': [
    { code_name: 'IECC_2021', version: '2021', jurisdiction: 'New Mexico' }
  ],
  // Add more states as needed
  'DEFAULT': [
    { code_name: 'IECC_2021', version: '2021', jurisdiction: '' }
  ]
};

export const UTILITY_RATES_BY_STATE = {
  'AK': { electricity: 0.23, gas: 1.45 },
  'AL': { electricity: 0.12, gas: 1.35 },
  'AR': { electricity: 0.10, gas: 1.20 },
  'AZ': { electricity: 0.13, gas: 1.30 },
  'CA': { electricity: 0.22, gas: 1.40 },
  'CO': { electricity: 0.13, gas: 1.15 },
  'CT': { electricity: 0.21, gas: 1.65 },
  'DC': { electricity: 0.13, gas: 1.50 },
  'DE': { electricity: 0.13, gas: 1.45 },
  'FL': { electricity: 0.12, gas: 1.55 },
  'GA': { electricity: 0.12, gas: 1.30 },
  'HI': { electricity: 0.32, gas: 2.00 },
  'IA': { electricity: 0.11, gas: 1.10 },
  'ID': { electricity: 0.10, gas: 1.05 },
  'IL': { electricity: 0.13, gas: 1.05 },
  'IN': { electricity: 0.13, gas: 1.10 },
  'KS': { electricity: 0.13, gas: 1.10 },
  'KY': { electricity: 0.11, gas: 1.15 },
  'LA': { electricity: 0.10, gas: 1.10 },
  'MA': { electricity: 0.22, gas: 1.70 },
  'MD': { electricity: 0.13, gas: 1.40 },
  'ME': { electricity: 0.16, gas: 1.80 },
  'MI': { electricity: 0.17, gas: 1.15 },
  'MN': { electricity: 0.13, gas: 1.10 },
  'MO': { electricity: 0.11, gas: 1.15 },
  'MS': { electricity: 0.11, gas: 1.25 },
  'MT': { electricity: 0.11, gas: 1.05 },
  'NC': { electricity: 0.12, gas: 1.35 },
  'ND': { electricity: 0.10, gas: 1.00 },
  'NE': { electricity: 0.11, gas: 1.05 },
  'NH': { electricity: 0.20, gas: 1.75 },
  'NJ': { electricity: 0.16, gas: 1.40 },
  'NM': { electricity: 0.13, gas: 1.10 },
  'NV': { electricity: 0.12, gas: 1.25 },
  'NY': { electricity: 0.18, gas: 1.50 },
  'OH': { electricity: 0.13, gas: 1.20 },
  'OK': { electricity: 0.10, gas: 1.05 },
  'OR': { electricity: 0.11, gas: 1.20 },
  'PA': { electricity: 0.14, gas: 1.30 },
  'RI': { electricity: 0.22, gas: 1.65 },
  'SC': { electricity: 0.13, gas: 1.40 },
  'SD': { electricity: 0.11, gas: 1.05 },
  'TN': { electricity: 0.11, gas: 1.25 },
  'TX': { electricity: 0.12, gas: 1.10 },
  'UT': { electricity: 0.11, gas: 1.05 },
  'VA': { electricity: 0.12, gas: 1.35 },
  'VT': { electricity: 0.18, gas: 1.80 },
  'WA': { electricity: 0.10, gas: 1.25 },
  'WI': { electricity: 0.14, gas: 1.15 },
  'WV': { electricity: 0.12, gas: 1.20 },
  'WY': { electricity: 0.11, gas: 1.00 },
  'DEFAULT': { electricity: 0.12, gas: 1.25 }
};

export const getClimateZoneFromState = (state) => {
  const stateCode = state?.toUpperCase().trim();
  return CLIMATE_ZONES_BY_STATE[stateCode] || '4A';
};

export const getSuggestedCodes = (state, city) => {
  const stateCode = state?.toUpperCase().trim();
  const cityLower = city?.toLowerCase().trim();
  
  // Special handling for NYC
  if (cityLower?.includes('new york') && stateCode === 'NY') {
    return CODES_BY_STATE['NYC'] || CODES_BY_STATE['DEFAULT'];
  }
  
  return CODES_BY_STATE[stateCode] || CODES_BY_STATE['DEFAULT'];
};

export const getUtilityRates = (state) => {
  const stateCode = state?.toUpperCase().trim();
  return UTILITY_RATES_BY_STATE[stateCode] || UTILITY_RATES_BY_STATE['DEFAULT'];
};

export const BUILDING_TYPE_DEFAULTS = {
  commercial: {
    occupancy: { hours_per_day: 10, days_per_week: 5, weeks_per_year: 52 },
    lpd: 1.0, // W/ft²
    epd: 1.2, // W/ft²
    people_per_sqft: 0.005
  },
  residential: {
    occupancy: { hours_per_day: 16, days_per_week: 7, weeks_per_year: 52 },
    lpd: 0.7,
    epd: 0.8,
    people_per_sqft: 0.01
  },
  industrial: {
    occupancy: { hours_per_day: 16, days_per_week: 6, weeks_per_year: 52 },
    lpd: 0.8,
    epd: 2.5,
    people_per_sqft: 0.002
  },
  institutional: {
    occupancy: { hours_per_day: 12, days_per_week: 5, weeks_per_year: 52 },
    lpd: 1.1,
    epd: 1.0,
    people_per_sqft: 0.01
  }
};

export const getBuildingDefaults = (buildingType) => {
  return BUILDING_TYPE_DEFAULTS[buildingType] || BUILDING_TYPE_DEFAULTS.commercial;
};
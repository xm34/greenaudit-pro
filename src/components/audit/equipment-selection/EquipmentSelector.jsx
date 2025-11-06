
import React, { useState, useEffect, useCallback } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Search, Filter, Plus, Loader2, Database, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Comprehensive HVAC Equipment Database
const sampleHVACData = [
  // Heat Pumps
  {id: "hvac1", name: "Carrier 25HPA4 Greenspeed Heat Pump", category: "heat_pump", system_type: "heat_pump", fuel_type: "electricity", capacity_btu: 18000, efficiency_rating: "20 SEER / 10 HSPF", typical_age: 0, manufacturer: "Carrier", model: "25HPA4", condition: "excellent"},
  {id: "hvac2", name: "Trane XV20i Variable Speed Heat Pump", category: "heat_pump", system_type: "heat_pump", fuel_type: "electricity", capacity_btu: 36000, efficiency_rating: "22 SEER / 10 HSPF", typical_age: 1, manufacturer: "Trane", model: "XV20i", condition: "excellent"},
  {id: "hvac3", name: "Lennox XP25 Heat Pump", category: "heat_pump", system_type: "heat_pump", fuel_type: "electricity", capacity_btu: 48000, efficiency_rating: "23.5 SEER / 10.2 HSPF", typical_age: 0, manufacturer: "Lennox", model: "XP25", condition: "excellent"},
  {id: "hvac4", name: "York YZV Variable Capacity Heat Pump", category: "heat_pump", system_type: "heat_pump", fuel_type: "electricity", capacity_btu: 60000, efficiency_rating: "19 SEER / 9.5 HSPF", typical_age: 2, manufacturer: "York", model: "YZV", condition: "excellent"},
  {id: "hvac5", name: "Rheem RP20 Prestige Heat Pump", category: "heat_pump", system_type: "heat_pump", fuel_type: "electricity", capacity_btu: 24000, efficiency_rating: "20 SEER / 10 HSPF", typical_age: 1, manufacturer: "Rheem", model: "RP20", condition: "excellent"},
  {id: "hvac6", name: "Goodman GSZC18 Heat Pump", category: "heat_pump", system_type: "heat_pump", fuel_type: "electricity", capacity_btu: 30000, efficiency_rating: "18 SEER / 9.5 HSPF", typical_age: 3, manufacturer: "Goodman", model: "GSZC18", condition: "good"},
  {id: "hvac7", name: "American Standard 4A7A7 Heat Pump", category: "heat_pump", system_type: "heat_pump", fuel_type: "electricity", capacity_btu: 42000, efficiency_rating: "17 SEER / 9.5 HSPF", typical_age: 4, manufacturer: "American Standard", model: "4A7A7", condition: "good"},
  {id: "hvac8", name: "Mitsubishi MUZ-FH Heat Pump", category: "heat_pump", system_type: "heat_pump", fuel_type: "electricity", capacity_btu: 15000, efficiency_rating: "25 SEER / 12 HSPF", typical_age: 1, manufacturer: "Mitsubishi", model: "MUZ-FH", condition: "excellent"},
  {id: "hvac9", name: "Daikin DZ20VC Heat Pump", category: "heat_pump", system_type: "heat_pump", fuel_type: "electricity", capacity_btu: 36000, efficiency_rating: "21 SEER / 10 HSPF", typical_age: 2, manufacturer: "Daikin", model: "DZ20VC", condition: "excellent"},
  {id: "hvac10", name: "Bryant 280ANV Evolution Heat Pump", category: "heat_pump", system_type: "heat_pump", fuel_type: "electricity", capacity_btu: 60000, efficiency_rating: "20.5 SEER / 10 HSPF", typical_age: 1, manufacturer: "Bryant", model: "280ANV", condition: "excellent"},

  // Central Air Conditioners
  {id: "hvac11", name: "Carrier 24VNA9 Infinity AC", category: "central_air", system_type: "central_air", fuel_type: "electricity", capacity_btu: 36000, efficiency_rating: "19 SEER", typical_age: 2, manufacturer: "Carrier", model: "24VNA9", condition: "excellent"},
  {id: "hvac12", name: "Trane XV18 Central Air", category: "central_air", system_type: "central_air", fuel_type: "electricity", capacity_btu: 48000, efficiency_rating: "18 SEER", typical_age: 3, manufacturer: "Trane", model: "XV18", condition: "good"},
  {id: "hvac13", name: "Lennox XC25 Air Conditioner", category: "central_air", system_type: "central_air", fuel_type: "electricity", capacity_btu: 60000, efficiency_rating: "26 SEER", typical_age: 0, manufacturer: "Lennox", model: "XC25", condition: "excellent"},
  {id: "hvac14", name: "York YXV Central Air", category: "central_air", system_type: "central_air", fuel_type: "electricity", capacity_btu: 24000, efficiency_rating: "17 SEER", typical_age: 4, manufacturer: "York", model: "YXV", condition: "good"},
  {id: "hvac15", name: "Rheem RA20 Prestige AC", category: "central_air", system_type: "central_air", fuel_type: "electricity", capacity_btu: 42000, efficiency_rating: "20 SEER", typical_age: 1, manufacturer: "Rheem", model: "RA20", condition: "excellent"},
  {id: "hvac16", name: "Goodman GSX16 Central Air", category: "central_air", system_type: "central_air", fuel_type: "electricity", capacity_btu: 36000, efficiency_rating: "16 SEER", typical_age: 5, manufacturer: "Goodman", model: "GSX16", condition: "good"},
  {id: "hvac17", name: "American Standard 4A7M7 AC", category: "central_air", system_type: "central_air", fuel_type: "electricity", capacity_btu: 48000, efficiency_rating: "17 SEER", typical_age: 3, manufacturer: "American Standard", model: "4A7M7", condition: "good"},
  {id: "hvac18", name: "Coleman AC21B Central Air", category: "central_air", system_type: "central_air", fuel_type: "electricity", capacity_btu: 30000, efficiency_rating: "16 SEER", typical_age: 6, manufacturer: "Coleman", model: "AC21B", condition: "fair"},
  {id: "hvac19", name: "Amana ASX16 Central Air", category: "central_air", system_type: "central_air", fuel_type: "electricity", capacity_btu: 24000, efficiency_rating: "16 SEER", typical_age: 4, manufacturer: "Amana", model: "ASX16", condition: "good"},
  {id: "hvac20", name: "Maytag PSA1BG Central Air", category: "central_air", system_type: "central_air", fuel_type: "electricity", capacity_btu: 36000, efficiency_rating: "14 SEER", typical_age: 8, manufacturer: "Maytag", model: "PSA1BG", condition: "fair"},

  // Gas Furnaces
  {id: "hvac21", name: "Carrier 59MN7A0A3140BA12 Infinity Furnace", category: "furnace", system_type: "furnace", fuel_type: "natural_gas", capacity_btu: 80000, efficiency_rating: "96% AFUE", typical_age: 1, manufacturer: "Carrier", model: "59MN7", condition: "excellent"},
  {id: "hvac22", name: "Trane S9V2B080U3PSAA Furnace", category: "furnace", system_type: "furnace", fuel_type: "natural_gas", capacity_btu: 100000, efficiency_rating: "96% AFUE", typical_age: 2, manufacturer: "Trane", model: "S9V2", condition: "excellent"},
  {id: "hvac23", name: "Lennox SLP99V Variable Speed Furnace", category: "furnace", system_type: "furnace", fuel_type: "natural_gas", capacity_btu: 120000, efficiency_rating: "98.7% AFUE", typical_age: 0, manufacturer: "Lennox", model: "SLP99V", condition: "excellent"},
  {id: "hvac24", name: "York TG9S Gas Furnace", category: "furnace", system_type: "furnace", fuel_type: "natural_gas", capacity_btu: 80000, efficiency_rating: "95% AFUE", typical_age: 3, manufacturer: "York", model: "TG9S", condition: "good"},
  {id: "hvac25", name: "Rheem R96V Prestige Furnace", category: "furnace", system_type: "furnace", fuel_type: "natural_gas", capacity_btu: 100000, efficiency_rating: "96% AFUE", typical_age: 1, manufacturer: "Rheem", model: "R96V", condition: "excellent"},
  {id: "hvac26", name: "Goodman GMVC96 Modulating Furnace", category: "furnace", system_type: "furnace", fuel_type: "natural_gas", capacity_btu: 80000, efficiency_rating: "96% AFUE", typical_age: 2, manufacturer: "Goodman", model: "GMVC96", condition: "excellent"},
  {id: "hvac27", name: "American Standard S9V2 Furnace", category: "furnace", system_type: "furnace", fuel_type: "natural_gas", capacity_btu: 120000, efficiency_rating: "96% AFUE", typical_age: 3, manufacturer: "American Standard", model: "S9V2", condition: "good"},
  {id: "hvac28", name: "Bryant 926T Evolution Furnace", category: "furnace", system_type: "furnace", fuel_type: "natural_gas", capacity_btu: 100000, efficiency_rating: "96.7% AFUE", typical_age: 1, manufacturer: "Bryant", model: "926T", condition: "excellent"},
  {id: "hvac29", name: "Coleman TG9S Gas Furnace", category: "furnace", system_type: "furnace", fuel_type: "natural_gas", capacity_btu: 80000, efficiency_rating: "95% AFUE", typical_age: 4, manufacturer: "Coleman", model: "TG9S", condition: "good"},
  {id: "hvac30", name: "Amana AMVC96 Gas Furnace", category: "furnace", system_type: "furnace", fuel_type: "natural_gas", capacity_btu: 80000, efficiency_rating: "96% AFUE", typical_age: 2, manufacturer: "Amana", model: "AMVC96", condition: "excellent"},

  // Commercial RTUs (Rooftop Units)
  {id: "hvac31", name: "Carrier 48TCED RTU", category: "packaged_unit", system_type: "packaged_unit", fuel_type: "electricity", capacity_btu: 240000, efficiency_rating: "11.2 EER", typical_age: 3, manufacturer: "Carrier", model: "48TCED", condition: "good"},
  {id: "hvac32", name: "Trane Precedent RTU", category: "packaged_unit", system_type: "packaged_unit", fuel_type: "electricity", capacity_btu: 180000, efficiency_rating: "11.0 EER", typical_age: 2, manufacturer: "Trane", model: "WCD", condition: "excellent"},
  {id: "hvac33", name: "Lennox Energence RTU", category: "packaged_unit", system_type: "packaged_unit", fuel_type: "electricity", capacity_btu: 300000, efficiency_rating: "12.1 EER", typical_age: 1, manufacturer: "Lennox", model: "LGH", condition: "excellent"},
  {id: "hvac34", name: "York Predator RTU", category: "packaged_unit", system_type: "packaged_unit", fuel_type: "electricity", capacity_btu: 200000, efficiency_rating: "10.8 EER", typical_age: 4, manufacturer: "York", model: "ZF", condition: "good"},
  {id: "hvac35", name: "Rheem RKPN RTU", category: "packaged_unit", system_type: "packaged_unit", fuel_type: "electricity", capacity_btu: 150000, efficiency_rating: "11.5 EER", typical_age: 2, manufacturer: "Rheem", model: "RKPN", condition: "excellent"},
  {id: "hvac36", name: "Goodman GPG14 RTU", category: "packaged_unit", system_type: "packaged_unit", fuel_type: "electricity", capacity_btu: 120000, efficiency_rating: "10.5 EER", typical_age: 5, manufacturer: "Goodman", model: "GPG14", condition: "good"},
  {id: "hvac37", name: "American Standard Freedom RTU", category: "packaged_unit", system_type: "packaged_unit", fuel_type: "electricity", capacity_btu: 250000, efficiency_rating: "11.3 EER", typical_age: 3, manufacturer: "American Standard", model: "WCD", condition: "good"},
  {id: "hvac38", name: "Daikin Rebel RTU", category: "packaged_unit", system_type: "packaged_unit", fuel_type: "electricity", capacity_btu: 180000, efficiency_rating: "12.0 EER", typical_age: 1, manufacturer: "Daikin", model: "DCG", condition: "excellent"},
  {id: "hvac39", name: "Bryant Carrier RTU", category: "packaged_unit", system_type: "packaged_unit", fuel_type: "electricity", capacity_btu: 210000, efficiency_rating: "11.0 EER", typical_age: 2, manufacturer: "Bryant", model: "580A", condition: "excellent"},
  {id: "hvac40", name: "McQuay Vision RTU", category: "packaged_unit", system_type: "packaged_unit", fuel_type: "electricity", capacity_btu: 300000, efficiency_rating: "10.9 EER", typical_age: 6, manufacturer: "McQuay", model: "WGS", condition: "fair"},

  // VRF Systems
  {id: "hvac41", name: "Mitsubishi City Multi Y-Series", category: "vrf", system_type: "vrf", fuel_type: "electricity", capacity_btu: 360000, efficiency_rating: "19.1 SEER", typical_age: 1, manufacturer: "Mitsubishi", model: "PURY-P360", condition: "excellent"},
  {id: "hvac42", name: "Daikin VRV A-Series", category: "vrf", system_type: "vrf", fuel_type: "electricity", capacity_btu: 240000, efficiency_rating: "20.5 SEER", typical_age: 2, manufacturer: "Daikin", model: "RXS24", condition: "excellent"},
  {id: "hvac43", name: "LG Multi V Water IV", category: "vrf", system_type: "vrf", fuel_type: "electricity", capacity_btu: 480000, efficiency_rating: "18.2 SEER", typical_age: 1, manufacturer: "LG", model: "ARUN480", condition: "excellent"},
  {id: "hvac44", name: "Samsung DVM S Eco", category: "vrf", system_type: "vrf", fuel_type: "electricity", capacity_btu: 200000, efficiency_rating: "19.8 SEER", typical_age: 0, manufacturer: "Samsung", model: "AM200", condition: "excellent"},
  {id: "hvac45", name: "Toshiba Carrier VRF", category: "vrf", system_type: "vrf", fuel_type: "electricity", capacity_btu: 300000, efficiency_rating: "18.5 SEER", typical_age: 3, manufacturer: "Toshiba", model: "MMU-AP", condition: "good"},

  // Chillers
  {id: "hvac46", name: "York YMC2 Magnetic Chiller", category: "chiller", system_type: "chiller", fuel_type: "electricity", capacity_btu: 1200000, efficiency_rating: "0.49 kW/ton", typical_age: 5, manufacturer: "York", model: "YMC2", condition: "good"},
  {id: "hvac47", name: "Trane CenTraVac Chiller", category: "chiller", system_type: "chiller", fuel_type: "electricity", capacity_btu: 2400000, efficiency_rating: "0.45 kW/ton", typical_age: 3, manufacturer: "Trane", model: "CVHE", condition: "excellent"},
  {id: "hvac48", name: "Carrier 19XR Chiller", category: "chiller", system_type: "chiller", fuel_type: "electricity", capacity_btu: 1800000, efficiency_rating: "0.52 kW/ton", typical_age: 4, manufacturer: "Carrier", model: "19XR", condition: "good"},
  {id: "hvac49", name: "Johnson Controls YORK YZ Chiller", category: "chiller", system_type: "chiller", fuel_type: "electricity", capacity_btu: 3000000, efficiency_rating: "0.48 kW/ton", typical_age: 2, manufacturer: "Johnson Controls", model: "YZ", condition: "excellent"},
  {id: "hvac50", name: "Daikin Magnitude Chiller", category: "chiller", system_type: "chiller", fuel_type: "electricity", capacity_btu: 1500000, efficiency_rating: "0.50 kW/ton", typical_age: 1, manufacturer: "Daikin", model: "WME", condition: "excellent"},

  // Boilers
  {id: "hvac51", name: "Weil-McLain EG-75 Gas Boiler", category: "boiler", system_type: "boiler", fuel_type: "natural_gas", capacity_btu: 225000, efficiency_rating: "85% AFUE", typical_age: 8, manufacturer: "Weil-McLain", model: "EG-75", condition: "good"},
  {id: "hvac52", name: "Buderus GB142 Condensing Boiler", category: "boiler", system_type: "boiler", fuel_type: "natural_gas", capacity_btu: 110000, efficiency_rating: "95% AFUE", typical_age: 3, manufacturer: "Buderus", model: "GB142", condition: "excellent"},
  {id: "hvac53", name: "Viessmann Vitodens 200-W Boiler", category: "boiler", system_type: "boiler", fuel_type: "natural_gas", capacity_btu: 150000, efficiency_rating: "95% AFUE", typical_age: 2, manufacturer: "Viessmann", model: "B2HB", condition: "excellent"},
  {id: "hvac54", name: "Burnham Alpine Boiler", category: "boiler", system_type: "boiler", fuel_type: "natural_gas", capacity_btu: 175000, efficiency_rating: "95% AFUE", typical_age: 4, manufacturer: "Burnham", model: "ALP85", condition: "good"},
  {id: "hvac55", name: "Crown Boiler AWR Series", category: "boiler", system_type: "boiler", fuel_type: "natural_gas", capacity_btu: 200000, efficiency_rating: "83% AFUE", typical_age: 12, manufacturer: "Crown", model: "AWR", condition: "fair"}
];

// Comprehensive Lighting Equipment Database
const sampleLightingData = [
  // LED Troffers
  {id: "light1", name: "Philips BBS460 LED Troffer 2x4", category: "office_lighting", fixture_type: "fluorescent_troffer", lamp_type: "led", wattage_per_fixture: 32, typical_hours: 10, manufacturer: "Philips", model: "BBS460"},
  {id: "light2", name: "Lithonia 2GTL4 LED Troffer", category: "office_lighting", fixture_type: "fluorescent_troffer", lamp_type: "led", wattage_per_fixture: 28, typical_hours: 10, manufacturer: "Lithonia", model: "2GTL4"},
  {id: "light3", name: "Cree CR24 LED Troffer", category: "office_lighting", fixture_type: "fluorescent_troffer", lamp_type: "led", wattage_per_fixture: 36, typical_hours: 10, manufacturer: "Cree", model: "CR24"},
  {id: "light4", name: "Cooper Metalux 2STG4 LED", category: "office_lighting", fixture_type: "fluorescent_troffer", lamp_type: "led", wattage_per_fixture: 30, typical_hours: 10, manufacturer: "Cooper", model: "2STG4"},
  {id: "light5", name: "Hubbell Columbia CFL LED", category: "office_lighting", fixture_type: "fluorescent_troffer", lamp_type: "led", wattage_per_fixture: 34, typical_hours: 10, manufacturer: "Hubbell", model: "CFL"},
  {id: "light6", name: "Acuity Lithonia GT4 LED", category: "office_lighting", fixture_type: "fluorescent_troffer", lamp_type: "led", wattage_per_fixture: 29, typical_hours: 10, manufacturer: "Acuity", model: "GT4"},
  {id: "light7", name: "TCP FT2UNI LED Troffer", category: "office_lighting", fixture_type: "fluorescent_troffer", lamp_type: "led", wattage_per_fixture: 25, typical_hours: 10, manufacturer: "TCP", model: "FT2UNI"},
  {id: "light8", name: "GE Lumination LED Panel", category: "office_lighting", fixture_type: "fluorescent_troffer", lamp_type: "led", wattage_per_fixture: 38, typical_hours: 10, manufacturer: "GE", model: "LUM"},
  {id: "light9", name: "Osram Sylvania LEDVANCE", category: "office_lighting", fixture_type: "fluorescent_troffer", lamp_type: "led", wattage_per_fixture: 31, typical_hours: 10, manufacturer: "Osram", model: "LEDVANCE"},
  {id: "light10", name: "RAB Lighting PANEL2X4", category: "office_lighting", fixture_type: "fluorescent_troffer", lamp_type: "led", wattage_per_fixture: 33, typical_hours: 10, manufacturer: "RAB", model: "PANEL2X4"},

  // High Bay LED
  {id: "light11", name: "Cree CPY250 LED High Bay", category: "industrial_lighting", fixture_type: "high_bay", lamp_type: "led", wattage_per_fixture: 150, typical_hours: 12, manufacturer: "Cree", model: "CPY250"},
  {id: "light12", name: "Philips BY121P LED High Bay", category: "industrial_lighting", fixture_type: "high_bay", lamp_type: "led", wattage_per_fixture: 200, typical_hours: 12, manufacturer: "Philips", model: "BY121P"},
  {id: "light13", name: "Lithonia JEBL LED High Bay", category: "industrial_lighting", fixture_type: "high_bay", lamp_type: "led", wattage_per_fixture: 100, typical_hours: 12, manufacturer: "Lithonia", model: "JEBL"},
  {id: "light14", name: "Cooper Fail-Safe FSHB LED", category: "industrial_lighting", fixture_type: "high_bay", lamp_type: "led", wattage_per_fixture: 120, typical_hours: 12, manufacturer: "Cooper", model: "FSHB"},
  {id: "light15", name: "Hubbell Spaulding HBLED", category: "industrial_lighting", fixture_type: "high_bay", lamp_type: "led", wattage_per_fixture: 180, typical_hours: 12, manufacturer: "Hubbell", model: "HBLED"},
  {id: "light16", name: "GE Albeo LED High Bay", category: "industrial_lighting", fixture_type: "high_bay", lamp_type: "led", wattage_per_fixture: 250, typical_hours: 12, manufacturer: "GE", model: "ABHB"},
  {id: "light17", name: "TCP UFO LED High Bay", category: "industrial_lighting", fixture_type: "high_bay", lamp_type: "led", wattage_per_fixture: 160, typical_hours: 12, manufacturer: "TCP", model: "UFO"},
  {id: "light18", name: "MaxLite BayMAX LED", category: "industrial_lighting", fixture_type: "high_bay", lamp_type: "led", wattage_per_fixture: 140, typical_hours: 12, manufacturer: "MaxLite", model: "BayMAX"},
  {id: "light19", name: "Keystone KT-LED95HID", category: "industrial_lighting", fixture_type: "high_bay", lamp_type: "led", wattage_per_fixture: 95, typical_hours: 12, manufacturer: "Keystone", model: "KT-LED95HID"},
  {id: "light20", name: "RAB Lighting BAYLED", category: "industrial_lighting", fixture_type: "high_bay", lamp_type: "led", wattage_per_fixture: 200, typical_hours: 12, manufacturer: "RAB", model: "BAYLED"},

  // Recessed LED
  {id: "light21", name: "Halo RL6 LED Recessed", category: "residential_lighting", fixture_type: "recessed", lamp_type: "led", wattage_per_fixture: 15, typical_hours: 6, manufacturer: "Halo", model: "RL6"},
  {id: "light22", name: "Lithonia WF6 LED Recessed", category: "residential_lighting", fixture_type: "recessed", lamp_type: "led", wattage_per_fixture: 12, typical_hours: 6, manufacturer: "Lithonia", model: "WF6"},
  {id: "light23", name: "Cree CR6 LED Recessed", category: "residential_lighting", fixture_type: "recessed", lamp_type: "led", wattage_per_fixture: 18, typical_hours: 6, manufacturer: "Cree", model: "CR6"},
  {id: "light24", name: "Philips Hue White Recessed", category: "residential_lighting", fixture_type: "recessed", lamp_type: "led", wattage_per_fixture: 9, typical_hours: 6, manufacturer: "Philips", model: "HUE"},
  {id: "light25", name: "Cooper Metalux 2RLD", category: "residential_lighting", fixture_type: "recessed", lamp_type: "led", wattage_per_fixture: 20, typical_hours: 6, manufacturer: "Cooper", model: "2RLD"},
  {id: "light26", name: "Juno IC1LED Recessed", category: "residential_lighting", fixture_type: "recessed", lamp_type: "led", wattage_per_fixture: 14, typical_hours: 6, manufacturer: "Juno", model: "IC1LED"},
  {id: "light27", name: "Progress Lighting P8069", category: "residential_lighting", fixture_type: "recessed", lamp_type: "led", wattage_per_fixture: 11, typical_hours: 6, manufacturer: "Progress", model: "P8069"},
  {id: "light28", name: "Sea Gull 14601S LED", category: "residential_lighting", fixture_type: "recessed", lamp_type: "led", wattage_per_fixture: 16, typical_hours: 6, manufacturer: "Sea Gull", model: "14601S"},
  {id: "light29", name: "Kichler 43845 LED Recessed", category: "residential_lighting", fixture_type: "recessed", lamp_type: "led", wattage_per_fixture: 13, typical_hours: 6, manufacturer: "Kichler", model: "43845"},
  {id: "light30", name: "WAC Lighting R4RD1L", category: "residential_lighting", fixture_type: "recessed", lamp_type: "led", wattage_per_fixture: 10, typical_hours: 6, manufacturer: "WAC", model: "R4RD1L"},

  // Emergency/Exit Lighting
  {id: "light31", name: "Hubbell EVEUGWEI Exit Sign", category: "emergency_lighting", fixture_type: "exit_sign", lamp_type: "led", wattage_per_fixture: 5, typical_hours: 24, manufacturer: "Hubbell", model: "EVEUGWEI"},
  {id: "light32", name: "Lithonia ECR LED Exit", category: "emergency_lighting", fixture_type: "exit_sign", lamp_type: "led", wattage_per_fixture: 3, typical_hours: 24, manufacturer: "Lithonia", model: "ECR"},
  {id: "light33", name: "Cooper Sure-Lites CX7", category: "emergency_lighting", fixture_type: "exit_sign", lamp_type: "led", wattage_per_fixture: 4, typical_hours: 24, manufacturer: "Cooper", model: "CX7"},
  {id: "light34", name: "Philips Chloride EXL LED", category: "emergency_lighting", fixture_type: "exit_sign", lamp_type: "led", wattage_per_fixture: 6, typical_hours: 24, manufacturer: "Philips", model: "EXL"},
  {id: "light35", name: "Acuity LQM S W 3 G", category: "emergency_lighting", fixture_type: "exit_sign", lamp_type: "led", wattage_per_fixture: 2, typical_hours: 24, manufacturer: "Acuity", model: "LQM"},
  {id: "light36", name: "GE Tetra PowerBrite", category: "emergency_lighting", fixture_type: "exit_sign", lamp_type: "led", wattage_per_fixture: 7, typical_hours: 24, manufacturer: "GE", model: "PowerBrite"},
  {id: "light37", name: "RAB EXODUS3 LED Exit", category: "emergency_lighting", fixture_type: "exit_sign", lamp_type: "led", wattage_per_fixture: 4, typical_hours: 24, manufacturer: "RAB", model: "EXODUS3"},
  {id: "light38", name: "TCP 20775 LED Exit Sign", category: "emergency_lighting", fixture_type: "exit_sign", lamp_type: "led", wattage_per_fixture: 5, typical_hours: 24, manufacturer: "TCP", model: "20775"},
  {id: "light39", name: "Dual-Lite LTURBO LED", category: "emergency_lighting", fixture_type: "exit_sign", lamp_type: "led", wattage_per_fixture: 8, typical_hours: 24, manufacturer: "Dual-Lite", model: "LTURBO"},
  {id: "light40", name: "Isolite ISOGLQ LED Exit", category: "emergency_lighting", fixture_type: "exit_sign", lamp_type: "led", wattage_per_fixture: 3, typical_hours: 24, manufacturer: "Isolite", model: "ISOGLQ"},

  // Exterior Lighting
  {id: "light41", name: "RAB WP2MH175 Wall Pack", category: "exterior_lighting", fixture_type: "exterior", lamp_type: "hid_metal_halide", wattage_per_fixture: 175, typical_hours: 12, manufacturer: "RAB", model: "WP2MH175"},
  {id: "light42", name: "Lithonia TWR2 LED Wall Pack", category: "exterior_lighting", fixture_type: "exterior", lamp_type: "led", wattage_per_fixture: 50, typical_hours: 12, manufacturer: "Lithonia", model: "TWR2"},
  {id: "light43", name: "Cooper Crosstour LED", category: "exterior_lighting", fixture_type: "exterior", lamp_type: "led", wattage_per_fixture: 80, typical_hours: 12, manufacturer: "Cooper", model: "Crosstour"},
  {id: "light44", name: "Hubbell Outdoor MHS LED", category: "exterior_lighting", fixture_type: "exterior", lamp_type: "led", wattage_per_fixture: 100, typical_hours: 12, manufacturer: "Hubbell", model: "MHS"},
  {id: "light45", name: "Cree Edge LED Area Light", category: "exterior_lighting", fixture_type: "exterior", lamp_type: "led", wattage_per_fixture: 120, typical_hours: 12, manufacturer: "Cree", model: "Edge"},
  {id: "light46", name: "Philips Gardco Indy LED", category: "exterior_lighting", fixture_type: "exterior", lamp_type: "led", wattage_per_fixture: 150, typical_hours: 12, manufacturer: "Philips", model: "Indy"},
  {id: "light47", name: "GE Evolve LED Roadway", category: "exterior_lighting", fixture_type: "exterior", lamp_type: "led", wattage_per_fixture: 200, typical_hours: 12, manufacturer: "GE", model: "Evolve"},
  {id: "light48", name: "Acuity Holophane ONYX", category: "exterior_lighting", fixture_type: "exterior", lamp_type: "led", wattage_per_fixture: 90, typical_hours: 12, manufacturer: "Acuity", model: "ONYX"},
  {id: "light49", name: "TCP LED14E26D50K", category: "exterior_lighting", fixture_type: "exterior", lamp_type: "led", wattage_per_fixture: 14, typical_hours: 12, manufacturer: "TCP", model: "LED14E26D50K"},
  {id: "light50", name: "MaxLite MPP Series LED", category: "exterior_lighting", fixture_type: "exterior", lamp_type: "led", wattage_per_fixture: 75, typical_hours: 12, manufacturer: "MaxLite", model: "MPP"},

  // Fluorescent Legacy
  {id: "light51", name: "Lithonia SB232 T8 Strip", category: "utility_lighting", fixture_type: "fluorescent_troffer", lamp_type: "fluorescent_t8", wattage_per_fixture: 64, typical_hours: 8, manufacturer: "Lithonia", model: "SB232"},
  {id: "light52", name: "Cooper Metalux ST232", category: "utility_lighting", fixture_type: "fluorescent_troffer", lamp_type: "fluorescent_t8", wattage_per_fixture: 58, typical_hours: 8, manufacturer: "Cooper", model: "ST232"},
  {id: "light53", name: "Hubbell Columbia CSX232", category: "utility_lighting", fixture_type: "fluorescent_troffer", lamp_type: "fluorescent_t8", wattage_per_fixture: 60, typical_hours: 8, manufacturer: "Hubbell", model: "CSX232"},
  {id: "light54", name: "Progress Lighting P7264", category: "utility_lighting", fixture_type: "fluorescent_troffer", lamp_type: "fluorescent_t12", wattage_per_fixture: 80, typical_hours: 8, manufacturer: "Progress", model: "P7264"},
  {id: "light55", name: "Sea Gull 4114402 T12", category: "utility_lighting", fixture_type: "fluorescent_troffer", lamp_type: "fluorescent_t12", wattage_per_fixture: 75, typical_hours: 8, manufacturer: "Sea Gull", model: "4114402"}
];

// Comprehensive Appliance/Equipment Database
const sampleApplianceData = [
  // Office Equipment
  {id: "app1", name: "Dell OptiPlex 7090 Desktop", category: "office_equipment", type: "Desktop Computer", power_rating_watts: 150, typical_hours: 8, energy_star_rated: true, phantom_load_watts: 5, manufacturer: "Dell"},
  {id: "app2", name: "HP EliteDesk 800 G8 Desktop", category: "office_equipment", type: "Desktop Computer", power_rating_watts: 135, typical_hours: 8, energy_star_rated: true, phantom_load_watts: 4, manufacturer: "HP"},
  {id: "app3", name: "Lenovo ThinkCentre M90q Desktop", category: "office_equipment", type: "Desktop Computer", power_rating_watts: 125, typical_hours: 8, energy_star_rated: true, phantom_load_watts: 3, manufacturer: "Lenovo"},
  {id: "app4", name: "Apple iMac 24-inch", category: "office_equipment", type: "Desktop Computer", power_rating_watts: 143, typical_hours: 8, energy_star_rated: true, phantom_load_watts: 2, manufacturer: "Apple"},
  {id: "app5", name: "ASUS ExpertCenter D5 Mini", category: "office_equipment", type: "Desktop Computer", power_rating_watts: 90, typical_hours: 8, energy_star_rated: true, phantom_load_watts: 3, manufacturer: "ASUS"},
  {id: "app6", name: "Dell UltraSharp U2723QE Monitor", category: "office_equipment", type: "Monitor", power_rating_watts: 45, typical_hours: 8, energy_star_rated: true, phantom_load_watts: 1, manufacturer: "Dell"},
  {id: "app7", name: "HP Z27k G3 4K Monitor", category: "office_equipment", type: "Monitor", power_rating_watts: 50, typical_hours: 8, energy_star_rated: true, phantom_load_watts: 1, manufacturer: "HP"},
  {id: "app8", name: "LG 27UP850-W Monitor", category: "office_equipment", type: "Monitor", power_rating_watts: 42, typical_hours: 8, energy_star_rated: true, phantom_load_watts: 0.5, manufacturer: "LG"},
  {id: "app9", name: "Samsung M7 Smart Monitor", category: "office_equipment", type: "Monitor", power_rating_watts: 95, typical_hours: 8, energy_star_rated: false, phantom_load_watts: 2, manufacturer: "Samsung"},
  {id: "app10", name: "ASUS ProArt PA278CV Monitor", category: "office_equipment", type: "Monitor", power_rating_watts: 38, typical_hours: 8, energy_star_rated: true, phantom_load_watts: 0.8, manufacturer: "ASUS"},
  {id: "app11", name: "Canon imageRUNNER ADVANCE DX C5870i", category: "office_equipment", type: "Copier/Printer", power_rating_watts: 1800, typical_hours: 4, energy_star_rated: true, phantom_load_watts: 25, manufacturer: "Canon"},
  {id: "app12", name: "Xerox AltaLink C8070", category: "office_equipment", type: "Copier/Printer", power_rating_watts: 2200, typical_hours: 4, energy_star_rated: true, phantom_load_watts: 30, manufacturer: "Xerox"},
  {id: "app13", name: "HP Color LaserJet Enterprise MFP M776dn", category: "office_equipment", type: "Copier/Printer", power_rating_watts: 1500, typical_hours: 4, energy_star_rated: true, phantom_load_watts: 20, manufacturer: "HP"},
  {id: "app14", name: "Ricoh MP C3004ex", category: "office_equipment", type: "Copier/Printer", power_rating_watts: 1600, typical_hours: 4, energy_star_rated: true, phantom_load_watts: 22, manufacturer: "Ricoh"},
  {id: "app15", name: "Konica Minolta bizhub C459", category: "office_equipment", type: "Copier/Printer", power_rating_watts: 1900, typical_hours: 4, energy_star_rated: true, phantom_load_watts: 28, manufacturer: "Konica Minolta"},

  // Kitchen Equipment
  {id: "app16", name: "Whirlpool WRX735SDHZ Refrigerator", category: "kitchen", type: "Refrigerator", power_rating_watts: 400, typical_hours: 24, energy_star_rated: true, phantom_load_watts: 0, manufacturer: "Whirlpool"},
  {id: "app17", name: "GE Profile PFE28KYNFS Refrigerator", category: "kitchen", type: "Refrigerator", power_rating_watts: 450, typical_hours: 24, energy_star_rated: true, phantom_load_watts: 0, manufacturer: "GE"},
  {id: "app18", name: "Samsung RF23M8070SR Refrigerator", category: "kitchen", type: "Refrigerator", power_rating_watts: 420, typical_hours: 24, energy_star_rated: true, phantom_load_watts: 0, manufacturer: "Samsung"},
  {id: "app19", name: "LG LRFVS3006S Refrigerator", category: "kitchen", type: "Refrigerator", power_rating_watts: 380, typical_hours: 24, energy_star_rated: true, phantom_load_watts: 0, manufacturer: "LG"},
  {id: "app20", name: "KitchenAid KRFC704FPS Refrigerator", category: "kitchen", type: "Refrigerator", power_rating_watts: 460, typical_hours: 24, energy_star_rated: true, phantom_load_watts: 0, manufacturer: "KitchenAid"},
  {id: "app21", name: "Bosch B36CL80ENS Refrigerator", category: "kitchen", type: "Refrigerator", power_rating_watts: 350, typical_hours: 24, energy_star_rated: true, phantom_load_watts: 0, manufacturer: "Bosch"},
  {id: "app22", name: "Frigidaire FFTR1821TS Refrigerator", category: "kitchen", type: "Refrigerator", power_rating_watts: 300, typical_hours: 24, energy_star_rated: true, phantom_load_watts: 0, manufacturer: "Frigidaire"},
  {id: "app23", name: "Maytag MRT711SMFZ Refrigerator", category: "kitchen", type: "Refrigerator", power_rating_watts: 390, typical_hours: 24, energy_star_rated: true, phantom_load_watts: 0, manufacturer: "Maytag"},
  {id: "app24", name: "Electrolux EI23BC82SS Refrigerator", category: "kitchen", type: "Refrigerator", power_rating_watts: 440, typical_hours: 24, energy_star_rated: true, phantom_load_watts: 0, manufacturer: "Electrolux"},
  {id: "app25", name: "Sub-Zero BI36UFDID Refrigerator", category: "kitchen", type: "Refrigerator", power_rating_watts: 500, typical_hours: 24, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "Sub-Zero"},
  {id: "app26", name: "GE Profile PTS9000SNSS Dishwasher", category: "kitchen", type: "Dishwasher", power_rating_watts: 1800, typical_hours: 1, energy_star_rated: true, phantom_load_watts: 2, manufacturer: "GE"},
  {id: "app27", name: "Bosch SHPM78Z54N Dishwasher", category: "kitchen", type: "Dishwasher", power_rating_watts: 1600, typical_hours: 1, energy_star_rated: true, phantom_load_watts: 1, manufacturer: "Bosch"},
  {id: "app28", name: "KitchenAid KDTM404KPS Dishwasher", category: "kitchen", type: "Dishwasher", power_rating_watts: 1900, typical_hours: 1, energy_star_rated: true, phantom_load_watts: 2, manufacturer: "KitchenAid"},
  {id: "app29", name: "Whirlpool WDT750SAKZ Dishwasher", category: "kitchen", type: "Dishwasher", power_rating_watts: 1700, typical_hours: 1, energy_star_rated: true, phantom_load_watts: 1, manufacturer: "Whirlpool"},
  {id: "app30", name: "Miele G7566SCVi Dishwasher", category: "kitchen", type: "Dishwasher", power_rating_watts: 2100, typical_hours: 1, energy_star_rated: true, phantom_load_watts: 3, manufacturer: "Miele"},

  // Motors and Pumps
  {id: "app31", name: "ABB M3BP Variable Speed Motor", category: "motors", type: "AC Motor", power_rating_watts: 1500, typical_hours: 16, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "ABB"},
  {id: "app32", name: "Siemens 1LE1 Premium Motor", category: "motors", type: "AC Motor", power_rating_watts: 2200, typical_hours: 16, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "Siemens"},
  {id: "app33", name: "WEG W22 High Efficiency Motor", category: "motors", type: "AC Motor", power_rating_watts: 3700, typical_hours: 16, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "WEG"},
  {id: "app34", name: "Baldor-Reliance Super-E Motor", category: "motors", type: "AC Motor", power_rating_watts: 1100, typical_hours: 16, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "Baldor"},
  {id: "app35", name: "Teco Westinghouse MAX-E1 Motor", category: "motors", type: "AC Motor", power_rating_watts: 5500, typical_hours: 16, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "Teco"},
  {id: "app36", name: "Grundfos CR Multistage Pump", category: "pumps", type: "Centrifugal Pump", power_rating_watts: 3000, typical_hours: 12, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "Grundfos"},
  {id: "app37", name: "ITT Goulds 3298 Pump", category: "pumps", type: "Centrifugal Pump", power_rating_watts: 7500, typical_hours: 12, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "ITT Goulds"},
  {id: "app38", name: "Flowserve ANSI Process Pump", category: "pumps", type: "Centrifugal Pump", power_rating_watts: 11000, typical_hours: 12, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "Flowserve"},
  {id: "app39", name: "Sulzer AHLSTAR Pump", category: "pumps", type: "Centrifugal Pump", power_rating_watts: 4400, typical_hours: 12, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "Sulzer"},
  {id: "app40", name: "KSB Etabloc Pump", category: "pumps", type: "Centrifugal Pump", power_rating_watts: 2200, typical_hours: 12, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "KSB"},

  // Compressors
  {id: "app41", name: "Atlas Copco GA VSD+ Compressor", category: "compressors", type: "Air Compressor", power_rating_watts: 22000, typical_hours: 8, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "Atlas Copco"},
  {id: "app42", name: "Ingersoll Rand R-Series Compressor", category: "compressors", type: "Air Compressor", power_rating_watts: 30000, typical_hours: 8, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "Ingersoll Rand"},
  {id: "app43", name: "Kaeser SX Series Compressor", category: "compressors", type: "Air Compressor", power_rating_watts: 37000, typical_hours: 8, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "Kaeser"},
  {id: "app44", name: "Sullair ShopTek Compressor", category: "compressors", type: "Air Compressor", power_rating_watts: 15000, typical_hours: 8, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "Sullair"},
  {id: "app45", name: "Gardner Denver VSM Series", category: "compressors", type: "Air Compressor", power_rating_watts: 45000, typical_hours: 8, energy_star_rated: false, phantom_load_watts: 0, manufacturer: "Gardner Denver"},

  // Laundry Equipment
  {id: "app46", name: "Speed Queen SFNNCRSP113TW01 Washer", category: "laundry", type: "Washing Machine", power_rating_watts: 2200, typical_hours: 2, energy_star_rated: false, phantom_load_watts: 3, manufacturer: "Speed Queen"},
  {id: "app47", name: "Electrolux W5180H Washer", category: "laundry", type: "Washing Machine", power_rating_watts: 1800, typical_hours: 2, energy_star_rated: true, phantom_load_watts: 2, manufacturer: "Electrolux"},
  {id: "app48", name: "Milnor PBW Washer", category: "laundry", type: "Washing Machine", power_rating_watts: 5500, typical_hours: 2, energy_star_rated: false, phantom_load_watts: 5, manufacturer: "Milnor"},
  {id: "app49", name: "Continental Girbau E-Series", category: "laundry", type: "Washing Machine", power_rating_watts: 3300, typical_hours: 2, energy_star_rated: false, phantom_load_watts: 4, manufacturer: "Continental Girbau"},
  {id: "app50", name: "Huebsch HX Series Dryer", category: "laundry", type: "Dryer", power_rating_watts: 15000, typical_hours: 1.5, energy_star_rated: false, phantom_load_watts: 8, manufacturer: "Huebsch"},

  // Manufacturing Equipment
  {id: "app51", name: "Haas VF-2SS CNC Machine", category: "manufacturing", type: "CNC Machine", power_rating_watts: 11000, typical_hours: 16, energy_star_rated: false, phantom_load_watts: 200, manufacturer: "Haas"},
  {id: "app52", name: "Mazak INTEGREX i-400", category: "manufacturing", type: "CNC Machine", power_rating_watts: 25000, typical_hours: 16, energy_star_rated: false, phantom_load_watts: 500, manufacturer: "Mazak"},
  {id: "app53", name: "DMG MORI NTX 2000", category: "manufacturing", type: "CNC Machine", power_rating_watts: 35000, typical_hours: 16, energy_star_rated: false, phantom_load_watts: 750, manufacturer: "DMG MORI"},
  {id: "app54", name: "Okuma GENOS M560-V", category: "manufacturing", type: "CNC Machine", power_rating_watts: 18000, typical_hours: 16, energy_star_rated: false, phantom_load_watts: 300, manufacturer: "Okuma"},
  {id: "app55", name: "Doosan Puma 2100SY Lathe", category: "manufacturing", type: "CNC Machine", power_rating_watts: 22000, typical_hours: 16, energy_star_rated: false, phantom_load_watts: 400, manufacturer: "Doosan"}
];

export default function EquipmentSelector({ 
  title, 
  entity,
  onSelect, 
  onManualAdd
}) {
  const [allItems, setAllItems] = useState([]);
  const [filteredItems, setFilteredItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const getSampleData = useCallback(() => {
    if (title.toLowerCase().includes('hvac')) {
      return sampleHVACData;
    } else if (title.toLowerCase().includes('lighting')) {
      return sampleLightingData;
    } else if (title.toLowerCase().includes('equipment') || title.toLowerCase().includes('appliance')) {
      return sampleApplianceData;
    }
    return [];
  }, [title]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Try to load from database first
      let data = [];
      if (entity) {
        try {
          data = await entity.list();
        } catch (e) {
          console.log("Database empty or error, using sample data");
        }
      }
      
      // If no database data, use hardcoded sample data
      if (!data || data.length === 0) {
        data = getSampleData();
      }
      
      setAllItems(data);
      const uniqueCategories = [...new Set(data.map(item => item.category).filter(Boolean))];
      setCategories(uniqueCategories);
      
    } catch (e) {
      console.error(`Error loading data:`, e);
      setError(`Failed to load data. Using sample data.`);
      // Fallback to sample data
      const data = getSampleData();
      setAllItems(data);
      const uniqueCategories = [...new Set(data.map(item => item.category).filter(Boolean))];
      setCategories(uniqueCategories);
    } finally {
      setIsLoading(false);
    }
  }, [entity, getSampleData]);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, loadData]);

  useEffect(() => {
    let itemsToFilter = [...allItems];
    
    if (selectedCategory !== 'all') {
      itemsToFilter = itemsToFilter.filter(item => item.category === selectedCategory);
    }

    if (searchTerm) {
      const lowerSearchTerm = searchTerm.toLowerCase();
      itemsToFilter = itemsToFilter.filter(item => 
        (item.name && item.name.toLowerCase().includes(lowerSearchTerm)) ||
        (item.manufacturer && item.manufacturer.toLowerCase().includes(lowerSearchTerm)) ||
        (item.model && item.model.toLowerCase().includes(lowerSearchTerm))
      );
    }
    
    setFilteredItems(itemsToFilter);
  }, [searchTerm, selectedCategory, allItems]);

  const handleSelectItem = (item) => {
    onSelect(item);
    setIsOpen(false);
  };

  if (!isOpen) {
    return (
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className="flex-grow">
              <h4 className="text-lg font-semibold text-blue-800 mb-1">Equipment Database</h4>
              <p className="text-blue-700">Select from our comprehensive database of equipment specifications.</p>
            </div>
            <div className="flex-shrink-0 flex gap-2">
              <Button 
                variant="outline" 
                onClick={() => setIsOpen(true)}
                className="border-blue-300 text-blue-700 hover:bg-blue-100"
              >
                <Database className="w-4 h-4 mr-2" />
                Select from Database
              </Button>
              <Button 
                onClick={onManualAdd}
                className="bg-blue-600 hover:bg-blue-700"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Custom
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-white border-2 border-blue-200 shadow-lg">
      <CardHeader className="border-b border-blue-100 bg-blue-50/50">
        <div className="flex justify-between items-center">
          <CardTitle className="text-blue-800">{title} Database</CardTitle>
          <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)}>
            <XCircle className="w-6 h-6 text-gray-500 hover:text-gray-700" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row gap-4 mb-4">
          <div className="relative flex-grow">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <Input
              placeholder="Search equipment..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-white"
            />
          </div>
          
          <div className="flex items-center gap-2 min-w-[200px]">
            <Filter className="w-4 h-4 text-gray-500" />
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="bg-white">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map(category => (
                  <SelectItem key={category} value={category}>
                    {category.charAt(0).toUpperCase() + category.slice(1).replace('_', ' ')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        
        <div className="mt-4 border-t border-gray-200 pt-4 min-h-[250px]">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
              <span className="ml-2 text-gray-600">Loading equipment...</span>
            </div>
          ) : error ? (
            <div className="text-center py-8 text-orange-600">
              <p className="font-semibold">Warning: {error}</p>
              <p className="text-sm mt-1">Showing sample data for demonstration.</p>
            </div>
          ) : filteredItems.length > 0 ? (
            <div className="grid gap-3 max-h-[400px] overflow-y-auto">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleSelectItem(item)}
                  className="p-4 border border-gray-200 rounded-lg hover:border-blue-300 hover:bg-blue-50 cursor-pointer transition-all duration-200"
                >
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-semibold text-gray-900">{item.name}</h4>
                    <Badge variant="outline" className="text-xs">
                      {item.category?.replace('_', ' ')}
                    </Badge>
                  </div>
                  <div className="text-sm text-gray-600 space-y-1">
                    {item.manufacturer && (
                      <p><span className="font-medium">Manufacturer:</span> {item.manufacturer}</p>
                    )}
                    {item.model && (
                      <p><span className="font-medium">Model:</span> {item.model}</p>
                    )}
                    {item.efficiency_rating && (
                      <p><span className="font-medium">Efficiency:</span> {item.efficiency_rating}</p>
                    )}
                    {item.wattage_per_fixture && (
                      <p><span className="font-medium">Wattage:</span> {item.wattage_per_fixture}W</p>
                    )}
                    {item.capacity_btu && (
                      <p><span className="font-medium">Capacity:</span> {item.capacity_btu.toLocaleString()} BTU/hr</p>
                    )}
                    {item.power_rating_watts && (
                      <p><span className="font-medium">Power:</span> {item.power_rating_watts}W</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <p className="font-semibold">No equipment found.</p>
              <p className="text-sm mt-1">Try adjusting your search or filter criteria.</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

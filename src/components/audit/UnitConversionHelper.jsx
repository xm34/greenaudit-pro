import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Calculator, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

// Unit conversion utilities
export const conversions = {
  // Area
  sqft_to_sqm: (ft2) => ft2 * 0.092903,
  sqm_to_sqft: (m2) => m2 / 0.092903,
  
  // Temperature
  f_to_c: (f) => (f - 32) * 5/9,
  c_to_f: (c) => (c * 9/5) + 32,
  
  // Energy
  btu_to_kwh: (btu) => btu / 3412.14,
  kwh_to_btu: (kwh) => kwh * 3412.14,
  tons_to_btu: (tons) => tons * 12000,
  btu_to_tons: (btu) => btu / 12000,
  kw_to_tons: (kw) => kw * 0.284345,
  tons_to_kw: (tons) => tons / 0.284345,
  
  // R-value / U-value
  r_to_u: (r) => r > 0 ? 1 / r : 0,
  u_to_r: (u) => u > 0 ? 1 / u : 0,
  
  // Insulation (IP to SI)
  r_ip_to_rsi: (r_ip) => r_ip * 0.1761,
  rsi_to_r_ip: (rsi) => rsi / 0.1761,
  
  // Air flow
  cfm_to_lps: (cfm) => cfm * 0.471947,
  lps_to_cfm: (lps) => lps / 0.471947,
  
  // Power
  hp_to_kw: (hp) => hp * 0.7457,
  kw_to_hp: (kw) => kw / 0.7457
};

export const formatNumber = (value, decimals = 2) => {
  if (typeof value !== 'number' || isNaN(value)) return '0';
  return value.toFixed(decimals);
};

// Quick conversion widget component
export default function UnitConversionHelper() {
  const [activeConversion, setActiveConversion] = useState('tons_to_btu');
  const [inputValue, setInputValue] = useState('');
  const [result, setResult] = useState('');

  const conversionOptions = [
    { id: 'tons_to_btu', label: 'Tons → BTU/hr', fn: conversions.tons_to_btu, from: 'Tons', to: 'BTU/hr' },
    { id: 'btu_to_tons', label: 'BTU/hr → Tons', fn: conversions.btu_to_tons, from: 'BTU/hr', to: 'Tons' },
    { id: 'sqft_to_sqm', label: 'ft² → m²', fn: conversions.sqft_to_sqm, from: 'ft²', to: 'm²' },
    { id: 'sqm_to_sqft', label: 'm² → ft²', fn: conversions.sqm_to_sqft, from: 'm²', to: 'ft²' },
    { id: 'f_to_c', label: '°F → °C', fn: conversions.f_to_c, from: '°F', to: '°C' },
    { id: 'c_to_f', label: '°C → °F', fn: conversions.c_to_f, from: '°C', to: '°F' },
    { id: 'r_to_u', label: 'R-value → U-value', fn: conversions.r_to_u, from: 'R', to: 'U' },
    { id: 'kw_to_hp', label: 'kW → HP', fn: conversions.kw_to_hp, from: 'kW', to: 'HP' }
  ];

  const handleConvert = () => {
    const val = parseFloat(inputValue);
    if (isNaN(val)) {
      setResult('Invalid input');
      return;
    }
    const option = conversionOptions.find(opt => opt.id === activeConversion);
    if (option) {
      const converted = option.fn(val);
      setResult(formatNumber(converted, 2));
    }
  };

  const currentOption = conversionOptions.find(opt => opt.id === activeConversion);

  return (
    <Card className="bg-blue-50 border-blue-200">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-4">
          <Calculator className="w-5 h-5 text-blue-600" />
          <h4 className="font-semibold text-blue-900">Unit Converter</h4>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
          {conversionOptions.map(option => (
            <Button
              key={option.id}
              variant={activeConversion === option.id ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setActiveConversion(option.id);
                setResult('');
              }}
              className="text-xs"
            >
              {option.label}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex-1">
            <Label className="text-xs text-gray-600">{currentOption?.from}</Label>
            <Input
              type="number"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleConvert()}
              placeholder="Enter value"
              className="bg-white"
            />
          </div>
          
          <ArrowRight className="w-5 h-5 text-gray-400 mt-5" />
          
          <div className="flex-1">
            <Label className="text-xs text-gray-600">{currentOption?.to}</Label>
            <div className="px-3 py-2 bg-white border rounded-md font-medium text-green-700">
              {result || '—'}
            </div>
          </div>
          
          <Button onClick={handleConvert} className="mt-5" size="sm">
            Convert
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Badge variant="outline" className="text-xs">1 Ton = 12,000 BTU/hr</Badge>
          <Badge variant="outline" className="text-xs">1 ft² = 0.0929 m²</Badge>
          <Badge variant="outline" className="text-xs">1 HP = 0.746 kW</Badge>
        </div>
      </CardContent>
    </Card>
  );
}
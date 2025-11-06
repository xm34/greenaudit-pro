
import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, FileCheck, AlertTriangle, Info, Sparkles } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { getSuggestedCodes } from './LocationLookupHelper';

const CODE_OPTIONS = [
  { value: 'IECC_2021', label: 'IECC 2021 - International Energy Conservation Code 2021' },
  { value: 'IECC_2018', label: 'IECC 2018 - International Energy Conservation Code 2018' },
  { value: 'IECC_2015', label: 'IECC 2015 - International Energy Conservation Code 2015' },
  { value: 'ASHRAE_90.1_2019', label: 'ASHRAE 90.1-2019 - Energy Standard for Buildings' },
  { value: 'ASHRAE_90.1_2016', label: 'ASHRAE 90.1-2016 - Energy Standard for Buildings' },
  { value: 'ASHRAE_90.1_2013', label: 'ASHRAE 90.1-2013 - Energy Standard for Buildings' },
  { value: 'CA_Title24_2022', label: 'California Title 24 2022' },
  { value: 'CA_Title24_2019', label: 'California Title 24 2019' },
  { value: 'NYC_Energy_Code_2020', label: 'NYC Energy Conservation Code 2020' },
  { value: 'CUSTOM', label: 'Custom / Local Code' }
];

export default function BuildingCodeComplianceStep({ data, updateData }) {
  const codes = data.code_compliance?.applicable_codes || [];
  
  const addCode = () => {
    const newCode = {
      code_name: 'IECC_2021',
      version: '2021',
      jurisdiction: data.location?.state || '',
      notes: ''
    };
    
    updateData({
      code_compliance: {
        ...data.code_compliance,
        applicable_codes: [...codes, newCode]
      }
    });
  };

  const removeCode = (index) => {
    const updatedCodes = codes.filter((_, i) => i !== index);
    updateData({
      code_compliance: {
        ...data.code_compliance,
        applicable_codes: updatedCodes
      }
    });
  };

  const updateCode = (index, field, value) => {
    const updatedCodes = codes.map((code, i) => {
      if (i === index) {
        return { ...code, [field]: value };
      }
      return code;
    });
    
    updateData({
      code_compliance: {
        ...data.code_compliance,
        applicable_codes: updatedCodes
      }
    });
  };

  // NEW: Auto-suggest codes based on location
  const applySuggestedCodes = () => {
    const state = data.location?.state;
    const city = data.location?.city;
    
    if (!state) {
      alert('Please enter the building state in Building Details first');
      return;
    }

    const suggestedCodes = getSuggestedCodes(state, city);
    
    // Merge with existing codes, avoiding duplicates
    const existingCodeNames = codes.map(c => c.code_name);
    const newCodes = suggestedCodes.filter(sc => !existingCodeNames.includes(sc.code_name));
    
    if (newCodes.length === 0) {
      alert('All suggested codes for this location are already added or no new suggestions found.');
      return;
    }

    updateData({
      code_compliance: {
        ...data.code_compliance,
        applicable_codes: [...codes, ...newCodes]
      }
    });
  };


  return (
    <div className="space-y-6">
      <Alert className="border-blue-200 bg-blue-50">
        <Info className="h-4 w-4 text-blue-600" />
        <AlertDescription>
          <strong>Building Code Compliance Analysis</strong>
          <p className="mt-2 text-sm">
            Select the building energy codes that apply to this project. The system will analyze your audit data
            against these codes, identify non-compliance issues, and recommend specific ECMs to meet requirements.
          </p>
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle className="flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-green-600" />
              Applicable Building Codes
            </CardTitle>
            <div className="flex gap-2">
              {data.location?.state && (
                <Button 
                  onClick={applySuggestedCodes} 
                  variant="outline" 
                  size="sm"
                  className="gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  Suggest Codes for {data.location.state}
                </Button>
              )}
              <Button onClick={addCode} variant="outline" size="sm">
                <Plus className="w-4 h-4 mr-2" />
                Add Code
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {codes.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
              <FileCheck className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Codes Selected</h3>
              <p className="text-gray-500 mb-4">
                Add applicable building energy codes to enable compliance analysis
              </p>
              <Button onClick={addCode} variant="outline">
                <Plus className="w-4 h-4 mr-2" />
                Add First Code
              </Button>
            </div>
          ) : (
            codes.map((code, index) => (
              <Card key={index} className="bg-gray-50">
                <CardContent className="pt-6 space-y-4">
                  <div className="flex justify-between items-start">
                    <Badge variant="outline" className="text-sm">
                      Code {index + 1}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeCode(index)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Building Code</Label>
                      <Select
                        value={code.code_name}
                        onValueChange={(value) => updateCode(index, 'code_name', value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select code" />
                        </SelectTrigger>
                        <SelectContent>
                          {CODE_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {code.code_name === 'CUSTOM' && (
                      <div className="space-y-2">
                        <Label>Custom Code Name</Label>
                        <Input
                          value={code.custom_name || ''}
                          onChange={(e) => updateCode(index, 'custom_name', e.target.value)}
                          placeholder="Enter custom code name"
                        />
                      </div>
                    )}

                    <div className="space-y-2">
                      <Label>Version / Edition</Label>
                      <Input
                        value={code.version || ''}
                        onChange={(e) => updateCode(index, 'version', e.target.value)}
                        placeholder="e.g., 2021, 2019"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Jurisdiction</Label>
                      <Input
                        value={code.jurisdiction || ''}
                        onChange={(e) => updateCode(index, 'jurisdiction', e.target.value)}
                        placeholder="State, city, or local jurisdiction"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Notes (Optional)</Label>
                    <Textarea
                      value={code.notes || ''}
                      onChange={(e) => updateCode(index, 'notes', e.target.value)}
                      placeholder="Any specific requirements, amendments, or notes about this code..."
                      rows={2}
                    />
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </CardContent>
      </Card>

      {codes.length > 0 && (
        <Alert className="border-green-200 bg-green-50">
          <FileCheck className="h-4 w-4 text-green-600" />
          <AlertDescription>
            <strong>{codes.length} {codes.length === 1 ? 'code' : 'codes'} selected</strong>
            <p className="mt-1 text-sm">
              After completing the audit, you can run a compliance analysis in the Analysis & Recommendations tab
              to identify gaps and receive targeted recommendations.
            </p>
          </AlertDescription>
        </Alert>
      )}

      <Alert className="border-yellow-200 bg-yellow-50">
        <AlertTriangle className="h-4 w-4 text-yellow-600" />
        <AlertDescription>
          <strong>Important Note</strong>
          <p className="mt-1 text-sm">
            This analysis provides general guidance based on common code requirements. Always consult with local
            authorities, licensed engineers, and code officials for official compliance determinations. This tool
            does not replace professional code compliance review.
          </p>
        </AlertDescription>
      </Alert>
    </div>
  );
}

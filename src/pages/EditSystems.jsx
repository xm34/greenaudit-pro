import React, { useState, useEffect } from "react";
import { EnergyAudit } from "@/entities/EnergyAudit";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  ArrowLeft, 
  Save,
  Thermometer,
  Lightbulb,
  Settings,
  Layers
} from "lucide-react";

import HVACSystemsStep from "../components/audit/HVACSystemsStep";
import LightingSystemsStep from "../components/audit/LightingSystemsStep";
import BuildingEnvelopeStep from "../components/audit/BuildingEnvelopeStep";
import EquipmentAppliancesStep from "../components/audit/EquipmentAppliancesStep";

export default function EditSystems() {
  const navigate = useNavigate();
  const [audit, setAudit] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadAudit();
  }, []);

  const loadAudit = async () => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const auditId = urlParams.get('id');
      
      if (auditId) {
        const auditData = await EnergyAudit.list();
        const foundAudit = auditData.find(a => a.id === auditId);
        setAudit(foundAudit);
      }
    } catch (error) {
      console.error("Error loading audit:", error);
    }
    setIsLoading(false);
  };

  const updateData = (data) => {
    setAudit(prev => ({ ...prev, ...data }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await EnergyAudit.update(audit.id, audit);
      navigate(createPageUrl(`AuditDetails?id=${audit.id}`));
    } catch (error) {
      console.error("Error updating audit:", error);
    }
    setIsSaving(false);
  };

  if (isLoading) {
    return <div className="p-6">Loading systems data...</div>;
  }

  if (!audit) {
    return <div className="p-6">Audit not found</div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-green-50 p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="icon"
              onClick={() => navigate(createPageUrl(`AuditDetails?id=${audit.id}`))}
              className="hover:bg-green-50"
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Edit Building Systems</h1>
              <p className="text-gray-600">{audit.project_name} - {audit.building_name}</p>
            </div>
          </div>
          <Button 
            onClick={handleSave}
            disabled={isSaving}
            className="bg-green-600 hover:bg-green-700"
          >
            <Save className="w-4 h-4 mr-2" />
            {isSaving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>

        {/* Tabs for Different Systems */}
        <Card className="bg-white/90 backdrop-blur-sm shadow-lg">
          <CardContent className="p-6">
            <Tabs defaultValue="hvac" className="space-y-6">
              <TabsList className="grid grid-cols-4 w-full">
                <TabsTrigger value="hvac" className="flex items-center gap-2">
                  <Thermometer className="w-4 h-4" />
                  HVAC
                </TabsTrigger>
                <TabsTrigger value="lighting" className="flex items-center gap-2">
                  <Lightbulb className="w-4 h-4" />
                  Lighting
                </TabsTrigger>
                <TabsTrigger value="envelope" className="flex items-center gap-2">
                  <Layers className="w-4 h-4" />
                  Envelope
                </TabsTrigger>
                <TabsTrigger value="equipment" className="flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  Equipment
                </TabsTrigger>
              </TabsList>

              <TabsContent value="hvac">
                <HVACSystemsStep data={audit} updateData={updateData} />
              </TabsContent>

              <TabsContent value="lighting">
                <LightingSystemsStep data={audit} updateData={updateData} />
              </TabsContent>

              <TabsContent value="envelope">
                <BuildingEnvelopeStep data={audit} updateData={updateData} />
              </TabsContent>

              <TabsContent value="equipment">
                <EquipmentAppliancesStep data={audit} updateData={updateData} />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowLeft,
  Camera,
  CheckSquare,
  Mic,
  QrCode,
  MapPin,
  Save,
  Upload,
  Wifi,
  WifiOff
} from "lucide-react";

import PhotoCaptureTab from "../components/field/PhotoCaptureTab";
import ChecklistTab from "../components/field/ChecklistTab";
import VoiceNotesTab from "../components/field/VoiceNotesTab";
import QRScannerTab from "../components/field/QRScannerTab";
import MeasurementsTab from "../components/field/MeasurementsTab";

export default function FieldDataCollection() {
  const navigate = useNavigate();
  const [audits, setAudits] = useState([]);
  const [selectedAuditId, setSelectedAuditId] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [fieldData, setFieldData] = useState({
    photos: [],
    voice_notes: [],
    checklist_items: [],
    equipment_scans: [],
    measurements: []
  });

  useEffect(() => {
    loadAudits();
    getCurrentLocation();

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const loadAudits = async () => {
    try {
      const data = await base44.entities.EnergyAudit.list("-created_date", 50);
      setAudits(data);
    } catch (error) {
      console.error("Error loading audits:", error);
    }
  };

  const getCurrentLocation = () => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setCurrentLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy
          });
        },
        (error) => {
          console.error("Error getting location:", error);
        }
      );
    }
  };

  const updateFieldData = (key, value) => {
    setFieldData(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleSave = async () => {
    if (!selectedAuditId) {
      alert("Please select an audit project first");
      return;
    }

    setIsSaving(true);
    try {
      const dataToSave = {
        audit_id: selectedAuditId,
        session_date: new Date().toISOString(),
        location: currentLocation,
        ...fieldData,
        status: isOnline ? "synced" : "in_progress"
      };

      await base44.entities.FieldData.create(dataToSave);
      alert("Field data saved successfully!");
      
      setFieldData({
        photos: [],
        voice_notes: [],
        checklist_items: [],
        equipment_scans: [],
        measurements: []
      });
    } catch (error) {
      console.error("Error saving field data:", error);
      alert("Error saving field data. Data stored locally.");
      localStorage.setItem('fieldData_' + Date.now(), JSON.stringify(fieldData));
    }
    setIsSaving(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="icon"
              onClick={() => navigate(createPageUrl("Dashboard"))}
              className="md:hidden"
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Field Data Collection</h1>
              <p className="text-slate-600 text-sm md:text-base">Mobile-optimized auditing tools</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Badge variant={isOnline ? "default" : "secondary"} className="flex items-center gap-1">
              {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {isOnline ? "Online" : "Offline"}
            </Badge>
            <Button
              onClick={handleSave}
              disabled={isSaving || !selectedAuditId}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <Save className="w-4 h-4 mr-2" />
              Save Session
            </Button>
          </div>
        </div>

        {/* Project Selection */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
              <div className="flex-1 w-full">
                <label className="text-sm font-medium text-slate-900 mb-2 block">
                  Select Audit Project
                </label>
                <select
                  value={selectedAuditId || ""}
                  onChange={(e) => setSelectedAuditId(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  <option value="">Choose a project...</option>
                  {audits.map(audit => (
                    <option key={audit.id} value={audit.id}>
                      {audit.project_name} - {audit.building_name}
                    </option>
                  ))}
                </select>
              </div>
              
              {currentLocation && (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <MapPin className="w-4 h-4 text-green-600" />
                  <span>GPS: {currentLocation.latitude.toFixed(4)}, {currentLocation.longitude.toFixed(4)}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Main Tabs */}
        <Card>
          <CardContent className="p-0">
            <Tabs defaultValue="photos" className="w-full">
              <TabsList className="w-full grid grid-cols-5 rounded-none border-b">
                <TabsTrigger value="photos" className="flex flex-col md:flex-row items-center gap-1 py-3">
                  <Camera className="w-4 h-4" />
                  <span className="text-xs md:text-sm">Photos</span>
                  {fieldData.photos.length > 0 && (
                    <Badge variant="secondary" className="ml-1">{fieldData.photos.length}</Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="checklist" className="flex flex-col md:flex-row items-center gap-1 py-3">
                  <CheckSquare className="w-4 h-4" />
                  <span className="text-xs md:text-sm">Checklist</span>
                </TabsTrigger>
                <TabsTrigger value="voice" className="flex flex-col md:flex-row items-center gap-1 py-3">
                  <Mic className="w-4 h-4" />
                  <span className="text-xs md:text-sm">Voice</span>
                  {fieldData.voice_notes.length > 0 && (
                    <Badge variant="secondary" className="ml-1">{fieldData.voice_notes.length}</Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="qr" className="flex flex-col md:flex-row items-center gap-1 py-3">
                  <QrCode className="w-4 h-4" />
                  <span className="text-xs md:text-sm">QR Scan</span>
                </TabsTrigger>
                <TabsTrigger value="measurements" className="flex flex-col md:flex-row items-center gap-1 py-3">
                  <MapPin className="w-4 h-4" />
                  <span className="text-xs md:text-sm">Measure</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="photos" className="p-4">
                <PhotoCaptureTab
                  photos={fieldData.photos}
                  onPhotosChange={(photos) => updateFieldData('photos', photos)}
                  currentLocation={currentLocation}
                />
              </TabsContent>

              <TabsContent value="checklist" className="p-4">
                <ChecklistTab
                  items={fieldData.checklist_items}
                  onItemsChange={(items) => updateFieldData('checklist_items', items)}
                  selectedAudit={audits.find(a => a.id === selectedAuditId)}
                />
              </TabsContent>

              <TabsContent value="voice" className="p-4">
                <VoiceNotesTab
                  notes={fieldData.voice_notes}
                  onNotesChange={(notes) => updateFieldData('voice_notes', notes)}
                />
              </TabsContent>

              <TabsContent value="qr" className="p-4">
                <QRScannerTab
                  scans={fieldData.equipment_scans}
                  onScansChange={(scans) => updateFieldData('equipment_scans', scans)}
                />
              </TabsContent>

              <TabsContent value="measurements" className="p-4">
                <MeasurementsTab
                  measurements={fieldData.measurements}
                  onMeasurementsChange={(measurements) => updateFieldData('measurements', measurements)}
                  currentLocation={currentLocation}
                />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
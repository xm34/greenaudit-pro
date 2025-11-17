import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { QrCode, Plus, Trash2, Download } from "lucide-react";
import QRCode from "qrcode";

export default function QRScannerTab({ scans, onScansChange }) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [newEquipment, setNewEquipment] = useState({
    equipment_type: "",
    manufacturer: "",
    model: "",
    serial: "",
    notes: ""
  });

  const generateQRCode = async () => {
    if (!newEquipment.equipment_type) {
      alert("Please enter equipment type");
      return;
    }

    setIsGenerating(true);
    try {
      const qrData = JSON.stringify({
        type: newEquipment.equipment_type,
        manufacturer: newEquipment.manufacturer,
        model: newEquipment.model,
        serial: newEquipment.serial,
        id: Date.now().toString()
      });

      const qrCodeDataUrl = await QRCode.toDataURL(qrData, {
        width: 300,
        margin: 2
      });

      const newScan = {
        qr_code: qrData,
        qr_image: qrCodeDataUrl,
        equipment_type: newEquipment.equipment_type,
        manufacturer: newEquipment.manufacturer,
        model: newEquipment.model,
        serial: newEquipment.serial,
        notes: newEquipment.notes,
        photo_url: ""
      };

      onScansChange([...scans, newScan]);
      
      setNewEquipment({
        equipment_type: "",
        manufacturer: "",
        model: "",
        serial: "",
        notes: ""
      });
    } catch (error) {
      console.error("Error generating QR code:", error);
      alert("Error generating QR code");
    }
    setIsGenerating(false);
  };

  const downloadQRCode = (qrImage, equipmentType) => {
    const link = document.createElement('a');
    link.download = `QR_${equipmentType}_${Date.now()}.png`;
    link.href = qrImage;
    link.click();
  };

  const deleteScan = (index) => {
    onScansChange(scans.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-6">
      {/* QR Code Generator */}
      <Card className="p-6 bg-gradient-to-br from-indigo-50 to-purple-50 border-2 border-indigo-200">
        <h3 className="font-semibold text-slate-900 mb-4">Generate Equipment QR Code</h3>
        
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-slate-900">Equipment Type *</Label>
              <Input
                value={newEquipment.equipment_type}
                onChange={(e) => setNewEquipment({...newEquipment, equipment_type: e.target.value})}
                placeholder="e.g., Rooftop Unit, Chiller"
                className="bg-white"
              />
            </div>

            <div>
              <Label className="text-slate-900">Manufacturer</Label>
              <Input
                value={newEquipment.manufacturer}
                onChange={(e) => setNewEquipment({...newEquipment, manufacturer: e.target.value})}
                placeholder="e.g., Carrier, Trane"
                className="bg-white"
              />
            </div>

            <div>
              <Label className="text-slate-900">Model Number</Label>
              <Input
                value={newEquipment.model}
                onChange={(e) => setNewEquipment({...newEquipment, model: e.target.value})}
                placeholder="Model #"
                className="bg-white"
              />
            </div>

            <div>
              <Label className="text-slate-900">Serial Number</Label>
              <Input
                value={newEquipment.serial}
                onChange={(e) => setNewEquipment({...newEquipment, serial: e.target.value})}
                placeholder="Serial #"
                className="bg-white"
              />
            </div>
          </div>

          <div>
            <Label className="text-slate-900">Notes</Label>
            <Textarea
              value={newEquipment.notes}
              onChange={(e) => setNewEquipment({...newEquipment, notes: e.target.value})}
              placeholder="Location, condition, observations..."
              className="bg-white"
              rows={2}
            />
          </div>

          <Button
            onClick={generateQRCode}
            disabled={isGenerating || !newEquipment.equipment_type}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            <QrCode className="w-4 h-4 mr-2" />
            Generate QR Code
          </Button>
        </div>
      </Card>

      {/* Scanned/Generated Equipment */}
      <div className="space-y-3">
        <h3 className="font-semibold text-slate-900">Equipment Registry ({scans.length})</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {scans.map((scan, index) => (
            <Card key={index} className="p-4">
              <div className="flex gap-4">
                {/* QR Code Image */}
                {scan.qr_image && (
                  <div className="flex-shrink-0">
                    <img
                      src={scan.qr_image}
                      alt="QR Code"
                      className="w-24 h-24 border-2 border-slate-200 rounded"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full mt-2"
                      onClick={() => downloadQRCode(scan.qr_image, scan.equipment_type)}
                    >
                      <Download className="w-3 h-3 mr-1" />
                      Download
                    </Button>
                  </div>
                )}

                {/* Equipment Details */}
                <div className="flex-1 space-y-2">
                  <div className="flex items-start justify-between">
                    <h4 className="font-semibold text-slate-900">{scan.equipment_type}</h4>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteScan(index)}
                      className="text-red-600 hover:text-red-700 -mt-2 -mr-2"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  {scan.manufacturer && (
                    <p className="text-sm text-slate-600">
                      <span className="font-medium">Mfg:</span> {scan.manufacturer}
                    </p>
                  )}

                  {scan.model && (
                    <p className="text-sm text-slate-600">
                      <span className="font-medium">Model:</span> {scan.model}
                    </p>
                  )}

                  {scan.serial && (
                    <p className="text-sm text-slate-600">
                      <span className="font-medium">Serial:</span> {scan.serial}
                    </p>
                  )}

                  {scan.notes && (
                    <p className="text-xs text-slate-500 mt-2 italic">{scan.notes}</p>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {scans.length === 0 && (
        <div className="text-center p-8 bg-slate-50 border-2 border-dashed border-slate-300 rounded-lg">
          <QrCode className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <p className="text-slate-600">No equipment registered yet</p>
          <p className="text-sm text-slate-500">Generate QR codes to track equipment</p>
        </div>
      )}
    </div>
  );
}
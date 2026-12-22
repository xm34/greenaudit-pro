import React, { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Camera, Upload, X, Tag, MapPin } from "lucide-react";
import { base44 } from "@/api/base44Client";
import NameplateReader from "../NameplateReader";

export default function PhotoCaptureTab({ photos, onPhotosChange, onEquipment, currentLocation }) {
  const [isUploading, setIsUploading] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const handleFileUpload = async (event, isCamera = false) => {
    const files = Array.from(event.target.files);
    if (files.length === 0) return;

    setIsUploading(true);
    try {
      const uploadedPhotos = await Promise.all(
        files.map(async (file) => {
          const { file_url } = await base44.integrations.Core.UploadFile({ file });
          
          return {
            url: file_url,
            thumbnail_url: file_url,
            timestamp: new Date().toISOString(),
            equipment_tag: "",
            category: "general",
            annotations: [],
            gps_location: currentLocation ? {
              lat: currentLocation.latitude,
              lon: currentLocation.longitude
            } : null
          };
        })
      );

      onPhotosChange([...photos, ...uploadedPhotos]);
    } catch (error) {
      console.error("Error uploading photos:", error);
      alert("Error uploading photos");
    }
    setIsUploading(false);
  };

  const updatePhoto = (index, updates) => {
    const updated = [...photos];
    updated[index] = { ...updated[index], ...updates };
    onPhotosChange(updated);
  };

  const deletePhoto = (index) => {
    onPhotosChange(photos.filter((_, i) => i !== index));
    if (selectedPhoto === index) setSelectedPhoto(null);
  };

  return (
    <div className="space-y-6">
      {/* Upload Controls */}
      <div className="flex flex-col sm:flex-row gap-4">
        <Button
          onClick={() => cameraInputRef.current?.click()}
          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
          disabled={isUploading}
        >
          <Camera className="w-4 h-4 mr-2" />
          Take Photo
        </Button>
        <Button
          onClick={() => fileInputRef.current?.click()}
          variant="outline"
          className="flex-1"
          disabled={isUploading}
        >
          <Upload className="w-4 h-4 mr-2" />
          Upload Photos
        </Button>
      </div>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFileUpload(e, true)}
        multiple
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileUpload}
        multiple
      />

      {isUploading && (
        <div className="text-center p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-blue-700">Uploading photos...</p>
        </div>
      )}

      {/* Photo Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {photos.map((photo, index) => (
          <div key={index} className="relative group">
            <div className="aspect-square rounded-lg overflow-hidden border-2 border-slate-200">
              <img
                src={photo.url}
                alt={`Photo ${index + 1}`}
                className="w-full h-full object-cover cursor-pointer hover:opacity-90"
                onClick={() => setSelectedPhoto(index)}
              />
            </div>
            
            <Button
              size="icon"
              variant="destructive"
              className="absolute top-2 right-2 w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={() => deletePhoto(index)}
            >
              <X className="w-3 h-3" />
            </Button>

            {photo.category && (
              <div className="absolute bottom-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
                {photo.category}
              </div>
            )}

            {photo.gps_location && (
              <MapPin className="absolute bottom-2 right-2 w-4 h-4 text-green-400" />
            )}
          </div>
        ))}
      </div>

      {/* Photo Details Editor */}
      {selectedPhoto !== null && photos[selectedPhoto] && (
        <div className="border-2 border-blue-200 rounded-lg p-4 bg-blue-50">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-900">Photo Details</h3>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedPhoto(null)}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          <div className="space-y-4">
            <div className="aspect-video rounded-lg overflow-hidden border border-slate-300">
              <img
                src={photos[selectedPhoto].url}
                alt="Selected"
                className="w-full h-full object-contain bg-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-slate-900">Category</Label>
                <Select
                  value={photos[selectedPhoto].category}
                  onValueChange={(value) => updatePhoto(selectedPhoto, { category: value })}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="hvac">HVAC</SelectItem>
                    <SelectItem value="lighting">Lighting</SelectItem>
                    <SelectItem value="envelope">Envelope</SelectItem>
                    <SelectItem value="equipment">Equipment</SelectItem>
                    <SelectItem value="nameplate">Nameplate</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-slate-900">Equipment Tag</Label>
                <div className="relative">
                  <Tag className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    value={photos[selectedPhoto].equipment_tag || ""}
                    onChange={(e) => updatePhoto(selectedPhoto, { equipment_tag: e.target.value })}
                    placeholder="e.g., HVAC-01, Light-A3"
                    className="pl-10 bg-white"
                  />
                </div>
              </div>
            </div>

            <div>
              <NameplateReader
                key={photos[selectedPhoto].url}
                photoUrl={photos[selectedPhoto].url}
                label="Read nameplate"
                onRead={(n, url) => {
                  onEquipment({ ...n, equipment_type: n.equipment_type || "Equipment", equipment_tag: photos[selectedPhoto].equipment_tag || "", notes: "", photo_url: url, timestamp: new Date().toISOString() });
                }}
              />
              <p className="text-xs text-slate-600 mt-1">Adds what it reads to the Equipment tab, where you can check it.</p>
            </div>

            {photos[selectedPhoto].gps_location && (
              <div className="text-sm text-slate-600 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-green-600" />
                Location: {photos[selectedPhoto].gps_location.lat.toFixed(6)}, {photos[selectedPhoto].gps_location.lon.toFixed(6)}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
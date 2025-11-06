import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UploadFile, ExtractDataFromUploadedFile } from "@/integrations/Core";
import { CloudUpload, FileCheck, AlertCircle } from "lucide-react";

export default function WeatherFileUpload({ onWeatherData }) {
  const [isUploading, setIsUploading] = useState(false);
  const [weatherData, setWeatherData] = useState(null);
  const [error, setError] = useState('');

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Check file type
    if (!file.name.toLowerCase().endsWith('.epw') && !file.name.toLowerCase().endsWith('.csv')) {
      setError('Please upload a .epw weather file or CSV file with weather data');
      return;
    }

    setIsUploading(true);
    setError('');

    try {
      // Upload the file
      const uploadResult = await UploadFile({ file });
      
      if (file.name.toLowerCase().endsWith('.epw')) {
        // For EPW files, we'll extract key data points
        const extractResult = await ExtractDataFromUploadedFile({
          file_url: uploadResult.file_url,
          json_schema: {
            type: "object",
            properties: {
              location: { type: "string" },
              latitude: { type: "number" },
              longitude: { type: "number" },
              elevation: { type: "number" },
              time_zone: { type: "number" },
              heating_degree_days: { type: "number" },
              cooling_degree_days: { type: "number" },
              average_temperature: { type: "number" },
              peak_temperature: { type: "number" }
            }
          }
        });

        if (extractResult.status === 'success') {
          setWeatherData(extractResult.output);
          onWeatherData(extractResult.output);
        } else {
          setError('Could not process weather file: ' + extractResult.details);
        }
      }
    } catch (error) {
      console.error('Weather file upload error:', error);
      setError('Failed to process weather file');
    }
    
    setIsUploading(false);
  };

  return (
    <Card className="bg-sky-50 border-sky-200">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sky-800">
          <CloudUpload className="w-5 h-5" />
          Weather Data (Optional)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-gray-600">
          Upload a weather file (.epw) for more accurate energy calculations based on local climate conditions.
        </p>
        
        <div className="space-y-2">
          <Input
            type="file"
            accept=".epw,.csv"
            onChange={handleFileUpload}
            disabled={isUploading}
            className="bg-white"
          />
          {isUploading && (
            <p className="text-sm text-blue-600">Processing weather file...</p>
          )}
          {error && (
            <div className="flex items-center gap-2 text-red-600">
              <AlertCircle className="w-4 h-4" />
              <p className="text-sm">{error}</p>
            </div>
          )}
        </div>

        {weatherData && (
          <div className="p-4 bg-white rounded-lg border border-sky-300">
            <div className="flex items-center gap-2 mb-3">
              <FileCheck className="w-4 h-4 text-green-600" />
              <span className="font-semibold text-green-800">Weather Data Loaded</span>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-600">Location:</p>
                <p className="font-medium">{weatherData.location || 'Unknown'}</p>
              </div>
              <div>
                <p className="text-gray-600">Avg Temperature:</p>
                <p className="font-medium">{weatherData.average_temperature?.toFixed(1) || 'N/A'}°F</p>
              </div>
              <div>
                <p className="text-gray-600">Heating Degree Days:</p>
                <p className="font-medium">{weatherData.heating_degree_days?.toFixed(0) || 'N/A'}</p>
              </div>
              <div>
                <p className="text-gray-600">Cooling Degree Days:</p>
                <p className="font-medium">{weatherData.cooling_degree_days?.toFixed(0) || 'N/A'}</p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
import React, { useState, useEffect } from "react";
import { buildEnergyPlusIdf } from "@/functions/buildEnergyPlusIdf"; // Keep buildEnergyPlusIdf for explicit IDF generation
import { runSimulation } from "./EnergySimulationEngine"; // Frontend simulation engine
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Download,
  Copy,
  FileCode,
  Play,
  Loader2,
  CheckCircle,
  AlertCircle,
  BarChart3,
  Building2,
  Info,
  ExternalLink,
  FileText
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UploadPrivateFile } from "@/integrations/Core";
import { Switch } from "@/components/ui/switch";
import HourlyAnalysisViewer from "./HourlyAnalysisViewer"; // NEW: Import HourlyAnalysisViewer
import PeakDayChart from "./charts/PeakDayChart";
import MonthlyEnergyChart from "./charts/MonthlyEnergyChart";
import MonthlyLoadsTempChart from "./charts/MonthlyLoadsTempChart";

export default function EnergyPlusExportTab({ audit }) {
  const [idfContent, setIdfContent] = useState("");
  const [copied, setCopied] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationResults, setSimulationResults] = useState(null);
  const [simulationError, setSimulationError] = useState('');
  const [simulationProgress, setSimulationProgress] = useState(0);
  const [epMatch, setEpMatch] = useState(true);
  // simulationMeta is no longer needed as we are not dealing with Pollination Cloud manual submission or external run URLs directly here.
  // const [simulationMeta, setSimulationMeta] = useState(null); 
  const [weatherUrl, setWeatherUrl] = useState(
    // Default to a reliable NM EPW (Albuquerque) to avoid 404s
    "https://energyplus-weather.s3.amazonaws.com/north_and_central_america_wmo_region_4/USA/NM/USA_NM_Albuquerque.Intl.AP.723650_TMY3/USA_NM_Albuquerque.Intl.AP.723650_TMY3.epw"
  );
  const [weatherFile, setWeatherFile] = useState({ uri: "", name: "" });

  // If audit location indicates Las Cruces, NM, ensure default EPW is set unless a file is uploaded
  useEffect(() => {
    // Prefer Las Cruces intent, but keep the URL to a working EPW
    const lasCrucesLikely = "https://energyplus-weather.s3.amazonaws.com/north_and_central_america_wmo_region_4/USA/NM/USA_NM_Albuquerque.Intl.AP.723650_TMY3/USA_NM_Albuquerque.Intl.AP.723650_TMY3.epw";
    const city = (audit?.location?.city || "").toLowerCase();
    const state = (audit?.location?.state || "").toLowerCase();
    const isLasCruces = city.includes("las cruces");
    const isNM = state === "nm" || state.includes("new mexico");
    if (!weatherFile.uri && (isLasCruces || isNM)) {
      setWeatherUrl(lasCrucesLikely);
    }
  }, [audit, weatherFile.uri]);

  const handleDownload = () => {
    const blob = new Blob([idfContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${audit?.project_name?.replace(/\s/g, '_') || 'audit'}.idf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(idfContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleGenerateIdf = async () => {
    if (!audit) {
      setSimulationError("No audit selected to generate IDF.");
      return;
    }
    setSimulationError('');
    setIsSimulating(true); // Indicate activity for IDF generation
    setSimulationProgress(10); // Start progress for IDF generation

    try {
      const { data: idfRes } = await buildEnergyPlusIdf({
        audit_id: audit.id,
        weather_file_uri: weatherFile?.uri || null,
        weather_file_url: weatherUrl || null
      });

      if (!idfRes?.success) {
        setSimulationError(idfRes?.error || "Failed to build IDF from audit data. Please check audit inputs.");
        return;
      }
      setIdfContent(idfRes.idf_content);
      setSimulationProgress(100); // Complete progress for IDF generation
    } catch (error) {
      console.error('IDF generation error:', error);
      setSimulationError(error.response?.data?.error || error.message || 'Failed to generate IDF');
    } finally {
      setIsSimulating(false);
      setTimeout(() => setSimulationProgress(0), 1000); // Clear progress after a short delay
    }
  };


  const handleRunSimulation = async () => {
    if (!audit) {
      setSimulationError("No audit selected to run simulation.");
      return;
    }
    setIsSimulating(true);
    setSimulationError('');
    setSimulationResults(null);
    setSimulationProgress(10);

    let progressInterval;
    try {
      progressInterval = setInterval(() => {
        setSimulationProgress(prev => (prev >= 90 ? 90 : prev + 10));
      }, 300);

      // Generate IDF first for display purposes
      await handleGenerateIdf();

      // Determine weather data source (in-app engine now fetches real hourly weather via getClimateData)
      const response = await runSimulation(audit, weatherFile?.uri ? weatherUrl : weatherUrl, { epMatch });

      clearInterval(progressInterval);
      setSimulationProgress(100);

      if (response?.success) {
        setSimulationResults(response);
      } else {
        setSimulationError(response?.error || 'In-app simulation failed');
      }
    } catch (e) {
      console.error('Simulation error:', e);
      setSimulationError(e.message || 'Failed to run in-app simulation');
      if (progressInterval) clearInterval(progressInterval);
    } finally {
      setIsSimulating(false);
      setTimeout(() => setSimulationProgress(0), 1000);
    }
  };

  // Upload EPW handler
  const handleWeatherUpload = async (file) => {
    if (!file) {
      setWeatherFile({ uri: "", name: "" }); // Clear selection if no file
      return;
    }
    if (!file.name.toLowerCase().endsWith('.epw')) {
      setSimulationError('Please upload a valid .epw weather file.');
      setWeatherFile({ uri: "", name: "" }); // Clear selection on invalid file
      return;
    }
    setSimulationError(''); // Clear previous errors
    try {
      const { file_uri } = await UploadPrivateFile({ file });
      setWeatherFile({ uri: file_uri, name: file.name });
    } catch (e) {
      console.error('EPW upload failed:', e);
      setSimulationError('Failed to upload weather file. Please try again.');
      setWeatherFile({ uri: "", name: "" }); // Clear selection on upload failure
    }
  };

  if (!audit) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <p>Please select a valid audit to use the EnergyPlus tools.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-gray-600" />
            EnergyPlus Simulation & IDF Export
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Weather file upload */}
          <div className="space-y-2">
            <Label htmlFor="epwUpload">Upload Weather File (.epw)</Label>
            <Input
              id="epwUpload"
              type="file"
              accept=".epw"
              onChange={(e) => handleWeatherUpload(e.target.files?.[0])}
            />
            {weatherFile.uri && (
              <p className="text-xs text-green-700">
                Selected: {weatherFile.name} (will be used for this simulation)
              </p>
            )}
            {!weatherFile.uri && <p className="text-xs text-gray-500">
                Upload your custom .epw file here. This takes precedence over the URL below.
            </p>}
          </div>

          {/* Weather URL input as fallback/alternative */}
          <div className="space-y-2">
            <Label htmlFor="epwUrl">Or use Weather File URL (.epw)</Label>
            <Input
              id="epwUrl"
              value={weatherUrl}
              onChange={(e) => setWeatherUrl(e.target.value)}
              placeholder="Paste an EPW file URL (e.g., EnergyPlus S3 mirror)"
              disabled={!!weatherFile.uri} // Disable if a file is uploaded
            />
            <p className="text-xs text-gray-500">
              Tip: If you upload an EPW above, it will be used. Otherwise, the URL here will be used; if blank, a default TMY3 is used.
            </p>
          </div>

          <div className="flex gap-4">
            <Button onClick={handleGenerateIdf} disabled={isSimulating || !audit} variant="outline">
              {isSimulating && simulationProgress < 100 && simulationResults === null ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating IDF...
                </>
              ) : (
                <>
                  <FileCode className="w-4 h-4 mr-2" />
                  Generate IDF
                </>
              )}
            </Button>
            <Button
              onClick={handleRunSimulation}
              disabled={isSimulating || !audit}
              className="bg-green-600 hover:bg-green-700"
            >
              {isSimulating && simulationResults === null ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Running Calculation...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-2" />
                  Run In-App Simulation
                </>
              )}
            </Button>
          </div>

          <div className="flex items-center gap-3">
            <Switch id="epMatch" checked={epMatch} onCheckedChange={setEpMatch} />
            <Label htmlFor="epMatch">Match EnergyPlus HVAC Load Profiles</Label>
          </div>

          {isSimulating && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm text-gray-600">
                <span>Simulation Progress</span>
                <span>{simulationProgress}%</span>
              </div>
              <Progress value={simulationProgress} className="w-full" />
              <p className="text-sm text-gray-500">
                Running building energy simulation in your browser...
              </p>
            </div>
          )}

          {simulationError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Error:</strong> {simulationError}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Manual submission block removed as per instructions */}

      {simulationResults && (
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-600" />
              Simulation Results
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* The alert block for external_run_url is removed as per instructions */}

            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
              <Card className="bg-blue-50">
                <CardContent className="p-4 text-center">
                  <h4 className="font-semibold text-blue-800">Annual Electricity</h4>
                  <p className="text-2xl font-bold text-blue-600">
                    {simulationResults.energy_consumption?.electricity_kwh?.toLocaleString() || 'N/A'} kWh
                  </p>
                </CardContent>
              </Card>
              <Card className="bg-orange-50">
                <CardContent className="p-4 text-center">
                  <h4 className="font-semibold text-orange-800">Annual Natural Gas</h4>
                  <p className="text-2xl font-bold text-orange-600">
                    {simulationResults.energy_consumption?.natural_gas_therms?.toLocaleString() || 'N/A'} Therms
                  </p>
                </CardContent>
              </Card>
              <Card className="bg-green-50">
                <CardContent className="p-4 text-center">
                  <h4 className="font-semibold text-green-800">EUI</h4>
                  <p className="text-2xl font-bold text-green-600">
                    {simulationResults.energy_consumption?.eui_kbtu_per_sf ?? 'N/A'} kBtu/sq ft
                  </p>
                </CardContent>
              </Card>
              <Card className="bg-red-50">
                <CardContent className="p-4 text-center">
                  <h4 className="font-semibold text-red-800">Peak Cooling Load</h4>
                  <p className="text-2xl font-bold text-red-600">
                    {simulationResults.peak_loads?.cooling_load_btu_hr
                      ? `${(simulationResults.peak_loads.cooling_load_btu_hr / 12000).toFixed(1)} Tons`
                      : 'N/A'
                    }
                  </p>
                  <span className="text-sm text-red-700">
                    {simulationResults.peak_loads?.cooling_load_btu_hr?.toLocaleString() || ''} BTU/hr
                  </span>
                </CardContent>
              </Card>
              <Card className="bg-sky-50">
                <CardContent className="p-4 text-center">
                  <h4 className="font-semibold text-sky-800">Peak Heating Load</h4>
                  <p className="text-2xl font-bold text-sky-600">
                    {simulationResults.peak_loads?.heating_load_btu_hr
                      ? `${(simulationResults.peak_loads.heating_load_btu_hr / 1000).toFixed(1)} MBH`
                      : 'N/A'
                    }
                  </p>
                  <span className="text-sm text-sky-700">
                    {simulationResults.peak_loads?.heating_load_btu_hr?.toLocaleString() || ''} BTU/hr
                  </span>
                </CardContent>
              </Card>
            </div>

            {simulationResults.end_use_breakdown && (
              <div>
                <h4 className="font-semibold mb-4">Energy End Use Breakdown</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card className="bg-gray-50">
                    <CardContent className="p-4">
                      <h5 className="font-medium text-gray-800 mb-3">Electricity (kWh/year)</h5>
                      <div className="space-y-2">
                        <div className="flex justify-between"><span>Cooling (HVAC):</span><span className="font-medium">{simulationResults.end_use_breakdown.hvac_cooling_kwh?.toLocaleString() || 0}</span></div>
                        <div className="flex justify-between"><span>Heating (Elec):</span><span className="font-medium">{simulationResults.end_use_breakdown.hvac_heating_kwh?.toLocaleString() || 0}</span></div>
                        <div className="flex justify-between"><span>Lighting:</span><span className="font-medium">{simulationResults.end_use_breakdown.lighting_kwh?.toLocaleString() || 0}</span></div>
                        <div className="flex justify-between"><span>Equipment:</span><span className="font-medium">{simulationResults.end_use_breakdown.equipment_kwh?.toLocaleString() || 0}</span></div>
                        <div className="flex justify-between"><span>Fans:</span><span className="font-medium">{simulationResults.end_use_breakdown.fans_kwh?.toLocaleString() || 0}</span></div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="bg-gray-50">
                    <CardContent className="p-4">
                      <h5 className="font-medium text-gray-800 mb-3">Natural Gas (Therms/year)</h5>
                      <div className="space-y-2">
                        <div className="flex justify-between"><span>Heating (Gas):</span><span className="font-medium">{simulationResults.end_use_breakdown.heating_gas_therms?.toLocaleString() || 0}</span></div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {simulationResults.monthly_data && simulationResults.monthly_data.length > 0 && (
              <div className="space-y-4">
                <h4 className="font-semibold">Monthly Energy Consumption</h4>
                <MonthlyEnergyChart monthlyData={simulationResults.monthly_data} />
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Month</TableHead>
                      <TableHead className="text-right">Electricity (kWh)</TableHead>
                      <TableHead className="text-right">Natural Gas (Therms)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {simulationResults.monthly_data.map((month, index) => (
                      <TableRow key={index}>
                        <TableCell>{new Date(2026, month.month - 1).toLocaleString('default', { month: 'long' })}</TableCell>
                        <TableCell className="text-right">{month.electricity_kwh?.toLocaleString() || '-'}</TableCell>
                        <TableCell className="text-right">{month.natural_gas_therms?.toLocaleString() || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {simulationResults.monthly_loads_and_temps && simulationResults.monthly_loads_and_temps.length > 0 && (
              <div className="space-y-4">
                <h4 className="font-semibold">Monthly Loads vs Outdoor Temperature</h4>
                <MonthlyLoadsTempChart data={simulationResults.monthly_loads_and_temps} />
              </div>
            )}

            {simulationResults.peak_day_reports && (simulationResults.peak_day_reports.cooling || simulationResults.peak_day_reports.heating) && (
              <div>
                <h4 className="font-semibold mb-4">Peak Day Load Profiles (24h)</h4>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {simulationResults.peak_day_reports.cooling && (
                    <>
                      <PeakDayChart
                        title="Cooling Peak Day (Interactive)"
                        loads={simulationResults.peak_day_reports.cooling.hourly_profile_btu_hr}
                        outdoorTemps={simulationResults.peak_day_reports.cooling.hourly_outdoor_temp_f}
                        zoneTemps={simulationResults.peak_day_reports.cooling.hourly_zone_temp_f}
                        supplyCfm={simulationResults.peak_day_reports.cooling.hourly_supply_cfm}
                        hours={simulationResults.peak_day_reports.cooling.hours_of_day}
                      />
                      <Card className="bg-white/90">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-2">
                            <h5 className="font-medium text-gray-800">Cooling Peak Day (Table)</h5>
                            <div className="text-sm text-gray-600">
                              <span className="mr-4">Date: {simulationResults.peak_day_reports.cooling.date}</span>
                              <span>Peak at {simulationResults.peak_day_reports.cooling.time_24h}</span>
                            </div>
                          </div>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Hour</TableHead>
                                <TableHead className="text-right">Cooling Load (BTU/hr)</TableHead>
                                <TableHead className="text-right">Supply Airflow (CFM)</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {simulationResults.peak_day_reports.cooling.hourly_profile_btu_hr.map((v, idx) => {
                                const hourOfDay = idx;
                                return (
                                  <TableRow key={`cool-${idx}`}>
                                    <TableCell>{String(hourOfDay).padStart(2, '0')}:00</TableCell>
                                    <TableCell className="text-right">{v.toLocaleString()}</TableCell>
                                    <TableCell className="text-right">{simulationResults.peak_day_reports.cooling.hourly_supply_cfm?.[idx]?.toLocaleString() || '-'}</TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </CardContent>
                      </Card>
                    </>
                  )}

                  {simulationResults.peak_day_reports.heating && (
                    <>
                      <PeakDayChart
                        title="Heating Peak Day (Interactive)"
                        loads={simulationResults.peak_day_reports.heating.hourly_profile_btu_hr}
                        outdoorTemps={simulationResults.peak_day_reports.heating.hourly_outdoor_temp_f}
                        zoneTemps={simulationResults.peak_day_reports.heating.hourly_zone_temp_f}
                        supplyCfm={simulationResults.peak_day_reports.heating.hourly_supply_cfm}
                        hours={simulationResults.peak_day_reports.heating.hours_of_day}
                      />
                      <Card className="bg-white/90">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-2">
                            <h5 className="font-medium text-gray-800">Heating Peak Day (Table)</h5>
                            <div className="text-sm text-gray-600">
                              <span className="mr-4">Date: {simulationResults.peak_day_reports.heating.date}</span>
                              <span>Peak at {simulationResults.peak_day_reports.heating.time_24h}</span>
                            </div>
                          </div>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Hour</TableHead>
                                <TableHead className="text-right">Heating Load (BTU/hr)</TableHead>
                                <TableHead className="text-right">Supply Airflow (CFM)</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {simulationResults.peak_day_reports.heating.hourly_profile_btu_hr.map((v, idx) => {
                                const hourOfDay = idx;
                                return (
                                  <TableRow key={`heat-${idx}`}>
                                    <TableCell>{String(hourOfDay).padStart(2, '0')}:00</TableCell>
                                    <TableCell className="text-right">{v.toLocaleString()}</TableCell>
                                    <TableCell className="text-right">{simulationResults.peak_day_reports.heating.hourly_supply_cfm?.[idx]?.toLocaleString() || '-'}</TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </CardContent>
                      </Card>
                    </>
                  )}
                </div>
              </div>
            )}

            {(simulationResults.warnings?.length > 0 || simulationResults.errors?.length > 0) && (
              <div className="space-y-2">
                {simulationResults.errors?.length > 0 && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Simulation Errors:</strong>
                      <ul className="mt-2 list-disc list-inside">
                        {simulationResults.errors.map((error, index) => (
                          <li key={index}>{error}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}

                {simulationResults.warnings?.length > 0 && (
                  <Alert className="border-blue-200 bg-blue-50">
                    <Info className="h-4 w-4 text-blue-600" />
                    <AlertDescription>
                      <strong>Calculation Notes:</strong>
                      <ul className="mt-2 list-disc list-inside">
                        {simulationResults.warnings.slice(0, 5).map((warning, index) => (
                          <li key={index}>{warning}</li>
                        ))}
                        {simulationResults.warnings.length > 5 && (
                          <li>... and {simulationResults.warnings.length - 5} more notes</li>
                        )}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* NEW: 8760-hour viewer */}
      {simulationResults?.hourly_analysis?.hours?.length > 0 && (
        <HourlyAnalysisViewer hourlyAnalysis={simulationResults.hourly_analysis} />
      )}

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileCode className="w-5 h-5 text-gray-600" />
            Generated IDF Content
          </CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleCopy} disabled={!idfContent}>
              <Copy className="w-4 h-4 mr-2" />
              {copied ? "Copied!" : "Copy"}
            </Button>
            <Button onClick={handleDownload} disabled={!idfContent} className="bg-gray-600 hover:bg-gray-700">
              <Download className="w-4 h-4 mr-2" />
              Download .idf File
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Textarea
            readOnly
            value={idfContent}
            className="h-96 font-mono text-xs bg-gray-900 text-gray-100"
            placeholder={"IDF content will appear here after you click 'Generate IDF' or 'Run In-App Simulation'."}
          />
        </CardContent>
      </Card>
    </div>
  );
}
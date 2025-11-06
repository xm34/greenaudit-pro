
import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge"; // New import for Badge component
import { Loader2, Upload, CheckCircle, AlertCircle, X } from "lucide-react"; // New import for X icon

// Placeholder for a file upload service. In a real application, this would be an API call
// to upload the file to a storage service (e.g., S3, Cloudinary) and return its accessible URL.
const UploadFile = async ({ file }) => {
  return new Promise(resolve => {
    setTimeout(() => {
      // Simulate file upload to a storage service and return a dummy URL
      const file_url = `https://example.com/uploads/${file.name}_${Date.now()}`;
      resolve({ file_url });
    }, 1000); // Simulate network delay
  });
};

export default function UtilityBillUpload({ onDataExtracted }) {
  // State for managing multiple file uploads and their processing status
  const [isProcessing, setIsProcessing] = useState(false); // Indicates if any file is being processed
  const [uploadedFiles, setUploadedFiles] = useState([]); // Stores details of all processed files
  const [currentFile, setCurrentFile] = useState(''); // Stores the name of the file currently being processed

  // The previous `isUploading`, `uploadResult`, and `error` states are removed
  // as the new design handles multiple files with `uploadedFiles` state.

  // New local function to dynamically import and call the enhanced AI analysis
  const analyzeUtilityBill = async (params) => {
    try {
      // Dynamically import the actual analyzeUtilityBill function
      const { analyzeUtilityBill: actualAnalyzeUtilityBill } = await import("@/functions/analyzeUtilityBill");
      const response = await actualAnalyzeUtilityBill(params);
      // The actual analyzeUtilityBill function is expected to return a structure like:
      // { data: { success, extracted_data, insights, data_quality, recommendations, confidence_score, error } }
      return response.data || response;
    } catch (error) {
      console.error('Utility bill analysis failed:', error);
      return { success: false, error: error.message || 'Analysis service unavailable' };
    }
  };

  // Function to format extracted data for the `onDataExtracted` callback
  // This function prepares a plain JavaScript object suitable for consumption by an audit system.
  const formatExtractedDataForAudit = (data) => {
    if (!data) return null;

    return {
      utility_company: data.utility_company || null,
      service_address: data.service_address || null,
      billing_period_start: data.billing_period?.start_date || null,
      billing_period_end: data.billing_period?.end_date || null,
      bill_type: data.bill_type || null,
      total_amount_due: data.total_amount_due || null,
      // Electricity data - prioritize current_usage if available, fall back to general usage
      electricity_usage_kwh: data.electricity?.current_usage_kwh || data.electricity?.usage_kwh || null,
      electricity_total_cost: data.electricity?.total_cost || null,
      electricity_rate_per_kwh: data.electricity?.rate_per_kwh || null,
      electricity_peak_demand_kw: data.electricity?.peak_demand_kw || null,
      // Gas data - prioritize current_usage if available, fall back to general usage
      gas_usage_therms: data.gas?.current_usage_therms || data.gas?.usage_therms || null,
      gas_total_cost: data.gas?.total_cost || null,
      gas_rate_per_therm: data.gas?.rate_per_therm || null,
      has_monthly_data: data.monthly_data && data.monthly_data.length > 0,
    };
  };

  // Main file upload handler, now accepts a FileList from the input event
  const handleFileUpload = async (event) => {
    const files = Array.from(event.target.files); // Convert FileList to an Array
    if (!files || files.length === 0) return;

    setIsProcessing(true);
    const newUploads = [];

    for (const file of files) {
      // Validate file type
      const validTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        newUploads.push({
          id: Date.now() + Math.random(),
          fileName: file.name,
          uploadedAt: new Date().toISOString(),
          status: 'error',
          error: `Invalid file type for ${file.name}. Please upload a PDF or image file (JPEG, PNG, GIF).`
        });
        continue;
      }

      // Validate file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        newUploads.push({
          id: Date.now() + Math.random(),
          fileName: file.name,
          uploadedAt: new Date().toISOString(),
          status: 'error',
          error: `File size too large for ${file.name}. Must be less than 10MB.`
        });
        continue;
      }

      try {
        setCurrentFile(file.name);

        // 1. Upload file first to a storage service
        const { file_url } = await UploadFile({ file }); // Assuming UploadFile returns { file_url }

        // 2. Use the enhanced AI analysis function
        const analysisResult = await analyzeUtilityBill({ file_url });

        const upload = {
          id: Date.now() + Math.random(),
          fileName: file.name,
          fileUrl: file_url,
          uploadedAt: new Date().toISOString(),
          status: analysisResult.success ? 'completed' : 'error',
          extractedData: analysisResult.success ? analysisResult.extracted_data : null,
          insights: analysisResult.success ? analysisResult.insights : null,
          dataQuality: analysisResult.success ? analysisResult.data_quality : null,
          recommendations: analysisResult.success ? analysisResult.recommendations : [],
          confidence: analysisResult.success ? (analysisResult.confidence_score || 0) : 0,
          error: !analysisResult.success ? (analysisResult.error || `Failed to analyze ${file.name}`) : null
        };

        newUploads.push(upload);

        // If extraction was successful, apply the data to the audit system
        if (analysisResult.success && onDataExtracted) {
          const formattedData = formatExtractedDataForAudit(analysisResult.extracted_data);
          onDataExtracted(formattedData);
        }

      } catch (error) {
        console.error('File processing failed:', error);
        newUploads.push({
          id: Date.now() + Math.random(),
          fileName: file.name,
          uploadedAt: new Date().toISOString(),
          status: 'error',
          error: error.message || `Failed to process ${file.name}`
        });
      }
    }

    setUploadedFiles(prev => [...prev, ...newUploads]);
    setIsProcessing(false);
    setCurrentFile('');
    event.target.value = null; // Clear the input field so same file can be uploaded again
  };

  // Function to remove a file from the list of uploaded files
  const removeFile = (idToRemove) => {
    setUploadedFiles(prev => prev.filter(file => file.id !== idToRemove));
  };

  return (
    <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-blue-800">
          <Upload className="w-5 h-5" />
          Upload Utility Bill for Automatic Analysis
        </CardTitle>
        <p className="text-blue-600 text-sm">
          Upload a PDF or image of your utility bill to automatically extract usage and cost data.
          Supports multiple files for batch processing.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="bill-upload" className="text-sm font-medium">
            Select Utility Bill(s) (PDF, JPEG, PNG, GIF)
          </Label>
          <Input
            id="bill-upload"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.gif"
            onChange={handleFileUpload}
            disabled={isProcessing}
            multiple // Allow selection of multiple files
            className="bg-white"
          />
        </div>

        {isProcessing && (
          <Alert className="border-blue-200 bg-blue-50">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            <AlertDescription className="text-blue-800">
              Analyzing {currentFile ? `"${currentFile}"` : 'your utility bills'}... This may take 10-30 seconds per file.
            </AlertDescription>
          </Alert>
        )}

        {/* Enhanced Uploaded Files Display */}
        {uploadedFiles.length > 0 && (
          <div className="space-y-4">
            <h4 className="font-semibold text-gray-900">Processed Utility Bills</h4>
            {uploadedFiles.map((upload) => (
              <Card key={upload.id} className={`border-l-4 ${
                  upload.status === 'completed' ? 'border-l-blue-500' :
                  upload.status === 'error' ? 'border-l-red-500' : 'border-l-gray-300'
                }`}>
                <CardContent className="p-4">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h5 className="font-medium text-gray-900">{upload.fileName}</h5>
                      <p className="text-sm text-gray-500">
                        Uploaded {new Date(upload.uploadedAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {upload.status === 'completed' && (
                        <Badge className="bg-green-100 text-green-800">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Processed
                        </Badge>
                      )}
                      {upload.status === 'error' && (
                        <Badge className="bg-red-100 text-red-800">
                          <AlertCircle className="w-3 h-3 mr-1" />
                          Error
                        </Badge>
                      )}
                      {upload.confidence > 0 && ( // Display confidence only if it's meaningful
                        <Badge variant="outline">
                          {Math.round(upload.confidence * 100)}% Confident
                        </Badge>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeFile(upload.id)}
                        title="Remove file"
                      >
                        <X className="w-4 h-4 text-gray-500 hover:text-gray-700" />
                      </Button>
                    </div>
                  </div>

                  {/* Show extracted data summary */}
                  {upload.extractedData && (
                    <div className="bg-gray-50 p-3 rounded-lg mb-3">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        {(upload.extractedData.electricity?.current_usage_kwh || upload.extractedData.electricity?.usage_kwh) && (
                          <div>
                            <p className="text-gray-600">Electricity Usage</p>
                            <p className="font-semibold">
                              {(upload.extractedData.electricity.current_usage_kwh || upload.extractedData.electricity.usage_kwh).toLocaleString()} kWh
                            </p>
                          </div>
                        )}
                        {(upload.extractedData.natural_gas?.current_usage_therms || upload.extractedData.gas?.current_usage_therms || upload.extractedData.gas?.usage_therms) && (
                          <div>
                            <p className="text-gray-600">Gas Usage</p>
                            <p className="font-semibold">
                              {(upload.extractedData.natural_gas?.current_usage_therms || upload.extractedData.gas?.current_usage_therms || upload.extractedData.gas?.usage_therms).toLocaleString()} therms
                            </p>
                          </div>
                        )}
                        {upload.extractedData.total_amount_due && (
                          <div>
                            <p className="text-gray-600">Total Bill</p>
                            <p className="font-semibold">${upload.extractedData.total_amount_due.toFixed(2)}</p>
                          </div>
                        )}
                        {upload.extractedData.utility_company && (
                          <div>
                            <p className="text-gray-600">Utility</p>
                            <p className="font-semibold">{upload.extractedData.utility_company}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Show AI insights */}
                  {upload.insights && Object.keys(upload.insights).some(key => upload.insights[key] !== null) && (
                    <div className="bg-blue-50 p-3 rounded-lg mb-3">
                      <h6 className="font-semibold text-blue-900 mb-2">AI Insights</h6>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
                        {upload.insights.load_factor && (
                          <div>
                            <p className="text-blue-700">Load Factor: <span className="font-semibold">{upload.insights.load_factor.toFixed(2)}%</span></p>
                          </div>
                        )}
                        {upload.insights.cost_per_kwh_effective && (
                          <div>
                            <p className="text-blue-700">Effective Rate: <span className="font-semibold">${upload.insights.cost_per_kwh_effective.toFixed(4)}/kWh</span></p>
                          </div>
                        )}
                        {upload.insights.peak_shaving_potential && (
                          <div>
                            <p className="text-blue-700">Peak Shaving: <span className="font-semibold">{upload.insights.peak_shaving_potential}</span></p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Show AI recommendations */}
                  {upload.recommendations && upload.recommendations.length > 0 && (
                    <div className="space-y-2">
                      <h6 className="font-semibold text-gray-900">Recommendations:</h6>
                      {upload.recommendations.slice(0, 2).map((rec, idx) => ( // Display up to 2 recommendations
                        <div key={idx} className="bg-yellow-50 border border-yellow-200 p-2 rounded text-sm">
                          <p className="font-medium text-yellow-900">{rec.title}</p>
                          <p className="text-yellow-800">{rec.description}</p>
                          {rec.potential_savings && (
                            <p className="text-yellow-700 font-medium">Potential savings: {rec.potential_savings}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {upload.error && (
                    <div className="bg-red-50 border border-red-200 p-3 rounded-lg mt-3">
                      <p className="text-red-800 text-sm">{upload.error}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

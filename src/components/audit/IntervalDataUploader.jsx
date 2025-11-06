import React, { useState } from 'react';
import { Upload, File, CheckCircle, AlertCircle, BarChart3, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { UploadPrivateFile } from '@/integrations/Core';

export default function IntervalDataUploader({ auditData, updateData }) {
    const [file, setFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadStatus, setUploadStatus] = useState({ status: 'idle', message: '' });

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile && (selectedFile.type === 'text/csv' || selectedFile.name.endsWith('.csv'))) {
            setFile(selectedFile);
            setUploadStatus({ status: 'idle', message: '' });
        } else {
            setUploadStatus({ status: 'error', message: 'Please select a valid CSV file.' });
        }
    };

    const handleUpload = async () => {
        if (!file) return;

        setIsUploading(true);
        setUploadStatus({ status: 'uploading', message: 'Uploading file...' });

        try {
            const { file_uri } = await UploadPrivateFile({ file: file });

            if (file_uri) {
                updateData({ 
                    energy_data: {
                        ...auditData.energy_data,
                        interval_data_file_uri: file_uri
                    }
                });
                setUploadStatus({ status: 'success', message: `File uploaded successfully: ${file.name}` });
            } else {
                throw new Error("File URI was not returned from upload.");
            }
        } catch (error) {
            console.error("Failed to upload interval data:", error);
            setUploadStatus({ status: 'error', message: 'Upload failed. Please try again.' });
        } finally {
            setIsUploading(false);
        }
    };

    const fileUri = auditData.energy_data?.interval_data_file_uri;

    return (
        <Card className="bg-gray-50 border-gray-200">
            <CardContent className="p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-gray-600" />
                    Interval Data (15-min)
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                    Upload 15-minute interval data (also known as Green Button data) from the utility for the most precise load profile analysis. This is typically a CSV file.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 items-center">
                    <div className="relative w-full">
                        <input
                            type="file"
                            id="interval-file-upload"
                            accept=".csv"
                            onChange={handleFileChange}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            disabled={isUploading}
                        />
                        <label
                            htmlFor="interval-file-upload"
                            className="flex items-center justify-center w-full px-4 py-2 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors"
                        >
                            <Upload className="w-4 h-4 mr-2" />
                            <span>{file ? file.name : 'Choose CSV file...'}</span>
                        </label>
                    </div>
                    <Button onClick={handleUpload} disabled={!file || isUploading}>
                        {isUploading ? 'Uploading...' : 'Upload Data'}
                    </Button>
                </div>

                {uploadStatus.status === 'success' && (
                    <div className="mt-4 flex items-center text-green-600">
                        <CheckCircle className="w-4 h-4 mr-2" />
                        <p className="text-sm font-medium">{uploadStatus.message}</p>
                    </div>
                )}
                {uploadStatus.status === 'error' && (
                    <div className="mt-4 flex items-center text-red-600">
                        <AlertCircle className="w-4 h-4 mr-2" />
                        <p className="text-sm font-medium">{uploadStatus.message}</p>
                    </div>
                )}
                {fileUri && uploadStatus.status !== 'success' && (
                     <div className="mt-4 flex items-center text-blue-600">
                        <File className="w-4 h-4 mr-2" />
                        <p className="text-sm font-medium">An interval data file is already associated with this audit.</p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
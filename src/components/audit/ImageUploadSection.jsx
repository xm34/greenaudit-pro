import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  Upload, 
  Camera, 
  File, 
  X, 
  Image as ImageIcon,
  FileText,
  Loader2 
} from "lucide-react";
import { UploadFile } from "@/integrations/Core";

export default function ImageUploadSection({ 
  title, 
  description, 
  images = [], 
  onImagesChange, 
  maxImages = 10,
  acceptedTypes = "image/*,.pdf,.doc,.docx"
}) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({});

  const handleFileUpload = async (files) => {
    if (!files || files.length === 0) return;

    setIsUploading(true);
    const newImages = [...images];

    for (let i = 0; i < files.length && newImages.length < maxImages; i++) {
      const file = files[i];
      const fileId = Date.now() + i;
      
      try {
        setUploadProgress(prev => ({ ...prev, [fileId]: 0 }));
        
        // Upload file using Core integration
        const { file_url } = await UploadFile({ file });
        
        const newImage = {
          id: fileId,
          url: file_url,
          name: file.name,
          type: file.type,
          size: file.size,
          uploadedAt: new Date().toISOString()
        };

        newImages.push(newImage);
        setUploadProgress(prev => ({ ...prev, [fileId]: 100 }));
        
      } catch (error) {
        console.error('Upload failed:', error);
        setUploadProgress(prev => ({ ...prev, [fileId]: -1 })); // Error state
      }
    }

    onImagesChange(newImages);
    setIsUploading(false);
    setUploadProgress({});
  };

  const removeImage = (imageId) => {
    const updatedImages = images.filter(img => img.id !== imageId);
    onImagesChange(updatedImages);
  };

  const getFileIcon = (type) => {
    if (type.startsWith('image/')) return <ImageIcon className="w-4 h-4" />;
    if (type.includes('pdf')) return <FileText className="w-4 h-4" />;
    return <File className="w-4 h-4" />;
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <Card className="bg-white/90 backdrop-blur-sm">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2">
          <Camera className="w-5 h-5 text-blue-600" />
          {title}
        </CardTitle>
        {description && (
          <p className="text-sm text-gray-600">{description}</p>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Upload Area */}
        <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-400 transition-colors">
          <input
            type="file"
            multiple
            accept={acceptedTypes}
            onChange={(e) => handleFileUpload(Array.from(e.target.files))}
            className="hidden"
            id={`file-upload-${title.replace(/\s+/g, '-')}`}
            disabled={isUploading || images.length >= maxImages}
          />
          <label 
            htmlFor={`file-upload-${title.replace(/\s+/g, '-')}`}
            className="cursor-pointer flex flex-col items-center space-y-2"
          >
            {isUploading ? (
              <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
            ) : (
              <Upload className="w-8 h-8 text-gray-400" />
            )}
            <span className="text-sm font-medium text-gray-700">
              {isUploading ? 'Uploading...' : 'Click to upload files'}
            </span>
            <span className="text-xs text-gray-500">
              Images, PDFs, and documents • Max {maxImages} files • {images.length}/{maxImages} uploaded
            </span>
          </label>
        </div>

        {/* Uploaded Files Grid */}
        {images.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {images.map((image) => (
              <div key={image.id} className="relative group border rounded-lg p-3 bg-gray-50 hover:bg-gray-100 transition-colors">
                <div className="flex items-start space-x-3">
                  <div className="flex-shrink-0">
                    {getFileIcon(image.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {image.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatFileSize(image.size)}
                    </p>
                    {image.uploadedAt && (
                      <p className="text-xs text-gray-400">
                        {new Date(image.uploadedAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeImage(image.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8 p-0 text-red-500 hover:text-red-700"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                
                {/* Progress bar for upload */}
                {uploadProgress[image.id] !== undefined && uploadProgress[image.id] < 100 && (
                  <div className="mt-2">
                    <div className="bg-gray-200 rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full transition-all duration-300 ${
                          uploadProgress[image.id] === -1 ? 'bg-red-500' : 'bg-blue-500'
                        }`}
                        style={{ 
                          width: `${uploadProgress[image.id] === -1 ? 100 : uploadProgress[image.id]}%` 
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Preview for images */}
                {image.type.startsWith('image/') && (
                  <div className="mt-2">
                    <img 
                      src={image.url} 
                      alt={image.name}
                      className="w-full h-32 object-cover rounded border"
                      loading="lazy"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => document.getElementById(`file-upload-${title.replace(/\s+/g, '-')}`).click()}
            disabled={isUploading || images.length >= maxImages}
          >
            <Camera className="w-4 h-4 mr-2" />
            Add Photos
          </Button>
          
          {images.length > 0 && (
            <Badge variant="secondary">
              {images.length} file{images.length !== 1 ? 's' : ''} uploaded
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
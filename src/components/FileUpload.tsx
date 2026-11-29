'use client'

import React, { useState, useRef } from 'react';
import { Upload, File, X } from 'lucide-react';
import { DOCUMENT_ACCEPT, isSupportedDocument } from '@/services/document-text';

interface FileUploadProps {
  onUpload: (files: FileList) => void;
  accept?: string;
  multiple?: boolean;
  maxSize?: number; // MB cinsinden
  title?: string;
  description?: string;
}

export function FileUpload({
  onUpload,
  accept = DOCUMENT_ACCEPT,
  multiple = true,
  maxSize = 50,
  title = 'Dosyaları Yükle',
  description = 'PDF, Word (.docx) ya da metin dosyalarınızı sürükleyip bırakabilir veya tıklayarak seçebilirsiniz.'
}: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFiles = (files: File[]): boolean => {
    if (files.length === 0) return false;

    // Dosya boyutu kontrolü
    for (const file of files) {
      if (file.size > maxSize * 1024 * 1024) {
        setFileError(`Dosya boyutu çok büyük (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maksimum ${maxSize} MB izin veriliyor.`);
        return false;
      }
    }

    // Dosya tipi kontrolü
    // Uzantıya da bakılır: bazı sistemler dosya türünü boş bildirir.
    for (const file of files) {
      if (!isSupportedDocument(file)) {
        setFileError(`${file.name}: Yalnız PDF, Word (.docx) ve metin (.txt, .md) dosyaları yüklenebilir. Eski .doc dosyalarını .docx olarak kaydedin.`);
        return false;
      }
    }

    setFileError(null);
    return true;
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);

    const droppedFiles = Array.from(e.dataTransfer.files);
    
    if (validateFiles(droppedFiles)) {
      if (multiple) {
        setSelectedFiles(prev => [...prev, ...droppedFiles]);
      } else {
        setSelectedFiles([droppedFiles[0]]);
      }
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files);
      
      if (validateFiles(newFiles)) {
        if (multiple) {
          setSelectedFiles(prev => [...prev, ...newFiles]);
        } else {
          setSelectedFiles([newFiles[0]]);
        }
      }
    }
  };

  const handleRemoveFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleUploadClick = () => {
    if (selectedFiles.length === 0) return;
    
    // FileList nesnesine dönüştür
    const dataTransfer = new DataTransfer();
    selectedFiles.forEach(file => {
      dataTransfer.items.add(file);
    });
    
    onUpload(dataTransfer.files);
  };

  const getTotalSize = (): string => {
    const totalBytes = selectedFiles.reduce((sum, file) => sum + file.size, 0);
    if (totalBytes < 1024 * 1024) {
      return `${(totalBytes / 1024).toFixed(1)} KB`;
    }
    return `${(totalBytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="w-full">
      <div 
        className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
          isDragging ? 'border-primary bg-primary/5' : 'border-gray-700 hover:border-primary/70'
        }`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => fileInputRef.current?.click()}
      >
        <input 
          type="file" 
          className="hidden" 
          ref={fileInputRef}
          onChange={handleFileChange}
          accept={accept}
          multiple={multiple}
        />

        <Upload className="h-10 w-10 mx-auto mb-3 text-gray-400" />
        
        <h3 className="text-lg font-medium mb-1">{title}</h3>
        <p className="text-sm text-gray-400 mb-2">{description}</p>
        
        <p className="text-xs text-gray-500">
          Maksimum dosya boyutu: {maxSize} MB
        </p>
      </div>

      {fileError && (
        <div className="mt-3 text-red-500 text-sm">{fileError}</div>
      )}

      {selectedFiles.length > 0 && (
        <div className="mt-4 space-y-4">
          <div className="bg-secondary p-4 rounded-lg">
            <div className="flex justify-between items-center mb-3">
              <h4 className="font-medium">Seçilen Dosyalar ({selectedFiles.length})</h4>
              <span className="text-sm text-gray-400">Toplam: {getTotalSize()}</span>
            </div>
            
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {selectedFiles.map((file, index) => (
                <div key={index} className="flex items-center justify-between bg-gray-800 p-2 rounded">
                  <div className="flex items-center gap-3">
                    <File className="h-5 w-5 text-primary" />
                    <div className="overflow-hidden">
                      <p className="truncate text-sm">{file.name}</p>
                      <p className="text-xs text-gray-400">
                        {(file.size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveFile(index);
                    }}
                    className="p-1 hover:bg-gray-700 rounded-full"
                  >
                    <X className="h-4 w-4 text-gray-400" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              handleUploadClick();
            }}
            className="primary-btn w-full py-2 mt-4"
            disabled={selectedFiles.length === 0}
          >
            Dosyaları İşle
          </button>
        </div>
      )}
    </div>
  );
} 
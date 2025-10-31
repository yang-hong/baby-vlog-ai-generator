'use client'

import { useState, useCallback, useRef } from 'react'

interface UploadSectionProps {
  onUploadComplete: (clips: Array<{ key: string; file: File }>, projectId: string) => void
}

export default function UploadSection({ onUploadComplete }: UploadSectionProps) {
  const [uploading, setUploading] = useState(false)
  const [uploadedFiles, setUploadedFiles] = useState<Array<{ key: string; file: File }>>([])
  const [projectId, setProjectId] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFiles = useCallback(async (files: File[]) => {
    setUploading(true)

    try {
      // Create project
      const projectRes = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId: 'sweet-memories' }), // Default template
      })
      const { id } = await projectRes.json()
      setProjectId(id)

      // Upload each file
      const uploadPromises = files.map(async (file) => {
        // Get upload URL
        const urlRes = await fetch(`/api/projects/${id}/upload-url`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: file.name }),
        })
        const { uploadUrl, key } = await urlRes.json()

        // Upload to S3 or local storage
        if (uploadUrl.startsWith('/api/local-upload')) {
          // Local storage upload
          const formData = new FormData()
          formData.append('file', file)
          await fetch(uploadUrl, {
            method: 'POST',
            body: file,
          })
        } else {
          // S3 upload
          await fetch(uploadUrl, {
            method: 'PUT',
            body: file,
          })
        }

        return { key, file }
      })

      const results = await Promise.all(uploadPromises)
      setUploadedFiles(results)
      onUploadComplete(results, id)
    } catch (error) {
      console.error('Upload error:', error)
      alert('Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }, [onUploadComplete])

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => {
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const files = Array.from(e.dataTransfer.files).filter(
      (file) => file.type === 'video/mp4' && file.size <= 100 * 1024 * 1024
    )
    if (files.length > 0) {
      handleFiles(files.slice(0, 20))
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length > 0) {
      handleFiles(files)
    }
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg p-8">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-colors ${
          isDragging
            ? 'border-pink-500 bg-pink-50'
            : 'border-gray-300 hover:border-pink-300'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="video/mp4"
          onChange={handleFileSelect}
          className="hidden"
        />
        <div className="space-y-4">
          <div className="text-5xl">🎬</div>
          {isDragging ? (
            <p className="text-lg text-pink-600">Drop your videos here!</p>
          ) : (
            <>
              <p className="text-lg font-semibold">
                Upload 10-20 baby video clips
              </p>
              <p className="text-gray-500">
                Drag & drop videos here, or click to select
              </p>
              <p className="text-sm text-gray-400">
                MP4 format, max 30 seconds each, up to 100MB per file
              </p>
            </>
          )}
        </div>
      </div>

      {uploading && (
        <div className="mt-6 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-pink-500 mx-auto mb-2"></div>
          <p className="text-gray-600">Uploading...</p>
        </div>
      )}

      {uploadedFiles.length > 0 && !uploading && (
        <div className="mt-6">
          <p className="text-sm font-semibold mb-2">
            ✅ Uploaded {uploadedFiles.length} clips
          </p>
        </div>
      )}
    </div>
  )
}


'use client'

import { useState } from 'react'
import UploadSection from '@/components/UploadSection'
import TemplateSelection from '@/components/TemplateSelection'
import PreviewSection from '@/components/PreviewSection'

export default function Home() {
  const [step, setStep] = useState<'upload' | 'template' | 'generating' | 'preview'>('upload')
  const [projectId, setProjectId] = useState<string | null>(null)
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null)
  const [clips, setClips] = useState<Array<{ key: string; file: File }>>([])
  const [resultUrl, setResultUrl] = useState<string | null>(null)

  const handleClipsUploaded = (clips: Array<{ key: string; file: File }>, projId: string) => {
    setClips(clips)
    setProjectId(projId)
    setStep('template')
  }

  const handleTemplateSelected = async (templateId: string) => {
    setSelectedTemplate(templateId)
    setStep('generating')
    
    // Start generation
    try {
      const response = await fetch(`/api/projects/${projectId}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clipKeys: clips.map(c => c.key),
        }),
      })

      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err?.error || 'Failed to start generation')
      }

      const { jobId } = await response.json()
      
      // Poll for completion
      pollStatus(jobId)
    } catch (e: any) {
      alert('Generation failed to start: ' + (e?.message || 'Unknown error'))
      setStep('template')
    }
  }

  const pollStatus = async (jobId: string) => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`/api/projects/${projectId}/status?jobId=${jobId}`)
        if (!response.ok) {
          const text = await response.text()
          throw new Error(text || 'Status check failed')
        }
        const data = await response.json()

        if (data.status === 'completed' && data.resultUrl) {
          clearInterval(interval)
          setResultUrl(data.resultUrl)
          setStep('preview')
        } else if (data.status === 'failed') {
          clearInterval(interval)
          alert('Generation failed: ' + (data.error || 'Unknown error'))
          setStep('template')
        }
      } catch (e: any) {
        clearInterval(interval)
        alert('Generation failed: ' + (e?.message || 'Unknown error'))
        setStep('template')
      }
    }, 2000)
  }

  return (
    <main className="min-h-screen p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold text-center mb-8 bg-gradient-to-r from-pink-500 to-purple-600 bg-clip-text text-transparent">
          AI Baby Vlog Generator
        </h1>
        <p className="text-center text-gray-600 mb-12">
          Upload your baby's favorite moments and create a beautiful 60-second highlight video
        </p>

        {step === 'upload' && (
          <UploadSection onUploadComplete={handleClipsUploaded} />
        )}

        {step === 'template' && (
          <TemplateSelection onSelect={handleTemplateSelected} />
        )}

        {step === 'generating' && (
          <div className="text-center py-16">
            <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-pink-500 mx-auto mb-4"></div>
            <h2 className="text-2xl font-semibold mb-2">Creating your vlog...</h2>
            <p className="text-gray-600">This usually takes about 90 seconds</p>
          </div>
        )}

        {step === 'preview' && resultUrl && (
          <PreviewSection resultUrl={resultUrl} />
        )}
      </div>
    </main>
  )
}


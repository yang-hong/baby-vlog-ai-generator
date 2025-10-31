'use client'

import { useState, useEffect } from 'react'
import { Template } from '@/types'

interface TemplateSelectionProps {
  onSelect: (templateId: string) => void
}

export default function TemplateSelection({ onSelect }: TemplateSelectionProps) {
  const [templates, setTemplates] = useState<Template[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchTemplates()
  }, [])

  const fetchTemplates = async () => {
    try {
      const response = await fetch('/api/templates')
      const data = await response.json()
      setTemplates(data)
      setSelected(data[0]?.id || null)
    } catch (error) {
      console.error('Error fetching templates:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleGenerate = () => {
    if (selected) {
      onSelect(selected)
    }
  }

  if (loading) {
    return <div className="text-center py-8">Loading templates...</div>
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold mb-4">Choose a Style</h2>
        <p className="text-gray-600">Select the perfect mood for your baby's vlog</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {templates.map((template) => (
          <div
            key={template.id}
            onClick={() => setSelected(template.id)}
            className={`bg-white rounded-xl shadow-md p-6 cursor-pointer transition-all border-2 ${
              selected === template.id
                ? 'border-pink-500 shadow-lg scale-105'
                : 'border-gray-200 hover:border-pink-200'
            }`}
          >
            <div className="text-4xl mb-4">
              {template.id === 'sweet-memories' && '💕'}
              {template.id === 'playtime-energy' && '🎈'}
              {template.id === 'dreamy-evening' && '🌙'}
            </div>
            <h3 className="text-xl font-bold mb-2">{template.name}</h3>
            <p className="text-gray-600 text-sm mb-4">{template.description}</p>
            <div className="space-y-1 text-xs text-gray-500">
              <p>🎵 {template.music}</p>
              <p>🎨 {template.tone}</p>
              <p>✨ {template.transition}</p>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={handleGenerate}
        disabled={!selected}
        className="w-full bg-gradient-to-r from-pink-500 to-purple-600 text-white font-semibold py-4 px-8 rounded-xl hover:shadow-lg transition-shadow disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Create My Vlog
      </button>
    </div>
  )
}


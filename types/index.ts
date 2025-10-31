export interface Template {
  id: string
  name: string
  description: string
  music: string
  transition: 'crossfade' | 'quickcut' | 'dissolve'
  tone: 'soft' | 'playful' | 'dreamy'
  lut: string
  colorFilter?: string
}

export interface Project {
  id: string
  createdAt: Date
  expiresAt: Date
  templateId: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  clips: Clip[]
  resultUrl?: string
}

export interface Clip {
  id: string
  url: string
  duration: number
  order: number
  highlights?: Highlight[]
}

export interface Highlight {
  id: string
  startTime: number
  endTime: number
  caption?: string
  order: number
}

export type JobStatus = 'queued' | 'preprocessing' | 'analyzing' | 'generating' | 'rendering' | 'completed' | 'failed'

export interface GenerationJob {
  projectId: string
  clips: Array<{
    url: string
    key: string
    duration: number
  }>
  template: Template
}


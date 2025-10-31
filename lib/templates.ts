import { Template } from '@/types'

export const templates: Template[] = [
  {
    id: 'sweet-memories',
    name: 'Sweet Memories',
    description: 'Warm & soft moments with gentle music',
    music: 'gentle-ukulele',
    transition: 'crossfade',
    tone: 'soft',
    lut: 'pastel',
    colorFilter: 'warm',
  },
  {
    id: 'playtime-energy',
    name: 'Playtime Energy',
    description: 'Fun & lively moments with upbeat vibes',
    music: 'upbeat-pop',
    transition: 'quickcut',
    tone: 'playful',
    lut: 'bright',
    colorFilter: 'vibrant',
  },
  {
    id: 'dreamy-evening',
    name: 'Dreamy Evening',
    description: 'Calm & cozy bedtime moments',
    music: 'piano',
    transition: 'dissolve',
    tone: 'dreamy',
    lut: 'dreamy',
    colorFilter: 'soft',
  },
]

export function getTemplate(id: string): Template | undefined {
  return templates.find(t => t.id === id)
}


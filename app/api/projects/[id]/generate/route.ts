import { NextRequest, NextResponse } from 'next/server'
import { addJob } from '@/lib/queue'
import { prisma } from '@/lib/db'
import { getTemplate, templates } from '@/lib/templates'
import axios from 'axios'

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const projectId = params.id
    const body = await request.json()
    const { clipKeys } = body

    if (!clipKeys || !Array.isArray(clipKeys) || clipKeys.length === 0) {
      return NextResponse.json({ error: 'Clip keys are required' }, { status: 400 })
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { clips: true },
    })

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    const template = getTemplate(project.templateId)
    if (!template) {
      return NextResponse.json({ error: 'Invalid template' }, { status: 400 })
    }

    // Update project status
    await prisma.project.update({
      where: { id: projectId },
      data: { status: 'processing' },
    })

    // Prepare clips with metadata
    const USE_LOCAL_STORAGE = !process.env.AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID === 'your_access_key_here'
    
    const clips = await Promise.all(
      clipKeys.map(async (key, index) => {
        // In production, you'd probe the file for duration
        // For MVP, we'll use a default value
        return {
          key,
          url: USE_LOCAL_STORAGE 
            ? `/api/local-file?key=${encodeURIComponent(key)}` 
            : `https://s3.amazonaws.com/bucket/${key}`,
          duration: 10, // Default, should be fetched from actual file
          order: index,
        }
      })
    )

    // Add job to queue
    const job = await addJob({
      projectId,
      clips,
      template,
    })

    return NextResponse.json({
      jobId: job.id,
    })
  } catch (error) {
    console.error('Error starting generation:', error)
    return NextResponse.json({ error: 'Failed to start generation' }, { status: 500 })
  }
}


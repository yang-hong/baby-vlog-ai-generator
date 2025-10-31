import { NextRequest, NextResponse } from 'next/server'
import { getUploadUrl } from '@/lib/s3'
import { prisma } from '@/lib/db'

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const projectId = params.id
    const body = await request.json()
    const { filename } = body

    if (!filename) {
      return NextResponse.json({ error: 'Filename is required' }, { status: 400 })
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
    })

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    const timestamp = Date.now()
    const key = `clips/${projectId}/${timestamp}_${filename}`
    const uploadUrl = await getUploadUrl(key)

    return NextResponse.json({
      uploadUrl,
      key,
    })
  } catch (error) {
    console.error('Error generating upload URL:', error)
    return NextResponse.json({ error: 'Failed to generate upload URL' }, { status: 500 })
  }
}


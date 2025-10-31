import { NextRequest, NextResponse } from 'next/server'
import { getJobStatus, getJobState } from '@/lib/queue'
import { prisma } from '@/lib/db'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const projectId = params.id
    const searchParams = request.nextUrl.searchParams
    const jobId = searchParams.get('jobId')

    if (!jobId) {
      // Return project status directly
      const project = await prisma.project.findUnique({
        where: { id: projectId },
        select: {
          status: true,
          resultUrl: true,
        },
      })

      if (!project) {
        return NextResponse.json({ error: 'Project not found' }, { status: 404 })
      }

      return NextResponse.json({
        status: project.status,
        resultUrl: project.resultUrl,
      })
    }

    const jobStatus = await getJobStatus(jobId)
    if (!jobStatus) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 })
    }

    const projectStatus = jobStatus.state === 'completed' ? 'completed' : 
                         jobStatus.state === 'failed' ? 'failed' : 
                         'processing'

    return NextResponse.json({
      jobId: jobStatus.id,
      status: projectStatus,
      progress: jobStatus.progress,
      resultUrl: jobStatus.result?.url,
      error: jobStatus.failedReason,
    })
  } catch (error) {
    console.error('Error checking status:', error)
    return NextResponse.json({ error: 'Failed to check status' }, { status: 500 })
  }
}


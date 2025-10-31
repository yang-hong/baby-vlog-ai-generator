import { Queue, Worker } from 'bullmq'
import redis from './redis'
import { GenerationJob, JobStatus } from '@/types'

export const videoQueue = new Queue<GenerationJob>('video-processing', {
  connection: redis,
})

export async function addJob(job: GenerationJob) {
  return await videoQueue.add('process-video', job, {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
  })
}

export async function getJobStatus(jobId: string) {
  const job = await videoQueue.getJob(jobId)
  if (!job) return null
  
  return {
    id: job.id,
    state: await job.getState(),
    progress: job.progress,
    result: job.returnvalue,
    failedReason: job.failedReason,
  }
}

export function getJobState(jobState: string): JobStatus {
  const stateMap: Record<string, JobStatus> = {
    'waiting': 'queued',
    'active': 'processing',
    'completed': 'completed',
    'failed': 'failed',
    'delayed': 'queued',
  }
  return stateMap[jobState] || 'queued'
}


import 'dotenv/config' // Load environment variables
import { Worker } from 'bullmq'
import redis from '@/lib/redis'
import { VideoProcessor } from './processor'
import { GenerationJob } from '@/types'
import { prisma } from '@/lib/db'

const worker = new Worker<GenerationJob>(
  'video-processing',
  async (job) => {
    console.log(`Processing job ${job.id} for project ${job.data.projectId}`)
    
    try {
      const processor = new VideoProcessor(job.data)
      const resultUrl = await processor.process()
      
      console.log(`Job ${job.id} completed successfully`)
      return { url: resultUrl }
    } catch (error) {
      console.error(`Job ${job.id} failed:`, error)
      
      // Update project status to failed
      await prisma.project.update({
        where: { id: job.data.projectId },
        data: { status: 'failed' },
      })
      
      throw error
    }
  },
  {
    connection: redis,
    concurrency: 1, // Process one video at a time to avoid resource exhaustion
  }
)

worker.on('completed', (job) => {
  console.log(`Job ${job?.id} has been completed`)
})

worker.on('failed', (job, err) => {
  console.error(`Job ${job?.id} has failed with error:`, err.message)
})

console.log('Video processing worker started')


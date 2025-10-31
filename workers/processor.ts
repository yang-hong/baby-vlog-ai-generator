import ffmpeg from 'fluent-ffmpeg'
import { promises as fs } from 'fs'
import { join, resolve } from 'path'
import OpenAI from 'openai'
import { GenerationJob, Highlight, Template } from '@/types'
import { config } from '@/lib/config'
import { uploadFile } from '@/lib/s3'
import { prisma } from '@/lib/db'
import axios from 'axios'

// Lazy initialize OpenAI client
function getOpenAIClient(): OpenAI {
  const apiKey = config.openai.apiKey || process.env.OPENAI_API_KEY
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not set in environment variables')
  }
  return new OpenAI({ apiKey })
}

// Use project-specific directories to avoid conflicts between concurrent jobs
function getWorkDir(projectId: string): string {
  return join(process.cwd(), 'temp', projectId)
}

function getOutputDir(projectId: string): string {
  return join(process.cwd(), 'output', projectId)
}

export class VideoProcessor {
  private job: GenerationJob
  private projectId: string
  private template: Template
  private allHighlights: Highlight[] = []
  private clipIdMap: Map<number, string> = new Map() // Maps clip index to database Clip ID

  constructor(job: GenerationJob) {
    this.job = job
    this.projectId = job.projectId
    this.template = job.template
  }

  async process(): Promise<string> {
    const startTime = Date.now()
    console.log(`\n🎬 Starting processing for project ${this.projectId}`)
    
    try {
      // Ensure project-specific directories exist
      const WORK_DIR = getWorkDir(this.projectId)
      const OUTPUT_DIR = getOutputDir(this.projectId)
      await this.ensureDirectories(WORK_DIR, OUTPUT_DIR)
      
      // Step 1: Preprocess clips
      console.log(`\n📥 Step 1/5: Preprocessing ${this.job.clips.length} clips...`)
      const processedClips = await this.preprocessClips(WORK_DIR)
      
      // Create/update Clip records in database with actual durations
      await this.ensureClipRecords(processedClips)
      console.log(`✓ Preprocessing complete (${((Date.now() - startTime) / 1000).toFixed(1)}s)`)
      
      // Step 2: Analyze and detect highlights
      console.log(`\n✨ Step 2/5: Detecting highlights...`)
      await this.detectHighlights(processedClips)
      console.log(`✓ Selected ${this.allHighlights.length} highlight segments (${((Date.now() - startTime) / 1000).toFixed(1)}s)`)
      
      // Step 3: Generate captions
      console.log(`\n💬 Step 3/5: Generating captions for ${this.allHighlights.length} segments...`)
      await this.generateCaptions()
      console.log(`✓ Captions generated (${((Date.now() - startTime) / 1000).toFixed(1)}s)`)
      
      // Step 4: Render final video
      console.log(`\n🎞️ Step 4/5: Rendering final video...`)
      const outputUrl = await this.renderVideo(WORK_DIR, OUTPUT_DIR)
      console.log(`✓ Video rendered (${((Date.now() - startTime) / 1000).toFixed(1)}s)`)
      
      // Step 5: Cleanup
      console.log(`\n🧹 Step 5/5: Cleaning up temporary files...`)
      await this.cleanup(WORK_DIR, OUTPUT_DIR)
      console.log(`✓ Cleanup complete`)
      
      const totalTime = ((Date.now() - startTime) / 1000).toFixed(1)
      console.log(`\n🎉 Processing complete in ${totalTime}s! Result: ${outputUrl}\n`)
      
      return outputUrl
    } catch (error) {
      console.error(`\n❌ Error during processing:`, error)
      throw error
    }
  }

  private async ensureDirectories(workDir: string, outputDir: string) {
    await fs.mkdir(workDir, { recursive: true })
    await fs.mkdir(outputDir, { recursive: true })
  }

  private async preprocessClips(workDir: string): Promise<string[]> {
    console.log('Preprocessing clips...')
    const processedFiles: string[] = []
    
    for (const [index, clip] of this.job.clips.entries()) {
      const localFile = join(workDir, `clip_${index}.mp4`)
      const proxyFile = join(workDir, `proxy_${index}.mp4`)
      
      // Download or read clip
      if (clip.url.startsWith('http://') || clip.url.startsWith('https://')) {
        // HTTP download
        const response = await axios.get(clip.url, { responseType: 'arraybuffer' })
        await fs.writeFile(localFile, Buffer.from(response.data))
      } else if (clip.url.startsWith('/api/local-file') || clip.key) {
        // Local file - read directly from storage
        const STORAGE_DIR = join(process.cwd(), 'storage')
        let key: string | null = clip.key || null
        if (!key && clip.url.startsWith('/api/local-file')) {
          // Extract key from URL - handle both URL encoded and plain formats
          try {
            // Try parsing as URL with base
            const urlObj = new URL(clip.url, 'http://localhost')
            key = urlObj.searchParams.get('key')
          } catch {
            // Fallback: manual parsing
            const match = clip.url.match(/key=([^&]+)/)
            key = match ? decodeURIComponent(match[1]) : null
          }
        }
        
        if (!key) {
          throw new Error(`Could not determine storage key for clip ${index}. URL: ${clip.url}`)
        }
        
        const filePath = join(STORAGE_DIR, decodeURIComponent(key))
        
        // Check if file exists
        try {
          await fs.access(filePath)
        } catch {
          throw new Error(`File not found: ${filePath} for clip ${index}`)
        }
        
        await fs.copyFile(filePath, localFile)
        console.log(`Copied local file: ${key} -> ${localFile}`)
      } else {
        throw new Error(`Unsupported URL format: ${clip.url}`)
      }
      
      // Create proxy (downscaled for faster processing)
      try {
        await this.createProxy(localFile, proxyFile)
        processedFiles.push(proxyFile)
        console.log(`  ✓ Created proxy for clip ${index + 1}`)
      } catch (error) {
        console.error(`  ✗ Failed to create proxy for clip ${index + 1}:`, error)
        // Use original file as fallback
        processedFiles.push(localFile)
      }
    }
    
    return processedFiles
  }

  private async createProxy(inputFile: string, outputFile: string): Promise<void> {
    return new Promise((resolve, reject) => {
      ffmpeg(inputFile)
        .videoCodec('libx264')
        .size('720x1280')
        .videoBitrate('2000k')
        .audioCodec('aac')
        .audioBitrate('128k')
        .output(outputFile)
        .on('end', () => resolve())
        .on('error', reject)
        .run()
    })
  }

  private async ensureClipRecords(clipFiles: string[]): Promise<void> {
    console.log('  Creating/updating Clip records in database...')
    
    for (let index = 0; index < this.job.clips.length; index++) {
      const clipMeta = this.job.clips[index]
      const clipFile = clipFiles[index]
      
      // Get actual duration from processed clip
      const duration = await this.getVideoDuration(clipFile)
      
      // Check if clip already exists (by originalKey)
      let clip = await prisma.clip.findFirst({
        where: {
          projectId: this.projectId,
          originalKey: clipMeta.key,
        },
      })
      
      if (clip) {
        // Update existing clip with actual duration
        clip = await prisma.clip.update({
          where: { id: clip.id },
          data: { duration },
        })
      } else {
        // Create new clip record
        clip = await prisma.clip.create({
          data: {
            projectId: this.projectId,
            originalKey: clipMeta.key,
            url: clipMeta.url,
            duration,
            order: index, // Use index as order since it's the upload order
          },
        })
      }
      
      this.clipIdMap.set(index, clip.id)
    }
    
    console.log(`  ✓ Ensured ${this.clipIdMap.size} Clip records`)
  }

  private async detectHighlights(clipFiles: string[]): Promise<void> {
    for (const [index, file] of clipFiles.entries()) {
      console.log(`  Processing clip ${index + 1}/${clipFiles.length}...`)
      const highlights = await this.analyzeClip(file, index)
      this.allHighlights.push(...highlights)
      console.log(`  ✓ Found ${highlights.length} candidate segments`)
    }
    
    // Select best segments to reach ~60 seconds
    console.log(`  Selecting best segments to reach ~60s target...`)
    const selectedHighlights = this.selectBestSegments()
    this.allHighlights = selectedHighlights
    
    // Sort by order
    this.allHighlights.sort((a, b) => a.order - b.order)
    
    const totalDuration = this.allHighlights.reduce((sum, h) => sum + (h.endTime - h.startTime), 0)
    console.log(`  ✓ Selected ${selectedHighlights.length} segments totaling ${totalDuration.toFixed(1)}s`)
  }

  private async analyzeClip(file: string, clipIndex: number): Promise<Highlight[]> {
    // Get video metadata
    const duration = await this.getVideoDuration(file)
    if (!duration) return []
    
    // Analyze motion and audio energy
    const segments = await this.analyzeSegments(file, duration)
    
    const highlights: Highlight[] = []
    segments.forEach((segment, index) => {
      highlights.push({
        id: `${clipIndex}_${index}`,
        startTime: segment.start,
        endTime: segment.end,
        order: clipIndex * 100 + index, // Simple ordering
      } as Highlight)
    })
    
    return highlights
  }

  private async getVideoDuration(file: string): Promise<number> {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(file, (err, metadata) => {
        if (err) {
          reject(err)
          return
        }
        resolve(metadata.format.duration || 0)
      })
    })
  }

  private async analyzeSegments(file: string, duration: number): Promise<Array<{ start: number; end: number; score: number }>> {
    console.log(`  Analyzing ${duration.toFixed(1)}s clip, selecting best segments...`)
    
    // Simplified heuristic: divide clip into segments and use a faster scoring method
    const windowSize = 4 // seconds
    const step = 2 // seconds (larger step = faster)
    const segments: Array<{ start: number; end: number; score: number }> = []
    
    // For MVP, use simple heuristic scoring (in production, use actual frame analysis)
    for (let start = 0; start < duration - windowSize; start += step) {
      const end = Math.min(start + windowSize, duration)
      
      // Simplified scoring: prefer middle segments, add some randomness
      // In production, this would analyze actual motion/audio energy
      const positionScore = 1 - Math.abs((start + end) / 2 - duration / 2) / (duration / 2)
      const randomScore = Math.random() * 0.3 // Add some variety
      const score = positionScore + randomScore
      
      segments.push({ start, end, score })
    }
    
    // Sort by score and return top segments
    segments.sort((a, b) => b.score - a.score)
    const topSegments = segments.slice(0, Math.max(1, Math.ceil(duration / 10))) // At least 1 segment per 10 seconds
    
    console.log(`  Selected ${topSegments.length} segments from ${segments.length} candidates`)
    return topSegments
  }

  private selectBestSegments(): Highlight[] {
    const targetDuration = config.targetOutputDuration
    const selected: Highlight[] = []
    let currentDuration = 0
    
    for (const highlight of this.allHighlights) {
      const segmentDuration = highlight.endTime - highlight.startTime
      
      if (currentDuration + segmentDuration <= targetDuration) {
        selected.push(highlight)
        currentDuration += segmentDuration
      } else {
        // Adjust last segment to fit exactly
        const remaining = targetDuration - currentDuration
        if (remaining > 0.5) { // Only add if more than 0.5 seconds
          selected.push({
            ...highlight,
            endTime: highlight.startTime + remaining,
          })
        }
        break
      }
    }
    
    return selected
  }

  private async generateCaptions(): Promise<void> {
    for (let i = 0; i < this.allHighlights.length; i++) {
      const highlight = this.allHighlights[i]
      try {
        console.log(`  Generating caption ${i + 1}/${this.allHighlights.length}...`)
        const caption = await this.generateCaptionForSegment(highlight)
        highlight.caption = caption
        console.log(`    ✓ "${caption}"`)
      } catch (error) {
        console.error(`    ✗ Failed:`, error)
        highlight.caption = '💕'
      }
    }
  }

  private async generateCaptionForSegment(highlight: Highlight): Promise<string> {
    const clipIndex = Math.floor(highlight.order / 100)
    const clip = this.job.clips[clipIndex]
    
    const prompt = `Write a short cute caption (2-3 words maximum) for a baby vlog scene. 
Context: This is a ${this.template.name} style video, tone should be ${this.template.tone}.
The scene is from ${highlight.startTime.toFixed(1)}s to ${highlight.endTime.toFixed(1)}s in the clip.
Return only the caption text, nothing else.`

    const openai = getOpenAIClient()
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 10,
      temperature: 0.8,
    })

    return response.choices[0]?.message?.content?.trim() || '💕'
  }

  private async renderVideo(workDir: string, outputDir: string): Promise<string> {
    console.log(`  Combining ${this.allHighlights.length} segments with ${this.template.transition} transitions...`)
    console.log(`  Applying ${this.template.lut} color grade...`)
    
    // Ensure output directory exists
    await fs.mkdir(outputDir, { recursive: true })
    
    const outputFile = join(outputDir, `${this.projectId}.mp4`)
    const concatFile = join(workDir, 'concat.txt')
    
    // Create concat file
    await this.createConcatFile(concatFile, workDir)
    
    // Verify concat file exists before rendering
    try {
      await fs.access(concatFile)
      console.log(`  ✓ Verified concat file exists: ${concatFile}`)
    } catch {
      throw new Error(`Concat file does not exist after creation: ${concatFile}`)
    }
    
    // Render with transitions, effects, and captions
    await this.renderWithFFmpeg(concatFile, outputFile)
    
    // Upload final video
    const videoBuffer = await fs.readFile(outputFile)
    const s3Key = `projects/${this.projectId}/result.mp4`
    await uploadFile(s3Key, videoBuffer)
    
    // Determine result URL based on storage type
    const USE_LOCAL_STORAGE = !config.aws.accessKeyId || config.aws.accessKeyId === 'your_access_key_here'
    const resultUrl = USE_LOCAL_STORAGE 
      ? `/api/local-file?key=${encodeURIComponent(s3Key)}`
      : `https://${config.aws.bucket}.s3.${config.aws.region}.amazonaws.com/${s3Key}`
    
    // Update database
    await prisma.project.update({
      where: { id: this.projectId },
      data: {
        status: 'completed',
        resultUrl: resultUrl,
        resultSize: videoBuffer.length,
      },
    })
    
    // Save highlights to database
    console.log(`  Saving ${this.allHighlights.length} highlights to database...`)
    for (const [index, highlight] of this.allHighlights.entries()) {
      const clipIndex = Math.floor(highlight.order / 100)
      const clipId = this.clipIdMap.get(clipIndex)
      
      if (!clipId) {
        console.error(`  ⚠ No Clip ID found for clip index ${clipIndex}, skipping highlight`)
        continue
      }
      
      await prisma.highlight.create({
        data: {
          clipId: clipId,
          startTime: highlight.startTime,
          endTime: highlight.endTime,
          caption: highlight.caption,
          order: index,
        },
      })
    }
    console.log(`  ✓ Saved highlights to database`)
    
    return resultUrl
  }

  private async createConcatFile(concatFile: string, workDir: string): Promise<void> {
    const lines: string[] = []
    
    for (let i = 0; i < this.allHighlights.length; i++) {
      const highlight = this.allHighlights[i]
      const clipIndex = Math.floor(highlight.order / 100)
      const clipFile = join(workDir, `proxy_${clipIndex}.mp4`)
      
      // Use absolute path for concat file (FFmpeg requirement)
      const absoluteClipFile = resolve(clipFile)
      
      // Check if proxy file exists, fallback to original
      let finalClipFile = absoluteClipFile
      try {
        await fs.access(clipFile)
      } catch {
        // Fallback to original clip if proxy doesn't exist
        const originalFile = join(workDir, `clip_${clipIndex}.mp4`)
        finalClipFile = resolve(originalFile)
        console.log(`  ⚠ Using original clip ${clipIndex} (proxy not found)`)
      }
      
      // Escape single quotes in path for FFmpeg
      const escapedPath = finalClipFile.replace(/'/g, "'\\''")
      lines.push(`file '${escapedPath}'`)
      lines.push(`inpoint ${highlight.startTime}`)
      lines.push(`outpoint ${highlight.endTime}`)
    }
    
    const concatContent = lines.join('\n')
    await fs.writeFile(concatFile, concatContent, 'utf8')
    
    // Verify file was written
    try {
      const stats = await fs.stat(concatFile)
      console.log(`  ✓ Created concat file with ${lines.length / 3} segments (${stats.size} bytes)`)
      console.log(`  Concat file path: ${concatFile}`)
    } catch (error) {
      console.error(`  ✗ Failed to verify concat file:`, error)
      throw new Error(`Concat file not created: ${concatFile}`)
    }
  }

  private async renderWithFFmpeg(concatFile: string, outputFile: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const command = ffmpeg(concatFile)
        .inputOptions(['-f', 'concat', '-safe', '0'])
        .videoCodec('libx264')
        .size(`${config.outputResolution.width}x${config.outputResolution.height}`)
        .videoBitrate(config.outputBitrate)
        .audioCodec('aac')
        .audioBitrate('192k')
        .outputOptions([
          '-pix_fmt', 'yuv420p',
          '-r', '30',
          '-movflags', '+faststart', // Web optimizations
          '-y' // Overwrite output file if exists
        ])
        .output(outputFile)
      
      // Build filter chain: color filter + captions
      const filters: string[] = []
      
      // Add color filter based on template
      const colorFilter = this.getColorFilter()
      if (colorFilter) filters.push(colorFilter)
      
      // Add captions
      const captionFilters = this.getCaptionFilters()
      if (captionFilters.length > 0) filters.push(...captionFilters)
      
      // Apply all filters in a chain
      if (filters.length > 0) {
        command.videoFilters(filters.join(','))
      }
      
      command
        .on('start', (cmdline) => {
          console.log(`  FFmpeg started (truncated command)`)
        })
        .on('end', () => {
          console.log('\n  ✓ Rendering complete')
          resolve()
        })
        .on('error', (err, stdout, stderr) => {
          console.error('\n  ✗ FFmpeg error:', err.message)
          if (stderr) console.error('  FFmpeg stderr:', stderr.substring(0, 500))
          reject(err)
        })
        .on('progress', (progress) => {
          if (progress.percent) {
            process.stdout.write(`\r  Rendering: ${Math.round(progress.percent)}%`)
          }
        })
        .run()
    })
  }

  private getColorFilter(): string | null {
    // Return color filter string based on template
    switch (this.template.lut) {
      case 'pastel':
        return 'eq=brightness=0.05:saturation=0.9:contrast=1.1'
      case 'bright':
        return 'eq=brightness=0.1:saturation=1.2:contrast=1.15'
      case 'dreamy':
        return 'eq=brightness=0.03:saturation=0.85:contrast=1.0'
      default:
        return null
    }
  }

  private getCaptionFilters(): string[] {
    // Return array of caption filter strings
    let currentTime = 0
    const captionFilters: string[] = []
    
    this.allHighlights.forEach((highlight) => {
      if (highlight.caption) {
        const duration = highlight.endTime - highlight.startTime
        // Escape special characters in caption text for FFmpeg
        const escapedCaption = highlight.caption.replace(/[\\':]/g, '\\$&')
        const drawtextArgs = `text='${escapedCaption}':fontcolor=white@0.9:fontsize=60:x=(w-tw)/2:y=h-th-100:box=1:boxcolor=black@0.5:enable='between(t\\,${currentTime}\\,${currentTime + duration})'`
        captionFilters.push(`drawtext=${drawtextArgs}`)
      }
      currentTime += highlight.endTime - highlight.startTime
    })
    
    if (captionFilters.length > 0) {
      console.log(`  Prepared ${captionFilters.length} caption overlays`)
    }
    return captionFilters
  }

  private async cleanup(workDir: string, outputDir: string): Promise<void> {
    try {
      await fs.rm(workDir, { recursive: true, force: true })
      // Keep output directory for user access, clean up after 7 days via cron job
    } catch (error) {
      console.error('Cleanup error:', error)
    }
  }
}


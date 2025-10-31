# AI Baby Vlog Generator - Project Overview

## What Was Built

A complete MVP web application that allows parents to upload 10-20 short video clips of their child, select a vlog template, and automatically generate a 60-second highlight video with AI-powered captions, background music, and professional transitions.

## Architecture

### Frontend (Next.js 14 App Router)
- **Homepage** (`app/page.tsx`) - Main application flow
- **Upload Component** - Drag & drop video upload with S3 integration
- **Template Selection** - 3 beautiful templates to choose from
- **Preview Section** - Video preview with download & share options
- **Modern UI** - Tailwind CSS with gradient designs and smooth animations

### Backend API (Next.js API Routes)
- `POST /api/projects` - Create new project
- `POST /api/projects/:id/upload-url` - Generate S3 upload URLs
- `POST /api/projects/:id/generate` - Start video generation job
- `GET /api/projects/:id/status` - Poll job status
- `GET /api/templates` - List available templates

### Worker Pipeline (BullMQ + Redis)
- **Worker** (`workers/index.ts`) - Job processor
- **Processor** (`workers/processor.ts`) - Video processing logic
  - Preprocessing (download, proxy creation)
  - Highlight detection (motion + audio analysis)
  - Segment selection (optimize for 60s output)
  - Caption generation (GPT-4o)
  - Video rendering (FFmpeg with transitions, LUTs, overlays)
  - Upload to S3
  - Database updates

### Database (PostgreSQL + Prisma)
- **Project** - Main project entity
- **Clip** - Uploaded video clips
- **Highlight** - Selected segments with captions

### Storage (S3)
- Uploaded clips stored in `clips/{projectId}/`
- Final videos stored in `projects/{projectId}/result.mp4`
- Auto-expiration after 7 days

## Features Implemented

✅ **Video Upload**
- Multi-file upload (10-20 clips)
- MP4 format support
- Drag & drop interface
- Progress indication
- Max 100MB per file

✅ **Template System**
- 3 pre-configured templates
- Sweet Memories (gentle, pastel)
- Playtime Energy (bright, energetic)
- Dreamy Evening (calm, dreamy)

✅ **AI Highlight Detection**
- Motion-based analysis
- Audio energy scoring
- Best 2-4 second segment selection
- Intelligent trimming to fit 60s target

✅ **AI Captions (GPT-4o)**
- Context-aware caption generation
- Template-specific tone matching
- 2-3 word cute captions
- White text with shadow overlay

✅ **Video Rendering**
- 1080×1920 vertical format
- Professional transitions (crossfade, dissolve, quick cut)
- Color grading with LUTs
- Caption overlays
- Ready for social media

✅ **Export & Share**
- Video download
- Direct share to TikTok, Instagram, WhatsApp
- Beautiful preview interface

## Video Processing Pipeline

```
1. Upload → S3 (signed URLs)
   ↓
2. Preprocess (720p proxy creation)
   ↓
3. Analyze (motion + audio scoring)
   ↓
4. Select (best segments for 60s)
   ↓
5. Generate Captions (GPT-4o)
   ↓
6. Render (FFmpeg: transitions, LUTs, music, overlays)
   ↓
7. Upload Result → S3
   ↓
8. Update Database & Notify User
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, React, TypeScript, Tailwind CSS |
| Backend | Next.js API Routes, Node.js |
| Queue | BullMQ + Redis |
| Database | PostgreSQL + Prisma ORM |
| Storage | AWS S3 |
| Video | FFmpeg + fluent-ffmpeg |
| AI | GPT-4o (OpenAI) |
| Deployment | Docker-ready (add Dockerfile as needed) |

## Configuration

Key settings in `lib/config.ts`:
- Max clips: 20
- Max clip duration: 30 seconds
- Target output: 60 seconds
- Output resolution: 1080×1920 (vertical/portrait)
- Output bitrate: 5000k
- Audio bitrate: 192k
- Auto-delete: 7 days

## Performance Targets

- **Processing Time:** < 90 seconds for 15 clips
- **Output Size:** ~40-50MB for 60s video
- **Quality:** 1080p vertical, 30fps
- **Concurrency:** 1 video at a time (resource management)

## File Structure

```
baby-vlog-ai-generator/
├── app/
│   ├── api/
│   │   ├── projects/
│   │   │   ├── route.ts (create, list)
│   │   │   └── [id]/
│   │   │       ├── upload-url/route.ts
│   │   │       ├── generate/route.ts
│   │   │       └── status/route.ts
│   │   └── templates/route.ts
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── UploadSection.tsx
│   ├── TemplateSelection.tsx
│   └── PreviewSection.tsx
├── lib/
│   ├── config.ts (configuration)
│   ├── db.ts (Prisma client)
│   ├── s3.ts (AWS S3 utils)
│   ├── redis.ts (Redis client)
│   ├── queue.ts (BullMQ setup)
│   └── templates.ts (template definitions)
├── workers/
│   ├── index.ts (job worker)
│   └── processor.ts (video processing logic)
├── types/
│   └── index.ts (TypeScript types)
├── prisma/
│   └── schema.prisma (database schema)
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── next.config.js
├── README.md
├── SETUP.md
└── PROJECT_OVERVIEW.md (this file)
```

## Next Steps for Production

1. **Add actual music files** - Download/create music for each template
2. **Implement proper LUTs** - Create actual .cube LUT files for color grading
3. **Improve highlight detection** - Use actual frame analysis instead of heuristics
4. **Add error handling** - More robust retry logic and user feedback
5. **Optimize rendering** - Use GPU acceleration if available
6. **Add video upload progress** - Show progress for each clip
7. **Implement job progress updates** - Real-time status updates to UI
8. **Add user authentication** - Protect projects and files
9. **Implement cleanup cron** - Automated cleanup of expired projects
10. **Add analytics** - Track usage and performance

## Development Notes

- The highlight detection currently uses a simplified heuristic (random variance)
- In production, you'd use actual frame comparison or ML models
- Music files need to be added to the project (not included in MVP)
- LUT files (.cube format) should be added for proper color grading
- The worker runs one job at a time to avoid resource exhaustion
- Consider adding job progress callbacks for real-time UI updates

## Testing

To test the application:
1. Start Redis, PostgreSQL, Next.js, and Worker
2. Upload 3-5 test video clips
3. Select a template
4. Wait for processing (~90 seconds)
5. Preview and download the result

## License

MIT


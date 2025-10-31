# AI Baby Vlog Generator

Create beautiful 60-second baby vlog videos with AI-powered highlights, auto captions, and stylish templates.

## Features

- 📤 Upload 10-20 short video clips (≤30s each)
- 🎨 Choose from 3 stunning templates (Sweet Memories, Playtime Energy, Dreamy Evening)
- ✨ AI-powered highlight detection (best 2-4s segments)
- 🎵 Automatic background music matching template mood
- 💬 GPT-4o generated cute captions
- 🎬 Professional transitions and color grading
- 📱 Ready to share on TikTok, Instagram, WhatsApp

## Tech Stack

- **Frontend:** Next.js 14 + React + TypeScript + Tailwind CSS
- **Backend:** Next.js API Routes + Node.js
- **Database:** PostgreSQL (Prisma ORM)
- **Queue:** Redis + BullMQ
- **Storage:** AWS S3 / Cloudflare R2
- **Video Processing:** FFmpeg
- **AI:** GPT-4o (OpenAI)

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL database
- Redis server
- FFmpeg installed system-wide
- AWS S3 credentials (or compatible S3 service)

### Installation

1. **Clone and install dependencies:**
```bash
npm install
```

2. **Setup environment variables:**
```bash
cp .env.example .env
# Edit .env with your credentials
```

3. **Setup database:**
```bash
npx prisma generate
npx prisma db push
```

4. **Install FFmpeg (if not already installed):**
```bash
# macOS
brew install ffmpeg

# Ubuntu/Debian
sudo apt-get install ffmpeg

# Windows (using chocolatey)
choco install ffmpeg
```

5. **Start Redis:**
```bash
# macOS
brew services start redis

# Linux
sudo systemctl start redis

# Docker
docker run -d -p 6379:6379 redis
```

### Running the Application

1. **Start the Next.js app:**
```bash
npm run dev
```

2. **Start the worker (in a separate terminal):**
```bash
npm run worker
```

3. **Open your browser:**
Visit [http://localhost:3000](http://localhost:3000)

## Project Structure

```
.
├── app/
│   ├── api/              # API routes
│   │   ├── projects/
│   │   └── templates/
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/           # React components
│   ├── UploadSection.tsx
│   ├── TemplateSelection.tsx
│   └── PreviewSection.tsx
├── lib/                  # Utilities
│   ├── config.ts
│   ├── db.ts
│   ├── s3.ts
│   ├── redis.ts
│   ├── queue.ts
│   └── templates.ts
├── workers/              # Background job processing
│   ├── index.ts
│   └── processor.ts
├── types/                # TypeScript types
│   └── index.ts
└── prisma/               # Database schema
    └── schema.prisma
```

## API Endpoints

- `POST /api/projects` - Create a new project
- `POST /api/projects/:id/upload-url` - Get signed S3 upload URL
- `POST /api/projects/:id/generate` - Start video generation
- `GET /api/projects/:id/status` - Check job status
- `GET /api/templates` - List available templates

## Video Processing Pipeline

1. **Preprocess:** Download clips, create 720p proxy files
2. **Analyze:** Detect best segments using motion + audio analysis
3. **Select:** Choose segments totaling ~60 seconds
4. **Caption:** Generate GPT-4o captions for each segment
5. **Render:** Combine with transitions, LUTs, music, overlays
6. **Upload:** Save to S3, update database

## Templates

| Template | Music | Transition | Tone | LUT |
|----------|-------|------------|------|-----|
| Sweet Memories | Gentle ukulele | Crossfade | Warm & soft | Pastel |
| Playtime Energy | Upbeat pop | Quick cut | Fun & lively | Bright |
| Dreamy Evening | Piano | Dissolve | Calm & cozy | Dreamy |

## Configuration

Key settings in `lib/config.ts`:
- Max clips: 20
- Max clip duration: 30s
- Target output: 60s
- Output resolution: 1080×1920 (vertical)
- Auto-delete after: 7 days

## Environment Variables

See `.env.example` for required variables:
- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_HOST` - Redis host (default: localhost)
- `REDIS_PORT` - Redis port (default: 6379)
- `AWS_ACCESS_KEY_ID` - AWS credentials
- `AWS_SECRET_ACCESS_KEY` - AWS credentials
- `AWS_REGION` - AWS region
- `AWS_S3_BUCKET` - S3 bucket name
- `OPENAI_API_KEY` - OpenAI API key

## Performance

- End-to-end processing: ~90 seconds for 15 clips
- Output bitrate: 5000k
- Audio bitrate: 192k
- FPS: 30

## Development

```bash
# Run linter
npm run lint

# Generate Prisma client
npx prisma generate

# View database
npx prisma studio
```

## Production Deployment

1. Build the app: `npm run build`
2. Start the app: `npm start`
3. Run worker separately or use a process manager like PM2
4. Ensure FFmpeg and Redis are available
5. Configure environment variables
6. Set up database backups
7. Configure S3 bucket policies

## License

MIT

## Support

For issues and questions, please open a GitHub issue.


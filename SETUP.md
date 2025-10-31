# Environment Setup

Create a `.env` file in the root directory with the following variables:

```bash
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/baby_vlog?schema=public"

# Redis
REDIS_HOST="localhost"
REDIS_PORT="6379"

# AWS S3 (or compatible service like Cloudflare R2)
AWS_ACCESS_KEY_ID="your_access_key"
AWS_SECRET_ACCESS_KEY="your_secret_key"
AWS_REGION="us-east-1"
AWS_S3_BUCKET="baby-vlog-assets"

# OpenAI
OPENAI_API_KEY="sk-proj-your_openai_api_key_here"

# Next.js
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

## Quick Start Commands

```bash
# Install dependencies
npm install

# Setup database
npx prisma generate
npx prisma db push

# Start development server (terminal 1)
npm run dev

# Start worker (terminal 2)
npm run worker
```

Then open http://localhost:3000 in your browser.


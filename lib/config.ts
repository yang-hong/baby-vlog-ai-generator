export const config = {
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
  },
  aws: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
    region: process.env.AWS_REGION || 'us-east-1',
    bucket: process.env.AWS_S3_BUCKET || 'baby-vlog-assets',
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
  },
  maxClips: 20,
  maxClipDuration: 30, // seconds
  targetOutputDuration: 60, // seconds
  outputResolution: { width: 1080, height: 1920 },
  outputBitrate: '5000k',
  cleanupAfterDays: 7,
}


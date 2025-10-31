import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { config } from './config'
import { promises as fs } from 'fs'
import { join } from 'path'

const USE_LOCAL_STORAGE = !config.aws.accessKeyId || config.aws.accessKeyId === 'your_access_key_here'

let s3Client: S3Client | null = null

if (!USE_LOCAL_STORAGE) {
  s3Client = new S3Client({
    region: config.aws.region,
    credentials: {
      accessKeyId: config.aws.accessKeyId,
      secretAccessKey: config.aws.secretAccessKey,
    },
  })
}

const STORAGE_DIR = join(process.cwd(), 'storage')

async function ensureStorageDir() {
  if (USE_LOCAL_STORAGE) {
    await fs.mkdir(STORAGE_DIR, { recursive: true })
  }
}

export async function getUploadUrl(key: string): Promise<string> {
  if (USE_LOCAL_STORAGE) {
    // For local storage, return a URL that we'll handle in the upload endpoint
    return `/api/local-upload?key=${encodeURIComponent(key)}`
  }
  
  const command = new PutObjectCommand({
    Bucket: config.aws.bucket,
    Key: key,
    ContentType: 'video/mp4',
  })
  
  return await getSignedUrl(s3Client!, command, { expiresIn: 3600 })
}

export async function getDownloadUrl(key: string): Promise<string> {
  if (USE_LOCAL_STORAGE) {
    return `/api/local-file?key=${encodeURIComponent(key)}`
  }
  
  const command = new GetObjectCommand({
    Bucket: config.aws.bucket,
    Key: key,
  })
  
  return await getSignedUrl(s3Client!, command, { expiresIn: 3600 })
}

export async function uploadFile(key: string, body: Buffer, contentType: string = 'video/mp4'): Promise<void> {
  if (USE_LOCAL_STORAGE) {
    await ensureStorageDir()
    const filePath = join(STORAGE_DIR, key)
    await fs.mkdir(join(filePath, '..'), { recursive: true })
    await fs.writeFile(filePath, body)
    return
  }
  
  const command = new PutObjectCommand({
    Bucket: config.aws.bucket,
    Key: key,
    Body: body,
    ContentType: contentType,
  })
  
  await s3Client!.send(command)
}

export function getS3Url(key: string): string {
  if (USE_LOCAL_STORAGE) {
    return `/api/local-file?key=${encodeURIComponent(key)}`
  }
  return `s3://${config.aws.bucket}/${key}`
}

export async function getLocalFile(key: string): Promise<Buffer | null> {
  if (USE_LOCAL_STORAGE) {
    const filePath = join(STORAGE_DIR, key)
    try {
      return await fs.readFile(filePath)
    } catch {
      return null
    }
  }
  return null
}


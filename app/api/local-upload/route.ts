import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import { join } from 'path'

const STORAGE_DIR = join(process.cwd(), 'storage')

export async function POST(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const key = searchParams.get('key')

    if (!key) {
      return NextResponse.json({ error: 'Key is required' }, { status: 400 })
    }

    const body = await request.arrayBuffer()
    const filePath = join(STORAGE_DIR, key)

    // Ensure directory exists
    await fs.mkdir(join(filePath, '..'), { recursive: true })

    // Write file
    await fs.writeFile(filePath, Buffer.from(body))

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
  }
}


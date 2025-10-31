'use client'

interface PreviewSectionProps {
  resultUrl: string
}

export default function PreviewSection({ resultUrl }: PreviewSectionProps) {
  const handleDownload = () => {
    const link = document.createElement('a')
    link.href = resultUrl
    link.download = 'baby-vlog.mp4'
    link.click()
  }

  const handleShare = (platform: string) => {
    const text = encodeURIComponent('Check out this adorable baby vlog I created! 🎬')
    const url = encodeURIComponent(resultUrl)
    
    const urls: Record<string, string> = {
      tiktok: `https://www.tiktok.com/upload?video_url=${url}`,
      instagram: `https://www.instagram.com/create/select/`,
      whatsapp: `https://wa.me/?text=${text}%20${url}`,
    }
    
    window.open(urls[platform], '_blank')
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold mb-2">Your Vlog is Ready! 🎉</h2>
        <p className="text-gray-600">Preview your beautiful video below</p>
      </div>

      <div className="bg-white rounded-2xl shadow-lg p-6">
        <video
          src={resultUrl}
          controls
          className="w-full rounded-lg mb-6"
          style={{ aspectRatio: '9/16', objectFit: 'contain' }}
        >
          Your browser does not support the video tag.
        </video>

        <div className="space-y-4">
          <button
            onClick={handleDownload}
            className="w-full bg-gradient-to-r from-pink-500 to-purple-600 text-white font-semibold py-3 px-6 rounded-lg hover:shadow-lg transition-shadow"
          >
            📥 Download Video
          </button>

          <div className="grid grid-cols-3 gap-4">
            <button
              onClick={() => handleShare('tiktok')}
              className="bg-black text-white font-semibold py-3 px-4 rounded-lg hover:bg-gray-800 transition-colors"
            >
              TikTok
            </button>
            <button
              onClick={() => handleShare('instagram')}
              className="bg-gradient-to-r from-purple-600 to-pink-600 text-white font-semibold py-3 px-4 rounded-lg hover:shadow-lg transition-shadow"
            >
              Instagram
            </button>
            <button
              onClick={() => handleShare('whatsapp')}
              className="bg-green-500 text-white font-semibold py-3 px-4 rounded-lg hover:bg-green-600 transition-colors"
            >
              WhatsApp
            </button>
          </div>
        </div>
      </div>

      <div className="bg-pink-50 border border-pink-200 rounded-lg p-4 text-sm text-gray-600">
        <p>⚠️ Your video will be automatically deleted after 7 days.</p>
      </div>
    </div>
  )
}


'use client'

import Image from 'next/image'
import { CirclePlay } from 'lucide-react'
import { useState } from 'react'

export function VideoPodcastPlayer({ youtubeId }: { youtubeId: string }) {
  const [playing, setPlaying] = useState(false)

  if (playing) {
    return (
      <iframe
        title="Video podcast örneği — Tess ve Sawyer"
        src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className="aspect-video w-full rounded-lg border border-border bg-black"
      />
    )
  }

  return (
    <button type="button" onClick={() => setPlaying(true)}
      aria-label="Tess ve Sawyer örneğini YouTube oynatıcısında izle"
      className="group relative block aspect-video w-full overflow-hidden rounded-lg border border-border bg-black focus-visible:ring-2 focus-visible:ring-primary">
      <Image src="/podcast-video-demo.jpg" alt="" fill sizes="(max-width: 1023px) 90vw, 45vw" className="object-cover opacity-85 transition group-hover:opacity-100" />
      <span className="absolute inset-0 grid place-items-center">
        <span className="flex items-center gap-2 rounded-full bg-black/80 px-4 py-2 font-semibold text-white">
          <CirclePlay size={24} aria-hidden="true" /> Örneği izle
        </span>
      </span>
    </button>
  )
}

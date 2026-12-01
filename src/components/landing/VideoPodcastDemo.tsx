import Link from 'next/link'
import { VideoPodcastPlayer } from './VideoPodcastPlayer'

export const VIDEO_PODCAST_EXAMPLE_ID = 'fnQaUhKf0jU'

export function VideoPodcastDemo({ showAction = true }: { showAction?: boolean }) {
  return (
    <section aria-labelledby="video-podcast-ornek" className="grid items-center gap-6 rounded-xl border border-border bg-secondary p-5 sm:p-7 lg:grid-cols-2">
      <div className="space-y-3">
        <h2 id="video-podcast-ornek" className="text-2xl font-semibold">Murat ve Elif mikrofon başında</h2>
        <p className="max-w-md leading-relaxed text-gray-300">
          Podcastyap’ta hazırlanan ses kaydıyla üretilen 9 dakika 16 saniyelik örneği izle.
          Konuşan sunucu değiştikçe kamera da değişiyor.
        </p>
        {showAction && <Link href="/video-podcast" className="primary-btn mt-2">Video podcast yap</Link>}
      </div>
      <VideoPodcastPlayer youtubeId={VIDEO_PODCAST_EXAMPLE_ID} />
    </section>
  )
}

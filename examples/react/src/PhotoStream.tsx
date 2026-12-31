import { LaneFlow } from '@laneflow/react'
import { useCallback, useState } from 'react'

/** A photo from the Lorem Picsum API (https://picsum.photos). */
export interface Photo {
  id: string
  author: string
  width: number
  height: number
}

const API = 'https://picsum.photos'
const LIMIT = 30

/** Loads one page of photos. Picsum reports each photo's real size, so ratios are exact. */
async function fetchPhotos(page: number, signal?: AbortSignal): Promise<Photo[]> {
  const response = await fetch(
    `${API}/v2/list?page=${page}&limit=${LIMIT}`,
    signal ? { signal } : {},
  )
  if (!response.ok) throw new Error(`Picsum answered ${response.status}`)
  const photos = (await response.json()) as Photo[]
  return photos.map(({ id, author, width, height }) => ({ id, author, width, height }))
}

/**
 * A photo stream that loads pages from a real API while you scroll, keeps
 * every photo in its own format and stops when the API has no more photos.
 * A failed page shows a retry button; the flow asks again on the next scroll.
 */
export function PhotoStream() {
  const [photos, setPhotos] = useState<Photo[]>([])
  const [exhausted, setExhausted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadMore = useCallback(async () => {
    const page = Math.floor(photos.length / LIMIT) + 1
    try {
      const next = await fetchPhotos(page)
      setError(null)
      if (next.length === 0) setExhausted(true)
      else
        setPhotos((loaded) =>
          loaded.length === (page - 1) * LIMIT ? [...loaded, ...next] : loaded,
        )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
      // Rejecting lets the flow ask again later.
      throw cause
    }
  }, [photos.length])

  return (
    <div className="photos">
      <div className="photos-frame">
        <LaneFlow
          id="photos"
          label="Photos"
          items={photos}
          getKey={(photo) => photo.id}
          getAspectRatio={(photo) => photo.width / photo.height}
          lanes={{ 0: 2, 720: 3, 1100: 4 }}
          gap={8}
          padding={8}
          exhausted={exhausted}
          onEndReached={loadMore}
          serverCount={0}
        >
          {(photo, info) => (
            <figure className="photo">
              <img
                src={`${API}/id/${photo.id}/${Math.round(info.width * 2)}/${Math.round(info.height * 2)}`}
                alt={`Lorem Picsum ${photo.id} by ${photo.author}`}
                width={Math.round(info.width)}
                height={Math.round(info.height)}
                loading="lazy"
                decoding="async"
              />
              <figcaption>{photo.author}</figcaption>
            </figure>
          )}
        </LaneFlow>
      </div>
      <p className="photos-status" aria-live="polite">
        {error ? (
          <>
            Could not load photos ({error}).{' '}
            <button type="button" onClick={() => loadMore().catch(() => {})}>
              Retry
            </button>
          </>
        ) : exhausted ? (
          `All ${photos.length} photos shown.`
        ) : (
          `${photos.length} photos loaded from picsum.photos.`
        )}
      </p>
    </div>
  )
}

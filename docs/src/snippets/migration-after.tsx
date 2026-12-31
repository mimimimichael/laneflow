import { LaneFlow } from '@laneflow/react'
import type { ReactNode } from 'react'

interface Photo {
  id: string
  url: string
  width: number
  height: number
}

declare const photos: Photo[]
declare const exhausted: boolean
declare function loadMore(): Promise<void>
declare function PhotoTile(props: Photo): ReactNode

export const view = (
  <div style={{ position: 'relative', height: 600 }}>
    <LaneFlow
      label="Photos"
      items={photos}
      getKey={(photo) => photo.id}
      getAspectRatio={(photo) => photo.width / photo.height}
      lanes={{ 0: 1, 480: 2, 720: 3 }}
      gap={16}
      padding={16}
      drift={{ speed: 120 }}
      exhausted={exhausted}
      onEndReached={loadMore}
    >
      {(photo) => <PhotoTile {...photo} />}
    </LaneFlow>
  </div>
)

import type { ComponentType } from 'react'
import type { AmbientId, SceneId } from '../types'
import { Fireside } from './Fireside'
import { ForestMorning } from './ForestMorning'
import { LibraryNight } from './LibraryNight'
import { RainyWindow } from './RainyWindow'
import { SeasideDusk } from './SeasideDusk'
import { SnowyCabin } from './SnowyCabin'

export type SceneInfo = {
  id: SceneId
  name: string
  /** Colour of text drawn straight on the scene (wordmark, stats). */
  chrome: 'light' | 'dark'
  pairsWith: AmbientId
  /** One line under the greeting that sets the mood. */
  mood: string
  Component: ComponentType
}

export const SCENES: SceneInfo[] = [
  { id: 'rain', name: 'Rainy window', chrome: 'light', pairsWith: 'rain', mood: 'Rain on the glass and nowhere else to be.', Component: RainyWindow },
  { id: 'fireside', name: 'Fireside', chrome: 'light', pairsWith: 'fire', mood: 'The fire’s going. Pull up a chair.', Component: Fireside },
  { id: 'forest', name: 'Forest morning', chrome: 'dark', pairsWith: 'birds', mood: 'Fresh air, birdsong and a clean page.', Component: ForestMorning },
  { id: 'seaside', name: 'Seaside dusk', chrome: 'light', pairsWith: 'waves', mood: 'The tide comes in one wave at a time. So can you.', Component: SeasideDusk },
  { id: 'library', name: 'Library at night', chrome: 'light', pairsWith: 'fire', mood: 'The stacks are quiet tonight.', Component: LibraryNight },
  { id: 'snow', name: 'Snowy cabin', chrome: 'light', pairsWith: 'fire', mood: 'Snowing outside, warm in here.', Component: SnowyCabin },
]

export function sceneById(id: SceneId): SceneInfo {
  return SCENES.find((s) => s.id === id) ?? SCENES[0]
}

export function Scene({ id, still = false }: { id: SceneId; still?: boolean }) {
  const { Component } = sceneById(id)
  return (
    <>
      <div className={still ? 'scene scene--still' : 'scene'}>
        <Component />
      </div>
      {/* warm pool of desk-lamp light over the wallpaper */}
      {!still && <div className="lamplight" aria-hidden="true" />}
    </>
  )
}

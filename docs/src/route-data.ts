// Starlight route middleware: the sidebar and the previous/next links of a
// framework page show only that framework's track. Shared pages keep every
// track in the sidebar, and the framework picker shows the reader's one.

import type { StarlightRouteData } from '@astrojs/starlight/route-data'
import { defineRouteMiddleware } from '@astrojs/starlight/route-data'
import { frameworkOfSlug, frameworks } from '../sidebar.mjs'

type SidebarEntry = StarlightRouteData['sidebar'][number]
type Link = Extract<SidebarEntry, { type: 'link' }>

const trackLabels = new Set(frameworks.map((framework) => framework.label))

/** True for a top-level group that is another framework's track. */
const isOtherTrack = (entry: SidebarEntry, keep: string) =>
  entry.type === 'group' && trackLabels.has(entry.label) && entry.label !== keep

const flatten = (entries: SidebarEntry[]): Link[] =>
  entries.flatMap((entry) => (entry.type === 'group' ? flatten(entry.entries) : [entry]))

export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute
  const current = frameworkOfSlug(route.id)
  // Previous/next links of shared pages lead through the default track.
  const keep = (current ?? frameworks[0]).label
  const ownTrack = route.sidebar.filter((entry) => !isOtherTrack(entry, keep))
  if (current) route.sidebar = ownTrack

  const links = flatten(ownTrack)
  const index = links.findIndex((link) => link.isCurrent)
  if (index === -1) return
  route.pagination = { prev: links[index - 1], next: links[index + 1] }
})

#!/usr/bin/env node
// Rejects AI tool attribution in a pull request description (PR_BODY).
import { findToolAttribution } from './tool-attribution.mjs'

const attribution = findToolAttribution(process.env.PR_BODY ?? '')

if (attribution) {
  console.error(
    `::error::Remove tool attribution from the pull request description: "${attribution}"`,
  )
  process.exit(1)
}

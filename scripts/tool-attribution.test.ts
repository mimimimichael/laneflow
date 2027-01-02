import { describe, expect, it } from 'vitest'
import { findToolAttribution } from './tool-attribution.mjs'

describe('tool attribution', () => {
  it.each([
    'feat: add lanes\n\nCo-Authored-By: Claude <noreply@anthropic.com>',
    'fix: scroll\n\nCo-authored-by: Copilot <copilot@github.com>',
    'docs: guide\n\nCo-Authored-By: OpenAI Codex <codex@openai.com>',
    'chore: deps\n\nGenerated with [Claude Code]',
    'chore: deps\n\nGenerated with Cursor',
    'chore: deps\n\n🤖 Generated with some tool',
  ])('rejects %s', (text) => {
    expect(findToolAttribution(text)).not.toBeNull()
  })

  it.each([
    'feat: add lanes',
    'fix: scroll position when the cursor leaves the flow',
    'docs: guide\n\nCo-Authored-By: Jane Doe <jane@example.com>',
    'docs: guide\n\nGenerated with care',
  ])('allows %s', (text) => {
    expect(findToolAttribution(text)).toBeNull()
  })
})

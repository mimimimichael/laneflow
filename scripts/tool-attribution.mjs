// Tool attribution is not allowed in repository output: no Co-Authored-By
// trailer for an AI coding tool and no generated-by footer.
const TOOL_NAMES = [
  'claude',
  'anthropic',
  'openai',
  'chatgpt',
  'codex',
  'copilot',
  'cursor',
  'gemini',
  'windsurf',
  'aider',
  'devin',
  'opencode',
]

const TOOLS = TOOL_NAMES.join('|')

export const ATTRIBUTION_PATTERNS = [
  new RegExp(`^\\s*co-authored-by:.*\\b(${TOOLS})\\b`, 'im'),
  new RegExp(`generated with \\[?(${TOOLS})(?: code| cli)?\\]?`, 'im'),
  /🤖\s*generated with/im,
]

/** Returns the first attribution match in `text`, or null when there is none. */
export function findToolAttribution(text) {
  for (const pattern of ATTRIBUTION_PATTERNS) {
    const match = text.match(pattern)
    if (match) return match[0].trim()
  }
  return null
}

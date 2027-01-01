// Tool attribution is not allowed in commit messages: no Co-Authored-By
// trailer for a tool and no generated-by footer.
const ATTRIBUTION = [
  /^\s*co-authored-by:.*\b(claude|anthropic)\b/im,
  /🤖\s*generated with/im,
  /generated with \[?claude code\]?/im,
]

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'no-tool-attribution': ({ raw }) => {
          const match = ATTRIBUTION.map((pattern) => raw.match(pattern)).find(Boolean)
          if (match) return [false, `remove tool attribution: "${match[0].trim()}"`]
          return [true]
        },
      },
    },
  ],
  rules: {
    // Commit bodies and footers are prose; GitHub wraps them at will, and
    // dependabot writes long lines. Only the header is held to the limit.
    'body-max-line-length': [0],
    'footer-max-line-length': [0],
    // Dependabot writes "chore(deps): Bump ..."; sentence case is fine.
    'subject-case': [2, 'never', ['pascal-case', 'upper-case']],
    'no-tool-attribution': [2, 'always'],
  },
}

import { findToolAttribution } from './scripts/tool-attribution.mjs'

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'no-tool-attribution': ({ raw }) => {
          const attribution = findToolAttribution(raw)
          if (attribution) return [false, `remove tool attribution: "${attribution}"`]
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

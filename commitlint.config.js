export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Commit bodies and footers are prose; GitHub wraps them at will, and
    // dependabot writes long lines. Only the header is held to the limit.
    'body-max-line-length': [0],
    'footer-max-line-length': [0],
    // Dependabot writes "chore(deps): Bump ..."; sentence case is fine.
    'subject-case': [2, 'never', ['pascal-case', 'upper-case']],
  },
}

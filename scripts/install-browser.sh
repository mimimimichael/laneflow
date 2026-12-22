#!/usr/bin/env bash
# Installs a Playwright browser and its system packages in CI. Package mirrors
# and downloads fail now and then, so the install gets three attempts.
set -u
for attempt in 1 2 3; do
  pnpm exec playwright install --with-deps "$1" && exit 0
  echo "Attempt $attempt to install $1 failed." >&2
  sleep $((attempt * 15))
done
exit 1

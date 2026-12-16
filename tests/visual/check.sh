#!/bin/sh
set -eu
# Keep Chromium, fonts and system libraries identical on Linux and in CI.
mkdir -p .next/cache coverage/visual
rm -rf coverage/expected coverage/pack
node tests/visual/baselines.mjs

# Detach hard-linked twins before Playwright can update a single reference.
update=false
for arg do
  case "$arg" in
    -u|--update-snapshots|--update-snapshots=*)
      update=true
      mv coverage/expected coverage/pack
      cp -rp coverage/pack coverage/expected
      rm -rf coverage/pack
      break
      ;;
  esac
done

docker run --rm --init --shm-size=1g --user "$(id -u):$(id -g)" \
  -e HOME=/tmp -e NEXT_TELEMETRY_DISABLED=1 \
  -v "$PWD:/work:ro" -w /work \
  --tmpfs /work/.next/cache:mode=1777 \
  -v "$PWD/.source:/work/.source" \
  -v "$PWD/coverage:/work/coverage" \
  mcr.microsoft.com/playwright:v1.61.1-noble@sha256:5b8f294aff9041b7191c34a4bab3ac270157a28774d4b0660e9743297b697e48 \
  node_modules/.bin/playwright test "$@"

if "$update"; then
  node tests/visual/pack.mjs
  rm -rf coverage/pack
fi

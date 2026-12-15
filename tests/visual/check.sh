#!/bin/sh
set -eu
# Keep Chromium, fonts and system libraries identical on Linux and in CI.
mkdir -p .next/cache coverage/visual
rm -rf coverage/expected coverage/pack
mkdir coverage/expected
for archive in tests/visual/baseline/*.tar.zst; do
  tar --zstd -xf "$archive" -C coverage/expected
done

# Detach hard-linked twins before Playwright can update a single reference.
update=false
for arg do
  if [ "$arg" = --update-snapshots ]; then
    update=true
    mv coverage/expected coverage/pack
    cp -r coverage/pack coverage/expected
    rm -rf coverage/pack
    break
  fi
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
  root=$PWD
  export LC_ALL=C
  cd coverage/pack
  for component in "$root"/components/ui/warcraftcn/*.tsx; do
    slug=$(basename "$component" .tsx)
    tar --mtime=@0 --owner=0 --group=0 --numeric-owner --mode=644 \
      -I "zstd -12 --long=26" -cf "$root/tests/visual/baseline/$slug.tar.zst" -- "$slug"-*/*
  done
  cd "$root"
  rm -rf coverage/pack
fi

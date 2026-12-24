#!/usr/bin/env bash
# Puts Skia for iOS in <skia-dir>: from this repository's release of it, or by
# building it (over 20 min for one target) and adding it to that release.
# A release and not an Actions cache, which GitHub removes after 7 days without
# use: https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching
# The release is named after build-skia-ios.sh, so a change there makes a new one.
# Needs GH_TOKEN with contents: write, GITHUB_REPOSITORY and SOURCE_SHA.
# Usage: get-skia-ios.sh <skia-dir> <device|simulator>
set -euo pipefail

skia_dir=$1
target=$2
scripts=$(cd "$(dirname "$0")" && pwd)
tag=skia-ios-$(shasum -a 256 "$scripts/build-skia-ios.sh" | cut -c1-16)
asset=skia-$target.tar.gz
export GH_REPO=$GITHUB_REPOSITORY

published() {
  gh release view "$tag" --json assets --jq '.assets[].name' | grep -qx "$asset"
}

mkdir -p "$skia_dir"
if published; then
  gh release download "$tag" --pattern "$asset" --output - | tar xz -C "$skia_dir"
else
  test -s "$skia_dir/out/$target/libskia.a" || "$scripts/build-skia-ios.sh" "$skia_dir" "$target"
  archive=$(mktemp -d)/$asset
  (cd "$skia_dir" && tar czf "$archive" include modules src "out/$target"/*.a)
  # Two jobs can get here together: the first one creates and uploads.
  gh release view "$tag" > /dev/null || gh release create "$tag" --latest=false --target "$SOURCE_SHA" \
    --title "Skia for iOS (build dependency)" \
    --notes "Static libraries and headers that core/scripts/build-skia-ios.sh made. The iPad build downloads them; this is not a version of the app." \
    || gh release view "$tag" > /dev/null
  published || gh release upload "$tag" "$archive" || published
fi
test -s "$skia_dir/out/$target/libskia.a"

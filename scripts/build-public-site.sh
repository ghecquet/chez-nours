#!/usr/bin/env bash
set -euo pipefail

output=${1:?Usage: bash scripts/build-public-site.sh OUTPUT_DIRECTORY}
mkdir -p "$output"
output=$(cd "$output" && pwd)
cd "$(dirname "$0")/.."

mkdir -p "$output/booking/public/assets" "$output/tv-guide"
cp index.html styles.css analytics.js analytics-config.js analytics.css CNAME .nojekyll "$output/"
cp -R assets "$output/"
cp -R booking/public/conditions-generales-de-vente "$output/"
cp booking/public/property-media.css "$output/booking/public/"
cp -R booking/public/fonts "$output/booking/public/"
cp -R booking/public/assets/property "$output/booking/public/assets/"
cp tv-guide/index.html tv-guide/guide.css tv-guide/guide-config.js tv-guide/guide.js tv-guide/chez-nours.jpeg "$output/tv-guide/"

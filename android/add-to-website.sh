#!/usr/bin/env bash
# Puts the installation file on a built website: add-to-website.sh <ooooffice.apk> <dist>
# Three things have to agree, so they are done together: the file, its number in version.json (which makes the update pop
# up), and the website vouching for its key in assetlinks.json (without that the app shows an address bar).
set -euo pipefail
apk=$1; dist=$2; tools=$(ls -d "$ANDROID_HOME"/build-tools/36.* | tail -1)
number=$("$tools/aapt2" dump badging "$apk" | sed -n "s/^package: name='org.ooooffice.app' versionCode='\([0-9]*\)'.*/\1/p")
print=$("$tools/apksigner" verify --print-certs "$apk" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p' | tr a-f A-F | sed 's/../&:/g; s/:$//')
[ -n "$number" ] && [ "${#print}" = 95 ] || { echo "::error::This is not a signed Ooooffice app: $apk"; exit 1; }
cp "$apk" "$dist/ooooffice.apk"
jq -c --argjson number "$number" '.apk = $number' "$dist/version.json" > "$dist/version.new"; mv "$dist/version.new" "$dist/version.json"
mkdir -p "$dist/.well-known"
jq -n --arg print "$print" '[{relation: ["delegate_permission/common.handle_all_urls"], target: {namespace: "android_app", package_name: "org.ooooffice.app", sha256_cert_fingerprints: [$print]}}]' > "$dist/.well-known/assetlinks.json"
echo "::notice::App version $number is on the website ($(du -h "$apk" | cut -f1)), key $(echo "$print" | cut -c1-11)…"

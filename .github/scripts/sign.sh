#!/usr/bin/env bash
set -euo pipefail
tools="$ANDROID_HOME/build-tools/36.0.0"
cert=.github/release-cert.pem
: "${PVE_SIGNING_KEY:?Set PVE_SIGNING_KEY in Actions secrets}"
umask 077
key=$(mktemp "$RUNNER_TEMP/remote.XXXXXX")
trap 'rm -f "$key"' EXIT
printf '%s\n' "$PVE_SIGNING_KEY" | openssl pkcs8 -topk8 -nocrypt -outform DER -out "$key"
unset PVE_SIGNING_KEY
expected=$(openssl x509 -in "$cert" -outform DER | sha256sum | cut -d' ' -f1)

sign_release() {
  local input=$1 apk=$2 code=$3 version=$4 actual
  "$tools/apksigner" sign --key "$key" --cert "$cert" --v4-signing-enabled false --out "$apk" "$input"
  "$tools/apksigner" verify --verbose --print-certs "$apk" | tee "$RUNNER_TEMP/verify.txt"
  actual=$(awk '/^Signer #[0-9]+ certificate SHA-256 digest:/{print $NF}' "$RUNNER_TEMP/verify.txt")
  [[ "$expected" == "$actual" ]]
  "$tools/zipalign" -c -P 16 4 "$apk"
  "$tools/aapt" dump badging "$apk" > "$RUNNER_TEMP/badging.txt"
  grep -F "package: name='com.zotincolin.pveremote' versionCode='$code' versionName='$version'" "$RUNNER_TEMP/badging.txt"
  unzip -tq "$apk" assets/www/index.html
}
mkdir output
sign_release unsigned.apk output/PVE-Remote.apk "$CODE" "$VERSION"
if [[ -f baseline.apk ]]; then
  sign_release baseline.apk upgrade-test.apk 1000 0.1.0-test
fi
cd output
sha256sum PVE-Remote.apk | tee SHA256SUMS >> "$GITHUB_STEP_SUMMARY"

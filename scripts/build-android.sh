#!/usr/bin/env bash
# Small Android WebView wrapper; requires Android SDK build-tools 34, platform 34 and JDK 17+.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
if [[ -z "$SDK" || ! -f "$SDK/platforms/android-34/android.jar" ]]; then
  echo 'Set ANDROID_SDK_ROOT to an Android SDK containing platforms/android-34.' >&2; exit 1
fi
TOOLS="${ANDROID_BUILD_TOOLS:-$SDK/build-tools/34.0.0}"
if [[ ! -x "$TOOLS/aapt2" || ! -f "$TOOLS/lib/d8.jar" || ! -x "$TOOLS/zipalign" || ! -f "$TOOLS/lib/apksigner.jar" ]]; then
  echo 'Install Android SDK build-tools 34.0.0 or set ANDROID_BUILD_TOOLS.' >&2; exit 1
fi
if [[ -n "${JAVA_HOME:-}" ]]; then export PATH="$JAVA_HOME/bin:$PATH"; fi
for tool in java keytool zip unzip npm; do command -v "$tool" >/dev/null || { echo "Missing: $tool" >&2; exit 1; }; done
if ! command -v javac >/dev/null && [[ -z "${ECJ_JAR:-}" ]]; then
  echo 'Install a full JDK (javac), or set ECJ_JAR to the Eclipse Java compiler.' >&2; exit 1
fi
TEMP="$(mktemp -d "${TMPDIR:-/tmp}/khet-apk.XXXXXXXX")"
trap 'rm -rf "$TEMP"' EXIT
cd "$ROOT"
KHET_PACKAGE_BUILD=1 npm run build
mkdir -p "$TEMP/assets/www" "$TEMP/classes" "$TEMP/dex" "$ROOT/release"
cp -R dist/. "$TEMP/assets/www/"
"$TOOLS/aapt2" compile --dir android-app/res -o "$TEMP/res.zip"
"$TOOLS/aapt2" link -I "$SDK/platforms/android-34/android.jar" --manifest android-app/AndroidManifest.xml \
  --min-sdk-version 26 --target-sdk-version 34 --version-code 1 --version-name '3.1.0' \
  -A "$TEMP/assets" -o "$TEMP/unsigned.apk" "$TEMP/res.zip"
SOURCES=(android-app/src/com/raisaliky/khet/*.java)
if command -v javac >/dev/null; then
  javac -source 8 -target 8 -bootclasspath "$SDK/platforms/android-34/android.jar" -d "$TEMP/classes" "${SOURCES[@]}"
else
  java -jar "$ECJ_JAR" -source 1.8 -target 1.8 -bootclasspath "$SDK/platforms/android-34/android.jar" -d "$TEMP/classes" "${SOURCES[@]}"
fi
mapfile -t CLASSES < <(find "$TEMP/classes" -name '*.class' -type f | sort)
java -cp "$TOOLS/lib/d8.jar" com.android.tools.r8.D8 --min-api 26 --lib "$SDK/platforms/android-34/android.jar" --output "$TEMP/dex" "${CLASSES[@]}"
(cd "$TEMP/dex" && zip -q "$TEMP/unsigned.apk" classes.dex)
"$TOOLS/zipalign" -f 4 "$TEMP/unsigned.apk" "$TEMP/aligned.apk"
# Test-only key stays in the temporary directory and is destroyed at exit.
# Builds signed with a different key cannot update an earlier installation.
keytool -genkeypair -keystore "$TEMP/debug.keystore" -storepass android -keypass android \
  -alias khet-debug -keyalg RSA -keysize 2048 -validity 3650 -dname 'CN=Khet Development Build' -noprompt >/dev/null 2>&1
java -jar "$TOOLS/lib/apksigner.jar" sign --ks "$TEMP/debug.keystore" --ks-key-alias khet-debug \
  --ks-pass pass:android --key-pass pass:android --out "$TEMP/Khet-Android-debug.apk" "$TEMP/aligned.apk"
java -jar "$TOOLS/lib/apksigner.jar" verify --verbose "$TEMP/Khet-Android-debug.apk"
cp "$TEMP/Khet-Android-debug.apk" "$ROOT/release/Khet-Android-debug.apk"
echo "Android test APK: $ROOT/release/Khet-Android-debug.apk"

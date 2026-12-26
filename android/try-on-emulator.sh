#!/usr/bin/env bash
# Installs the app on a simulated Android phone, opens it and takes pictures. Runs on GitHub's build machines.
set -euo pipefail
apk=$1; image="system-images;android-35;google_apis_playstore;x86_64"
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
mkdir -p shots
sudo chmod 666 /dev/kvm
sdkmanager --install "$image" emulator platform-tools > shots/sdk.txt 2>&1 || { tail -5 shots/sdk.txt; exit 1; }
echo no | avdmanager create avd -n phone -k "$image" -d pixel_6 --force > /dev/null
emulator -avd phone -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 4096 -cores 4 > shots/emulator.txt 2>&1 &
trap 'adb emu kill > /dev/null 2>&1 || true' EXIT
adb wait-for-device
timeout 300 bash -c 'until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d "\r")" = 1 ]; do sleep 2; done'
# Until the app is on Google Play the website does not vouch for it yet, so Chrome would show its address bar.
# Here Chrome is told to take the website's word for it, to see the app as people will. It also skips its own welcome pages.
adb shell am set-debug-app --persistent com.android.chrome
adb shell 'echo "chrome --disable-fre --no-default-browser-check --no-first-run --disable-digital-asset-link-verification-for-url=https://ooooffice.org" > /data/local/tmp/chrome-command-line'
adb install -r "$apk"
adb shell am start -W -n org.ooooffice.app/.OfficeActivity | tee shots/start.txt
shot() { adb exec-out screencap -p > "shots/$1.png"; }
sleep 4; shot 1-opening
sleep 50; shot 2-office
adb shell dumpsys activity activities | grep -E "ResumedActivity|mCurrentFocus" | tee shots/activity.txt || true
adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 && adb pull /sdcard/ui.xml shots/ui.xml > /dev/null || true
adb logcat -d -b crash > shots/crash.txt || true
if grep -q "org.ooooffice.app" shots/crash.txt; then echo "::error::The app crashed"; cat shots/crash.txt; exit 1; fi
echo "::notice::In front: $(grep -m1 -o 'com[^ ]*/[^ }]*' shots/activity.txt)"
echo "::notice::On screen: $(grep -o 'text="[^"]\{3,\}"' shots/ui.xml 2>/dev/null | head -25 | tr '\n' ' ' | cut -c1-1500)"
sudo apt-get install -y imagemagick > /dev/null 2>&1
for n in 1-opening 2-office; do
  convert "shots/$n.png" -resize 640x640 -quality 38 "shots/$n.jpg"
  base64 -w0 "shots/$n.jpg" | fold -w 3500 > "shots/$n.b64"; echo >> "shots/$n.b64"
  i=0; while read -r line; do i=$((i+1)); kind=notice; [ "$n" = 2-office ] && kind=warning; echo "::$kind title=$n-$(printf %02d $i)::$line"; done < "shots/$n.b64"
done

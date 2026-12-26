#!/usr/bin/env bash
# Installs the app on a simulated Android phone, opens it and takes pictures. Runs on GitHub's build machines.
set -euo pipefail
apk=$1; image="system-images;android-34;google_apis;x86_64"
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
# Both tools have to agree on where the simulated phone lives.
export ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME" shots; step=start
trap 'code=$?; [ $code = 0 ] || echo "::error::Stopped at: $step. $(tail -n 6 shots/log.txt 2>/dev/null | tr "\n" " " | cut -c1-1500)"; adb emu kill > /dev/null 2>&1 || true' EXIT
begin() { step=$1; echo "== $(date +%T) $1"; }
begin "installing the phone"
sudo chmod 666 /dev/kvm
timeout 300 sdkmanager --install "$image" emulator > shots/log.txt 2>&1 < /dev/null
begin "creating the phone"
echo no | timeout 60 avdmanager create avd -n phone -k "$image" -d pixel_6 --force > shots/log.txt 2>&1
begin "starting the phone"
# First, so the phone knows this computer's key and does not ask for permission on a screen nobody sees.
timeout 30 adb start-server > /dev/null 2>&1; adb devices > /dev/null
nohup emulator -avd phone -no-window -no-audio -no-boot-anim -no-snapshot -no-metrics -gpu swiftshader_indirect -memory 4096 -cores 4 > shots/log.txt 2>&1 < /dev/null &
timeout 120 adb wait-for-device
timeout 300 bash -c 'until [ "$(timeout 10 adb shell getprop sys.boot_completed 2>/dev/null | tr -d "\r")" = 1 ]; do sleep 2; done'
begin "installing the app"
echo "::notice::$(timeout 20 adb shell dumpsys package com.android.chrome | grep -m1 versionName | xargs || true) (Chrome on the simulated phone)"
# Until the app is on Google Play the website does not vouch for it yet, so Chrome would show its address bar.
# Here Chrome is told to take the website's word for it, to see the app as people will. It also skips its own welcome pages.
timeout 30 adb shell am set-debug-app --persistent com.android.chrome
timeout 30 adb shell 'echo "chrome --disable-fre --no-default-browser-check --no-first-run --disable-digital-asset-link-verification-for-url=https://ooooffice.org" > /data/local/tmp/chrome-command-line'
# Android's own "Viewing full screen" hint would cover the picture.
timeout 20 adb shell settings put secure immersive_mode_confirmations confirmed
timeout 120 adb install -r "$apk"
begin "opening the app"
timeout 60 adb shell am start -n org.ooooffice.app/.OfficeActivity
shot() { timeout 30 adb exec-out screencap -p > "shots/$1.png"; }
sleep 5; shot 1-opening
sleep 5; shot 2-office
begin "looking at the result"
echo "::notice::Screen: $(timeout 20 adb shell dumpsys window displays | grep -m1 -oE 'cur=[0-9]+x[0-9]+' || echo unknown) (wide means sideways)"
timeout 30 adb shell dumpsys activity activities | grep -E "ResumedActivity" | tee shots/activity.txt || true
timeout 40 adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 && timeout 30 adb pull /sdcard/ui.xml shots/ui.xml > /dev/null || true
timeout 30 adb logcat -d -b crash > shots/crash.txt || true
if grep -q "org.ooooffice.app" shots/crash.txt; then echo "::error::The app crashed: $(head -c 1500 shots/crash.txt | tr '\n' ' ')"; exit 1; fi
echo "::notice::In front: $(grep -m1 -o 'com[^ ]*/[^ }]*' shots/activity.txt || echo unknown)"
echo "::notice::On screen: $(grep -oE '(text|content-desc)="[^"]{3,}"' shots/ui.xml 2>/dev/null | head -25 | tr '\n' ' ' | cut -c1-1500)"
begin "asking Chrome"
timeout 20 adb forward tcp:9333 localabstract:chrome_devtools_remote; timeout 20 adb reverse tcp:4173 tcp:4173
timeout 200 node android/temp-probe.mjs || echo "::error::probe stopped"
{ sudo apt-get update && sudo apt-get install -y imagemagick; } > shots/apt.txt 2>&1
if [ -s shots/3-branch.png ]; then n=3-branch; convert "shots/$n.png" -resize 1000x1000 -quality 45 "shots/$n.jpg"
base64 -w0 "shots/$n.jpg" | fold -w 3500 > "shots/$n.b64"; echo >> "shots/$n.b64"
i=0; while read -r line; do i=$((i+1)); echo "::warning title=$n-$(printf %02d $i)::$line"; done < "shots/$n.b64"; fi
if [ -s shots/4-canvas.jpg ]; then convert shots/4-canvas.jpg -resize 640x640 -quality 40 shots/4c.jpg; base64 -w0 shots/4c.jpg | fold -w 3500 > shots/4c.b64; echo >> shots/4c.b64
i=0; while read -r line; do i=$((i+1)); echo "::notice title=4-canvas-$(printf %02d $i)::$line"; done < shots/4c.b64; fi

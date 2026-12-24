#!/bin/bash
# Installs the APK on an Android TV emulator and drives it with real remote key presses.
set -e
P=ca.jaybeehan.deadice
key() { for k in "$@"; do adb shell input keyevent "$k"; sleep 1; done; }
OK=KEYCODE_DPAD_CENTER; DOWN=KEYCODE_DPAD_DOWN; BACK=KEYCODE_BACK
adb install -r DeadIce.apk
adb logcat -c
adb shell am start -W -c android.intent.category.LEANBACK_LAUNCHER -a android.intent.action.MAIN -n $P/.MainActivity
for i in $(seq 40); do adb logcat -d -s DeadIce | grep -q 'DEADICE ready' && break; sleep 2; done
adb logcat -d -s DeadIce | grep 'DEADICE ready'
sleep 3; adb exec-out screencap -p > tv-1-title.png
key $OK $DOWN $OK $OK          # new campaign, Grande Prairie, Normal
key $OK $OK $OK $OK            # how to play
sleep 1; adb exec-out screencap -p > tv-2-map.png
key $BACK $OK                  # end turn
for i in $(seq 30); do adb logcat -d -s DeadIce | grep -q 'saved turn 2' && break; sleep 2; done
adb exec-out screencap -p > tv-3-turn2.png
adb logcat -d -s DeadIce
date; adb shell date; adb shell pidof $P || echo 'APP IS NOT RUNNING'
adb shell dumpsys activity activities | grep -E 'ResumedActivity|topResumed' || true
adb logcat -d -b all | grep -E 'Killing|Force stopping|has died|died|am_kill|am_crash|am_proc_died|AndroidRuntime|F DEBUG|F libc|Fatal signal|ackage.*webview|installPackage|PACKAGE_REPLACED|lowmemorykiller' | tail -60 | sed 's/^/DIAG /' || true
adb shell dumpsys activity exit-info $P | head -30 | sed 's/^/DIAG /'
adb logcat -d -s DeadIce | grep -q 'font true'
adb logcat -d -s DeadIce | grep -q 'saved turn 2'
adb shell am force-stop $P; adb shell am start -W -n $P/.MainActivity; sleep 8
adb exec-out screencap -p > tv-4-continue.png
key $OK; sleep 1; adb logcat -d -s DeadIce | grep 'loaded turn 2'   # Continue brings the save back
if adb logcat -d -s DeadIce | grep -iE 'Uncaught|Error'; then exit 1; fi
echo "TV test passed"

#!/bin/bash
# Installs the APK on an Android TV emulator and drives it with real remote key presses.
set -e
P=ca.jaybeehan.deadice
key() { for k in "$@"; do adb shell input keyevent "$k"; sleep 1; done; }
OK=KEYCODE_DPAD_CENTER; DOWN=KEYCODE_DPAD_DOWN; BACK=KEYCODE_BACK
saves() { adb root >/dev/null 2>&1 || true; sleep 2; adb wait-for-device; adb shell "cat /data/data/$P/shared_prefs/saves.xml" 2>/dev/null || true; }
adb install -r DeadIce.apk
adb logcat -c
adb shell am start -W -c android.intent.category.LEANBACK_LAUNCHER -a android.intent.action.MAIN -n $P/.MainActivity
for i in $(seq 40); do adb logcat -d -s DeadIce | grep -q 'DEADICE ready' && break; sleep 2; done
adb logcat -d -s DeadIce | grep 'DEADICE ready'
sleep 3; adb exec-out screencap -p > tv-1-title.png
key $OK $DOWN $OK $OK          # new campaign, Grande Prairie, Normal
key $OK $OK $OK $OK            # how to play
sleep 1; adb exec-out screencap -p > tv-2-map.png
key $BACK $OK; sleep 12        # end turn
adb exec-out screencap -p > tv-3-turn2.png
S=$(saves); echo "$S" | head -c 400
echo "$S" | grep -q 'turn&quot;:2'
adb shell am force-stop $P; adb shell am start -W -n $P/.MainActivity; sleep 8
adb exec-out screencap -p > tv-4-continue.png
if adb logcat -d -s DeadIce | grep -iE 'Uncaught|Error'; then exit 1; fi
echo "TV test passed"

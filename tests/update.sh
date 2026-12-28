#!/bin/bash
# Installs an old copy, plays a little, presses "Check for updates" and checks the published version really replaces it, saves and all.
# Usage: bash tests/update.sh tv|phone
set -e
P=ca.jaybeehan.deadice; K=$1; N=90
shot() { N=$((N+1)); adb exec-out screencap -p > "$K-$N-$1.png"; }
log() { adb logcat -d -s DeadIce; }
has() { for i in $(seq "${2:-30}"); do log | grep -q "$1" && return 0; sleep 2; done; echo "NOT SEEN: $1"; log | tail -30; shot missing; return 1; }
. tests/tap.sh
ver() { adb shell dumpsys package $P | grep -o 'versionCode=[0-9]*' | head -1 | cut -d= -f2; }
adb uninstall $P || true; adb install DeadIce-old.apk; [ "$(ver)" = 1 ]
adb logcat -c; adb shell am start -W -n $P/.MainActivity; has 'DEADICE ready' 40; sleep 4
tap 'Quick game'; tap 'Normal'; has 'saved turn 1'; adb shell am force-stop $P
adb logcat -c; adb shell am start -W -n $P/.MainActivity; has 'DEADICE ready' 40; sleep 4
tap 'Settings'; shot settings; tap 'Check for updates'; has 'update [ef]' 30; sleep 1; shot offline       # usually still offline here
adb shell cmd connectivity airplane-mode disable || true; adb shell svc wifi enable || true
for i in $(seq 40); do adb shell ping -c1 -W2 github.com >/dev/null 2>&1 && break; sleep 3; done; sleep 5
if ! log | grep -q 'update found'; then tap 'Try again'; has 'update found' 30; fi; shot found
tap 'Update now'; has 'update permission' 10; shot permission
adb shell appops set $P REQUEST_INSTALL_PACKAGES allow; sleep 2
if ! adb shell pidof $P >/dev/null; then echo "NOTE: Android restarted the app after the permission change"; adb logcat -c; adb shell am start -W -n $P/.MainActivity; has 'DEADICE ready' 40; sleep 4; tap 'Settings'; tap 'Check for updates'; has 'update found'; tap 'Update now'; else tap 'Try again'; fi
has 'update confirm' 30; sleep 3; shot confirm
tap '^(update|install)$' last
for i in $(seq 40); do [ "$(ver)" != 1 ] && break; sleep 2; done; echo "UPDATED from 1 to $(ver)"; [ "$(ver)" -gt 1 ]
sleep 3; adb logcat -c; adb shell am start -W -n $P/.MainActivity; has 'DEADICE ready' 40; sleep 4; shot updated
tap 'Continue'; has 'loaded turn 1'
echo "UPDATE test passed"

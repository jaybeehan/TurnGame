#!/bin/bash
# Installs the APK on an Android TV emulator, drives it with real remote key presses and photographs every screen.
set -e
P=ca.jaybeehan.deadice
key() { for k in "$@"; do adb shell input keyevent "$k"; sleep 1; done; }
OK=KEYCODE_DPAD_CENTER; DOWN=KEYCODE_DPAD_DOWN; UP=KEYCODE_DPAD_UP; LEFT=KEYCODE_DPAD_LEFT; RIGHT=KEYCODE_DPAD_RIGHT; BACK=KEYCODE_BACK
N=0; shot() { N=$((N+1)); adb exec-out screencap -p > "tv-$(printf %02d $N)-$1.png"; }
log() { adb logcat -d -s DeadIce; }
has() { for i in $(seq "${2:-30}"); do log | grep -q "$1" && return 0; sleep 2; done; echo "NOT SEEN: $1"; log | tail -30; adb shell dumpsys activity exit-info $P | head -20; shot missing; return 1; }
launch() { adb shell am start -W -c android.intent.category.LEANBACK_LAUNCHER -a android.intent.action.MAIN -n $P/.MainActivity; }
# A fresh emulator updates Google Play services, which restarts apps mid-test. Go offline first.
adb shell svc wifi disable || true; adb shell cmd connectivity airplane-mode enable || true; adb shell pm disable-user --user 0 com.android.vending || true
sleep 30
adb install -r DeadIce.apk
adb logcat -c; launch; has 'DEADICE ready' 40; has 'font true'; sleep 3
adb shell dumpsys package com.google.android.webview | grep -m1 versionName || true
shot title
key $DOWN $OK; shot rules; key $DOWN $OK; shot start; key $DOWN $OK; shot difficulty; key $OK; shot length; key $OK; sleep 1; shot firsttime_help
key $OK; shot map                       # Grande Prairie, Normal, Standard, with the first-turn guide
key $OK; shot town; key $OK; shot targets; key $OK; shot army; key $BACK $BACK
key $DOWN $OK; shot recruit; key $OK $BACK $DOWN $DOWN $OK; shot build; key $BACK $BACK
key $BACK; shot menu; key $DOWN $DOWN $OK; sleep 1; shot trade; key $BACK
key $BACK $DOWN $DOWN $DOWN $OK; sleep 1; shot rivals; key $BACK
key KEYCODE_MEDIA_PLAY_PAUSE; shot playkey; key $OK; has 'saved turn 2'; sleep 1; shot turn2
R=$(log | grep -c 'DEADICE ready')
key KEYCODE_HOME; sleep 4; launch; sleep 3; shot back_from_home      # leave and come back: same game, no restart
[ "$(log | grep -c 'DEADICE ready')" = "$R" ] || echo "NOTE: Android restarted the app while it was in the background"
adb shell am force-stop $P; adb logcat -c; launch; has 'DEADICE ready'; sleep 3; shot continue
key $OK; has 'loaded turn 2'
key $BACK $DOWN $DOWN $DOWN $DOWN $DOWN $DOWN $OK; sleep 1; shot settings; key $BACK
adb shell am force-stop $P; adb logcat -c; launch; has 'DEADICE ready'; sleep 3
key $DOWN $DOWN $DOWN $DOWN; shot title_watch; key $OK; key $RIGHT $RIGHT         # watch mode plays a real game on the TV
for i in $(seq 14); do sleep 5; shot watch; done
has 'end turn [2-9]' 60
key $BACK; has 'watch stopped' 5; sleep 6; shot title_again                # the real campaign must still be there
adb logcat -c; key $OK; has 'loaded turn 2'; key $BACK $UP $OK; sleep 2; shot title_quit
key $DOWN $DOWN $OK $DOWN $DOWN $OK; sleep 1; shot practice_map; key $BACK $UP $OK; sleep 2; shot title_after_practice
key $DOWN $OK; sleep 1; shot quick_menu; key $OK; sleep 1; shot quick_map; key $OK $DOWN $OK; shot quick_reinforce; key $OK; shot quick_placed; key $BACK $BACK $BACK; shot quick_turnmenu; key $UP $OK; sleep 2; shot title_quick
key $BACK; sleep 4; adb shell dumpsys activity activities | grep -E 'ResumedActivity' | grep -q $P && { echo "Back on the title should leave the app"; exit 1; }
if log | grep -iE 'Uncaught|TypeError|SyntaxError|ReferenceError'; then exit 1; fi
python3 tests/tvcheck.py tv-*.png
echo "TV test passed"

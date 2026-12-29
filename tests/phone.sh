#!/bin/bash
# Installs the APK on an Android phone emulator and plays with real finger taps, finding buttons by the words on them.
set -e
P=ca.jaybeehan.deadice
N=0; shot() { N=$((N+1)); adb exec-out screencap -p > "phone-$(printf %02d $N)-$1.png"; }
log() { adb logcat -d -s DeadIce; }
has() { for i in $(seq "${2:-30}"); do log | grep -q "$1" && return 0; sleep 2; done; echo "NOT SEEN: $1"; log | tail -20; shot missing; return 1; }
. tests/tap.sh
adb shell svc wifi disable || true; adb shell cmd connectivity airplane-mode enable || true; adb shell pm disable-user --user 0 com.android.vending || true; sleep 30
adb shell settings put global hide_error_dialogs 1 || true; adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true   # the emulator itself sometimes stalls
adb shell settings put secure immersive_mode_confirmations confirmed || true
adb install -r DeadIce.apk; adb logcat -c
adb shell am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n $P/.MainActivity
has 'DEADICE ready' 40; has 'touch (' 5; sleep 4; shot title
tap 'New campaign'; shot rules; tap 'Full'; shot start; tap 'Grande Prairie'; tap 'Grande Prairie'; tap 'Normal'; tap 'Standard'; tap 'Show me around'; shot map
tap 'March or attack'; tap 'Attack High Level'; shot army; tap 'Attack'; sleep 3; shot taken
tap 'Menu'; shot menu; tap 'End turn' last; has 'saved turn 2'; sleep 1; shot turn2
adb shell input keyevent KEYCODE_BACK; sleep 1; shot back_gesture
adb shell input keyevent KEYCODE_BACK; sleep 1
turn() { adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation "$1"; sleep 4; }
turn 1; shot sideways; R=$(log | grep -c 'DEADICE ready'); [ "$R" = 1 ] || { echo "NOT KEPT: turning the phone restarted the game"; exit 1; }
tap 'Menu'; shot sideways_menu; adb shell input keyevent KEYCODE_BACK; sleep 1; turn 0; shot upright_again
adb shell am force-stop $P; adb logcat -c; adb shell am start -W -n $P/.MainActivity; has 'DEADICE ready'; sleep 4; tap 'Continue'; has 'loaded turn 2'; shot continued
tap 'Menu'; tap 'Save and quit'; tap 'New campaign'; tap 'Practice for the full rules'; shot practice; tap 'Menu'; tap 'Leave practice'; tap 'Quick game'; tap 'Normal'; shot quick; tap 'Add fighters'; shot quick_reinforce; tap 'Put 3 here'; shot quick_placed; tap 'Back'; tap 'Menu'; tap 'Place them for me'; sleep 2; shot quick_done
if log | grep -iE 'Uncaught|TypeError|SyntaxError|ReferenceError'; then exit 1; fi
echo "PHONE test passed"

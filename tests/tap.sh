# Shared by the emulator tests. tap the element whose text starts with $1; add "last" for the one on top, in a window
tap() { # tap the element whose text starts with $1; add "last" for the one on top, in a window
  for i in 1 2 3 4 5 6; do
    adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1 || true; adb exec-out cat /sdcard/u.xml > u.xml || true
    XY=$(python3 - "$1" "$2" <<'PY'
import re,sys
try: s=open('u.xml',encoding='utf8').read()
except Exception: s=''
for m in sorted(re.finditer(r'<node [^>]*>',s),key=lambda m:-m.start() if sys.argv[2]=='last' else m.start()):
    n=m.group(0); t=re.search(r' text="([^"]*)"',n); b=re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n)
    if t and b and re.match(sys.argv[1],t.group(1).strip(),re.I if sys.argv[1].startswith('^') else 0):
        x,y,X,Y=map(int,b.groups())
        if X>x and Y>y: print((x+X)//2,(y+Y)//2); break
PY
)
    [ -n "$XY" ] && { adb shell input tap $XY; sleep 1; return 0; }; sleep 2
  done
  echo "NOT FOUND ON SCREEN: $1"; shot missing; return 1; }

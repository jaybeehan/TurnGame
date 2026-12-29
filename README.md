# Dead Ice

A turn-based conquest game for Android TV, set in the ruined towns of Alberta. One player against four rivals, played entirely with the TV remote.

![Map](docs/map.png)
![Battle](docs/battle.png)

## Install on your TV

1. On the TV, install **Downloader** (by AFTVnews) from the Play Store.
2. Allow it to install apps: Settings > Apps > Security & restrictions > Unknown sources. The path varies a little by brand.
3. In Downloader, enter:
   `https://github.com/jaybeehan/TurnGame/releases/latest/download/DeadIce.apk`
4. Open the file and install. Dead Ice shows up with your other apps.

Or from a computer with adb: `adb connect TV_IP` then `adb install -r DeadIce.apk`.

To update later, open **Settings > Check for updates** in the game. New versions install over the old one and keep your saves. The game only goes online when you press that button.

## On a phone or tablet

The same APK works. Open the download address in the phone's browser and install it. Phones get their own layouts, upright and sideways, with bigger text and touch controls: tap a town, then tap what to do. Saves stay on each device.

## Two sets of rules

**Simple** is what quick games use, and the first choice for a campaign. Attack up to twice (three times in winter), place your new fighters, done. There is one kind of fighter, and the number on a town is how many are there. No supplies, buildings, trading or marching: troops in quiet towns head to the front by themselves. Green rings are towns you can take, red rings are your towns in danger.

**Full** adds scrap, food, fuel, buildings, trading, marching and the long campaign. Pick it under New campaign. There is a short **practice game** for it in the same menu. It never touches your saves.

Battles are the same in both.

## Quick game

Twelve towns, two rivals, six turns, simple rules. Hold 8 towns to win outright, or have the most when time runs out.

## Controls

| Button | What it does |
| --- | --- |
| Arrows | Look around the map, move through menus |
| OK | Choose, give orders |
| Back | Go back. On the map, opens the menu with End turn |
| Play/Pause | Opens the same menu |

A gamepad works too (D-pad, A, B, Start).

## How the full rules play

- Hold 20 of 28 towns, or wipe out all four rivals.
- Scrap pays for troops and buildings, food feeds people, fuel pays for attacks.
- Each extra attack in the same turn costs more fuel than the last. Spare food or scrap can be traded.
- At 13 towns, the rivals stop fighting each other and team up against you (Normal and Hard).
- Seasons matter. Winter halves food but makes attacks nearly free.
- Battles run up to five rounds of Rush, Hold and Flank, with a read on what the enemy is likely to do.
- Five starting towns, three difficulty levels, standard or long campaigns (a long one has a second act: the Convoy invades over the Saskatchewan border), three save slots, autosave after every order.

## Changing things

The game is plain JavaScript in `app/src/main/assets`:

- `engine.js` has the rules. Towns, units, costs, events, rivals and difficulty are tables near the top.
- `voices.js` has everything the rivals say. Easy to add your own lines.
- `ui.js` and `style.css` are the screen.

Open `app/src/main/assets/index.html` in Chrome to play on a computer: arrow keys, Enter and Esc, or the mouse. Add `?touch` to the address to see the phone layout.

Choose **Watch a game** on the title screen, or open `index.html?watch`, to see it play itself. Watching never touches your saves.

`python3 tests/play.py out` plays 35 full campaigns (or pass game numbers) through the real screens and reports problems. `node tests/sim.js` plays hundreds of campaigns to check balance. `python3 tests/ui.py out` plays the real screens with only remote keys.

Every push to `main` builds the APK on GitHub, tests it on an Android TV emulator and publishes a release.

The Barlow fonts are under the SIL Open Font License (`app/src/main/assets/fonts/OFL.txt`).

# LOL Command Center — Calculations V6

League-style command center with split files, command-center UI, and a stronger combat calculation engine.

## Run

```bash
npm install
npm run dev
```

## Test

```bash
npm test
```

## Build

```bash
npm run build
```

## V6 calculation improvements

- Added flat armor penetration and flat magic penetration.
- Corrected penetration order to percent penetration first, then flat penetration.
- Converted lethality-style items from fake percent penetration to flat armor penetration.
- Added Rabadon's AP multiplier support so AP spells use amplified total AP.
- Added attack-speed capping with `MAX_ATTACK_SPEED`.
- Added Collector-style execute threshold modeling as true effective execute damage.
- Added regression tests for flat penetration, AP amplification, attack-speed cap, and execute threshold behavior.

## Previous V5 improvements kept

- Lifesteal uses effective physical damage, so overkill no longer creates impossible healing.
- `scriptSelfHealing` is separate from effective `selfHealing`.
- Command-level hit chance support through `commandHitChances`.
- BORK current-HP procs decay from expected HP after hit-chance adjustment.
- Anti-tank scoring prefers effective current-HP/third-hit contribution instead of overkill-heavy source totals.
- Upgrade Advisor avoids duplicate item recommendations into empty slots.

## Structure

- `src/App.jsx` — main command center UI and app state
- `src/lib/combatEngine.js` — simulation, scoring, warnings, and item swap advisor
- `src/data/champions.js` — champion seeds and combat profiles
- `src/data/items.js` — item catalog and preset builds
- `src/data/targets.js` — target presets
- `src/__tests__/combatEngine.test.js` — engine regression tests


## V7 calculation upgrades

- Added target damage modifiers: generic damage taken, type-specific damage taken, and reduction percentages.
- Fixed command-specific hit chance display so timeline raw/final values use the command's own reliability.
- Source matrix and damage-type share now use effective damage buckets.
- Anti-tank scoring now accounts for flat armor penetration and magic penetration.
- Warnings now account for flat penetration before recommending more penetration.
- Upgrade Advisor recommendations now expose stable `fromId` and `toId` fields.
- Added regression tests for target modifiers, command hit chance display, flat-penetration warnings, and recommendation ids.

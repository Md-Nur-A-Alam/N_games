# N_Games

Offline, bilingual (English / বাংলা) brain and maths games for ages 10 to 30. Runs in any browser and ships as an Android app through Capacitor. No account, no ads, no tracking, no internet needed.

## Games

| Group | Game | Skill trained |
|---|---|---|
| Brain | Orbit Echo (dual N-back) | Working memory |
| Brain | Rule Shift (card-sort task) | Cognitive flexibility |
| Brain | Scale Logic | Numeracy, deduction |
| Brain | Mirror Mind | Mental rotation |
| Brain | Code Cracker | Logical deduction |
| Brain | VoltGrid (sum + circuit tiles) | Numeracy, reasoning |
| Maths Lab | Series Sniper | Sequences and patterns |
| Maths Lab | Function Machine | Functions, composition, inverse |
| Maths Lab | Geometry Lab | Angles, polygons, circles, area, Pythagoras |
| Maths Lab | Venn Shade | Set operations |
| Maths Lab | Number Sieve | Number theory |

The hub adds XP, levels, daily streak, a daily workout and a five-skill brain profile (memory, flexibility, reasoning, spatial, numeracy).

## Project structure

```
src/                    the whole web app (what ships)
  index.html            hub: profile, daily workout, game list
  about.html            app info and developer profile
  core/
    shared.css          design tokens and shared components
    shared.js           language, storage, sound, progress, dialogs
    quiz.js             multiple-choice engine used by the Maths Lab
    profile.js          developer and app profile (edit this)
  assets/               compressed logo files
  games/
    echo.html shift.html scales.html mirror.html code.html
    series.html func.html geo.html sets.html sieve.html
    voltgrid/           VoltGrid (index.html + engine.js)
design/                 original logo (not shipped)
android/                Capacitor Android project
serve.js                local static server for ./src
build-web.js            copies ./src to ./www for Capacitor
```

Each game is a self-contained page that includes `core/shared.js`. Adding a game means adding one page under `src/games/` and one entry in the `G` list in `src/index.html`.

## Run in a browser

```
node serve.js
```

Open http://localhost:5173.

## Build the Android app

Needs JDK 21 and the Android SDK. Set `sdk.dir` (forward slashes) in `android/local.properties`.

```
npm install
npm run sync
cd android
./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/`. This is a debug build; a signed release build is needed for the Play Store.

## Design

Dark neon theme with semantic tokens, one accent colour per skill, SVG icons, 48px touch targets, visible focus, reduced-motion support, safe-area padding, and shape or text cues alongside colour. Guidance came from the ui-ux-pro-max skill.

## Developer

Md Nur A Alam. See `src/core/profile.js`.

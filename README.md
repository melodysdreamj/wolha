# Wolha · 월하난무

Cross twelve moonlit nights, alone or with up to three friends. Pick a hero, dodge the red marks and gather green gems. Your weapons fire automatically. Every level gives you a choice of cards, and the cards you choose combine into something new.

[한국어 가이드](GUIDE.ko.md) · [Signed package and screenshots](https://github.com/melodysdreamj/wolha/releases/latest) · [Report a problem](https://github.com/melodysdreamj/wolha/issues)

![Hongryeon facing the Silver Wolf King](screenshots/desktop-3.jpg)

## Play

**Solo** — Download the source, run `node standalone.cjs` at the repository root with Node.js 24 and open `Wolha.html`. It is one offline file with every picture inside. Opening `ui/index.html` directly also works, but browsers do not let a page opened from disk use WebGL pictures, so it falls back to simpler graphics.

**Co-op** — A Leafen server administrator can install the signed `wolha-2.1.0.zip` from [the release](https://github.com/melodysdreamj/wolha/releases/tag/v2.1.0) using **Add app → From a file**. Open **Co-op → Create room**. Members can join with a room code. If guest links are enabled, the host can invite up to three guests. Keep the host's game open throughout the battle. The app needs Leafen 0.10.1 or later. On 0.10.2, people who join by a guest link see the game in a very small frame; that comes from Leafen's guest page. Members are not affected.

Choose a language with the globe on the title screen or in the lobby. All 58 translations ship with the game. They were prepared with machine assistance and have not all been reviewed by native speakers. The [Korean guide](GUIDE.ko.md) includes the full language list.

## Your first run

Everything is open from the first start: all four heroes, twelve nights, sixteen weapons and twelve charms. The first night starts with one press. Yoonseul carries a **Wind Fan**. When **Paper Crane** or **Lightning** appears, take it and raise both weapons to level 2. They bloom: a single fan attack now launches cranes or spreads lightning. Late in the night a boss appears. Defeat it and the night is won.

| Action | Keyboard | Touch or mouse |
| --- | --- | --- |
| Move | WASD or arrow keys | Drag |
| Use a fully charged ultimate | Space or X | Dragon button |
| Choose a card | 1, 2, 3, 4 | Select a card |
| Draw new cards | R | Reroll button |
| Open the battle menu | Esc | Pause button |

## Twelve nights

Every night has its own ground, its own boss and one new kind of spirit, and three goals that give stars. The next night you have not won yet is selected for you, but you can start any of them, in any order. Stars and best results are a record of what you have done; nothing is locked behind them.

Before a fight you choose the hero, the first weapon and a colour. Moon's Care makes a night gentler, and ten levels of eclipse make it harder. Three free battles and the endless night are there as well. In every fight you have four cards to choose from, four rerolls, two cards to discard, two to keep for later, and you get back up once after a fall.

## 352 combinations

| Kind | How | Count |
| --- | --- | --- |
| Bloom | Two weapons at level 2 | 120 |
| Awakening | A level 4 weapon and a charm, one per weapon in a run | 192 |
| Secret Art | Three particular weapons at level 3 | 40 |

Cards tell you what they complete now and what is one step away. The Combinations book keeps everything you have found and gives a hint for the rest. Pin one as your wish and its cards turn up a little more often. Carry up to five weapons (level 4) and five charms (level 3).

In co-op, everyone shares experience and picks their own cards. The host chooses the night. Use ultimates within three seconds of each other for a team attack. Stay near a fallen ally for 1.5 seconds to revive them. Opening the menu leaves the battle running for all players.

## Saved progress

On a Leafen server, a member's progress is kept in the app's own database, in one row tied to the member ID, and follows them to every device. Earlier versions stored nothing there. The row holds:

- the stars of each night, the best time of each stage and the highest eclipse level beaten
- the combinations found and the one pinned as a wish
- the chosen hero, first weapon and colour
- the stage last lost and the losses in a row there, the number of fights and the time played
- a counter that grows with every save, so that two open screens do not overwrite each other
- what 2.0.0 kept for its unlocks (moonstones, the Moon Tree, rewards shown); it stays as it was and is no longer used

If a row can no longer be read, the game starts a new one and the server keeps the last unreadable text beside it. A guest's progress is not stored and ends when the page closes. The one-file edition keeps progress in the browser.

<p align="center">
  <img src="screenshots/mobile-1.jpg" width="29%" alt="Wolha title screen with Yoonseul">
  <img src="screenshots/mobile-2.jpg" width="29%" alt="Yoonseul among spirits on the lotus pond">
  <img src="screenshots/mobile-3.jpg" width="29%" alt="Skill cards with the combinations they complete">
</p>

## Build and review

The release build uses Leafen CLI 0.10.2 and the Go toolchain pinned in [worker/go.mod](worker/go.mod). Run this command from a clean checkout of the release tag.

```sh
leafen app build . -o ../wolha-2.1.0.zip
```

The result is unsigned. The release adds the developer signature. Compare the unpacked files except `signature.json` to verify the build.

Run `node --test "tests/*.test.cjs"` with Node.js 24. It makes every one of the 352 combinations in the real engine and checks that it changes the fight, that attacks from the sky always leave a way out, that everything can be chosen with an empty and with an old save, and that saving, merging, translations and co-op data hold. It takes about three minutes.

- [engine.js](ui/engine.js) handles movement, attacks and levels. [recipes.js](ui/recipes.js) lists the combinations and [arsenal.js](ui/arsenal.js) says what they do. [nights.js](ui/nights.js) holds the stages and bosses, [grounds.js](ui/grounds.js) what lies on the ground.
- [progress.js](ui/progress.js) holds the saved progress, [progress.go](worker/progress.go) keeps it on the server. [wire.js](ui/wire.js) writes and checks co-op messages.
- [moonlight.js](ui/moonlight.js) is the WebGL2 renderer, with its shaders in [glsl.js](ui/glsl.js) and the staging of every effect in [spectacle.js](ui/spectacle.js). [paint.js](ui/paint.js) takes over on Canvas 2D where WebGL2 is missing; add `?renderer=2d` to the address to see it.
- [art](art) holds the painted sheets and their [prompts](art/PROMPTS.md). After changing one, run `node tools/pack-art.cjs` (it needs the `sharp` package) to rebuild [ui/art](ui/art) and [frames.js](ui/frames.js).
- `node tools/bots.cjs nights` lets three bots of different skill play every night without a screen and prints how often each wins and how many combinations a fight makes. `career` plays all nights one after the other, and `eclipse` measures the optional levels.
- [messages.js](ui/messages.js) contains the editable translations. [localize.js](ui/localize.js) handles the language picker and localized co-op messages.
- [game.js](ui/game.js) runs the host simulation and client controls, [menu.js](ui/menu.js) the screens. [squad.go](worker/squad.go) relays room inputs and host frames.
- Fullscreen is used by the full-screen button. Clipboard write is used when copying a guest invitation link. The game requests no workspace services.
- [Screenshots](screenshots) show the English interface, with a save that already had some nights beaten and combinations found. The test player played the fights.

### Release

Put the version and `changes` in `leafen-service-app.json` on `main`, then push its tag, such as `v1.2.3`. GitHub Actions ([release.yml](.github/workflows/release.yml)) checks and builds the tag, waits for a person to approve the signing, signs the package and publishes the release with its SHA-256, the one-page game and the pictures in `screenshots/`. The key is a secret of the `release` environment, which only the approved job can read. Run by hand, the workflow is a trial: it does all but the signing with the real key and the release.

## License and credits

Wolha is released under the [MIT License](LICENSE). The artwork was generated for this game with OpenAI image generation. Music and sound effects are synthesized locally. See [notices](ui/notice.txt) for the Aervoltis room code, Leafen SDK and Go licenses.

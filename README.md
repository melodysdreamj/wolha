# Wolha · 월하난무

Defend a moonlit palace from a procession of spirits. Pick one of four heroes, dodge the red circles and gather green gems. Your weapons fire automatically. Every level gives you a choice of three upgrades.

[한국어 가이드](GUIDE.ko.md) · [Signed package and screenshots](https://github.com/melodysdreamj/wolha/releases/latest) · [Report a problem](https://github.com/melodysdreamj/wolha/issues)

![A battle in the moonlit palace](screenshots/desktop-3.jpg)

## Play

**Solo** — Download the source, extract it and open `ui/index.html` in a modern browser. For a single offline file, run `node standalone.cjs` at the repository root with Node.js 24 and open `Wolha.html`.

**Co-op** — A Leafen server administrator can install the signed `wolha-1.1.1.zip` from [the release](https://github.com/melodysdreamj/wolha/releases/tag/v1.1.1) using **Add app → From a file**. Open **Co-op → Create room**. Members can join with a room code. If guest links are enabled, the host can invite up to three guests. Keep the host's game open throughout the battle.

Choose a language with the globe on the title screen or in the lobby. All 58 translations ship with the game. They were prepared with machine assistance and have not all been reviewed by native speakers. The [Korean guide](GUIDE.ko.md) includes the full language list.

## Your first run

Start with Yoonseul in **Crescent**. Choose **Paper Crane** and **Lightning** when they appear. Raise each to level 2 along with your starting **Wind Fan**. Now a single fan attack can launch cranes and trigger lightning. Open the Field Guide to see the other pairs.

| Action | Keyboard | Touch or mouse |
| --- | --- | --- |
| Move | WASD or arrow keys | Drag |
| Use a fully charged ultimate | Space or X | Dragon button |
| Choose an upgrade | 1, 2 or 3 | Select a card |
| Open the battle menu | Esc | Pause button |

Carry up to five weapons and raise each to level 4. Charms leave your weapon slots free. The Underworld King arrives at three minutes in Crescent and Blood Moon, or six minutes in Full Moon. Defeat him to win.

In co-op, everyone shares experience and picks upgrades individually. Use ultimates within three seconds of each other for a team attack. Stay near a fallen ally for 1.5 seconds to revive them. Opening the menu leaves the battle running for all players.

<p align="center">
  <img src="screenshots/mobile-1.jpg" width="29%" alt="Wolha title screen with Yoonseul">
  <img src="screenshots/mobile-2.jpg" width="29%" alt="Choosing between Fox Orb, Lightning and Crescent Moon">
  <img src="screenshots/mobile-3.jpg" width="29%" alt="Miho facing the Underworld King">
</p>

## Build and review

The release build uses Leafen CLI 0.10.1 and the Go toolchain pinned in [worker/go.mod](worker/go.mod). Run this command from a clean checkout of the release tag.

```sh
leafen app build . -o ../wolha-1.1.1.zip
```

The result is unsigned. The release adds the developer signature. Compare the unpacked files except `signature.json` to verify the build.

Run `node --test tests/room.test.cjs` with Node.js 24 to check co-op data validation, lobby hero selection and recovery after an invalid update.

- [engine.js](ui/engine.js) handles movement, attacks, weapon pairs and waves. [paint.js](ui/paint.js) draws the sprites and effects.
- [messages.js](ui/messages.js) contains the editable translations. [localize.js](ui/localize.js) handles the language picker and localized co-op messages.
- [game.js](ui/game.js) runs the host simulation and client controls. [squad.go](worker/squad.go) relays room inputs and host frames. Runs reset after each round.
- Fullscreen is used by the full-screen button. Clipboard write is used when copying a guest invitation link. The game requests no workspace services.
- [Screenshots](screenshots) show the English interface. Some gameplay scenes use staged game states to show combinations and late encounters.

## License and credits

Wolha is released under the [MIT License](LICENSE). The artwork was generated for this game with OpenAI image generation. Music and sound effects are synthesized locally. See [notices](ui/notice.txt) for the Aervoltis room code, Leafen SDK and Go licenses.

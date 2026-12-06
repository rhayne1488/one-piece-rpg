# Using the One Piece RPG as a base for the next game

The One Piece game (`src/OnePiece/`) is the most complete AI-run RPG in this repo. A new game
(for example a Nikke or Hololive one) should start as a copy of this folder rather than from scratch.

## Copy, then rename

1. Copy `src/OnePiece/` to `src/<NewGame>/` and point `src/App.jsx` at the new main component.
2. Change the storage keys so the two games don't share saves:
   - `state.js`: `LEGACY_KEY`, `INDEX_KEY`, `ACTIVE_KEY`, `slotKey`, `checkpointKey` (all `onepiece_*`)
   - `audio.js`: `KEY` (`onepiece_sound`) and the IndexedDB name (`onepiece_music`)
   - `wikiImages.js`: `KEY` and `API` (any Fandom wiki works: change the subdomain)
3. Run `npm test`. The tests in the copy are your safety net while you replace the content.

## What carries over as-is (game-agnostic)

| Piece | File | What it gives you |
|---|---|---|
| AI turn loop | `engine.js` `runTurn`, `sideChat`, `rawReplyOf` | Sends state + action to the model, parses the JSON reply, salvages broken JSON |
| Rules / result applier | `state.js` `applyResult`, `migrate` | Pure, testable state changes; old saves upgraded by `migrate` |
| Save slots + checkpoints | `state.js` `listSlots`, `writeSlot`, `loadSlot`, `deleteSlot`, `saveCheckpoint` | Multiple saves, export/import, 3 checkpoints per save, ironman |
| Action queue | `OnePieceGame.jsx` `act`, `stage`, `queue` | Stage several actions, suggestions go into the input box, undo |
| Music + SFX | `audio.js` | Player-supplied songs per situation (`MUSIC_SLOTS`), Web Audio sound effects, no copyrighted files shipped |
| Story playback | `story.js` `splitBeats`, `speakersIn`, `castIn` | Splits narration into beats and finds who is speaking |
| Wiki portraits | `wikiImages.js` | Character pictures from a Fandom wiki, cached, nothing downloaded into the repo |
| Pixel portraits | `art.jsx` `composeKit`, `portraitKit/` | Layered 120x132 portraits for made-up characters |
| Map labels | `chartLabels.js` | Non-overlapping labels for any dot map (1000x600) |
| Event director | `events.js` `rollEvents` | Hints to the Game Master each turn so the world moves on its own |
| Feats / legacy | `legacy.js` | Achievements that carry across playthroughs |
| Test harness | `*.test.js`, `invariants.js`, `fuzz.test.js` | Random-play fuzzing that checks state never breaks |

## What you replace (the content)

- `data/` — characters, eras, world map (`LOC`, `CONTROL`, `PLACES`), factions, techniques.
- `MUSIC_SLOTS` suggestions in `audio.js`.
- The setting text inside `buildSystemPrompt` in `engine.js` (rules of the world, tone, factions).
- Setting-only systems you don't need (Devil Fruits, Haki, bounties, Marines). Delete them along
  with their tests; `applyResult` reads each field only if the AI sent it.

## Rules that kept this game stable

- Keep `state.js` pure: no React, no `localStorage` inside rules. The tests depend on it.
- Every new save field gets a default in `migrate`, so old saves keep loading.
- The AI suggests, the rules decide: clamp everything the model sends (`num`, `str`, `canonName`).
- Add a test for every bug fixed; `npm test` must stay at 0 failures.

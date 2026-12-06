<!-- Built on Open Historia — portions © 2026 Nicholas Krol / the Open-Historia Organization, MIT (see LICENSE). -->
<h1 align="center">One Piece: Grand Line Saga</h1>

<p align="center"><strong>An AI-narrated open-world One Piece RPG. Make your own pirate, Marine or revolutionary and write your own legend on the Grand Line.</strong></p>

<p align="center"><b>▶ <a href="https://rhayne1488.github.io/one-piece-rpg/">Play in your browser or on your phone</a></b><br/>
<sub>Bring your own AI key (AI Settings on the title screen). On a phone, use "Add to Home Screen".</sub></p>

---

## What it is

An AI Game Master narrates your story. You type what you do, and the game keeps track of the rules: your stats, crew, ship, bounty, standing with every faction and what everyone remembers about you.

- **Your character.** Create one or randomize it. Roll D&D-style ability scores, pick a race, a fighting style and maybe a Devil Fruit. Level 1–20 only through real achievements, not grinding. Haki is capped by your level.
- **Pick a side.** Start your own crew, join an existing one, or serve the Marines, Cipher Pol or the Revolutionaries. Rise through the ranks, or betray them.
- **The world.** Hundreds of canon characters with their own personalities, and dozens of islands on a sea chart. Each island has a ruler and a four-stage story arc that ends with a villain. Rare world events (Buster Calls, wars, Emperor clashes, the Reverie) unfold around you.
- **It remembers.** A deeds ledger, fame, faction standing and per-character memory are fed to the Game Master. People react to what you did to them and their friends.
- **Your crew.** Recruit characters, give them roles, and manage morale, loyalty and your ship. Design your Jolly Roger and build a hierarchy of officers and subordinate crews.
- **Conquest.** Defeat rival crews and take them over, capture or execute their captains, and turn conquered kingdoms into puppets.
- **Combat.** Dice-based fights that respect the power scale. Plan with a tactic (flank, ambush, trap, study, taunt) and unlock named techniques through your style, fruit and Haki.
- **Devil Fruits.** A codex with every fruit ranked from F to S+ tier. Chase rumors, race rival hunters and bid at auctions.
- **The end game.** Find and claim the four Road Poneglyphs.
- **Saves.** Autosaves to multiple slots, with checkpoints and undo. Export and import saves as `.json` files.

## Run it on your computer

You need [Git](https://git-scm.com/) and [Node.js](https://nodejs.org/) 22 or newer.

```bash
git clone https://github.com/rhayne1488/one-piece-rpg.git
cd one-piece-rpg
npm install
npm run build
npm run electron      # desktop window
```

Or run `node server/server.js` and open http://localhost:3000 in a browser. For development, `npm run dev` starts a live-reloading server at http://localhost:5173, and `npm test` runs the tests.

## Where things are

| Path | What |
|---|---|
| `src/OnePiece/` | The game: rules (`state.js`), UI (`OnePieceGame.jsx`, `panels.jsx`), combat, AI prompts (`engine.js`) |
| `src/OnePiece/data/` | Characters, islands, factions, Devil Fruits, crews |
| `src/ai/` | AI provider calls, provider settings and reply parsing (reusable by other games) |
| `server/` | Local server the desktop app runs |
| `electron/` | Desktop app shell |

To start another game from this one, see [docs/GAME-KIT.md](docs/GAME-KIT.md).

## Credits

A non-commercial fan project. ONE PIECE © Eiichiro Oda / Shueisha / Toei Animation.

Character and island pictures load at view time from the [One Piece Wiki](https://onepiece.fandom.com). No images from it are stored here, and the game falls back to its own code-drawn art.

Built on [Open Historia](https://github.com/Open-Historia/open-historia) (MIT).

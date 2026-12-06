import { test } from "node:test";
import assert from "node:assert/strict";
import { applyResult, autoCheckpoint, heirsOf, inheritWill, listCheckpoints, loadCheckpoint, newGame, newCrewmate, saveCheckpoint, deleteSlot, writeSlot } from "./state.js";
import { FEATS, earnFeats, lockedBackground, perksFor, readHall, recapOf, recordRun, topDeeds } from "./legacy.js";

const fakeStore = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), size: () => m.size };
};
const base = (extra = {}) => newGame({ name: "Rin Storm", gender: "Female", appearance: "x", race: "human", origin: "east", start: "dawn", affiliation: "Bounty Hunter", style: "brawler", dream: "Be free", fruit: "", era: "present", ...extra });

test("a loyal crewmate inherits the will: they become the player, the crew and ship stay", () => {
  const s = base();
  s.crew.push({ ...newCrewmate(s, "Roronoa Zoro", "Swordsman"), loyalty: 80 }, newCrewmate(s, "Nami", "Navigator"));
  s.player.berries = 1234; s.ship.name = "Dawn Wind"; s.gameOver = true; s.player.hp = 0;
  s.seats.emperor = [...s.seats.emperor, "Rin Storm"];
  assert.deepEqual(heirsOf(s).map((m) => m.name), ["Roronoa Zoro", "Nami"].filter((n) => s.crew.find((m) => m.name === n).loyalty >= 50));
  const { state: h, summary } = inheritWill(s, "Roronoa Zoro");
  assert.equal(h.player.name, "Roronoa Zoro");
  assert.equal(h.gameOver, false);
  assert.equal(h.generation, 2);
  assert.equal(h.predecessors[0].name, "Rin Storm");
  assert.equal(h.fates["Rin Storm"].status, "dead");
  assert.ok(!h.crew.some((m) => m.name === "Roronoa Zoro"));
  assert.ok(h.crew.some((m) => m.name === "Nami"));
  assert.equal(h.player.berries, 1234);
  assert.equal(h.ship.name, "Dawn Wind");
  assert.ok(h.seats.emperor.includes("Roronoa Zoro") && !h.seats.emperor.includes("Rin Storm"));
  assert.ok(h.player.level > 1, "a strong crewmate starts at a matching level");
  assert.match(summary, /INHERITED WILL/);
});

test("a disloyal crewmate can't inherit", () => {
  const s = base();
  s.crew.push({ ...newCrewmate(s, "Nami", "Navigator"), loyalty: 10, bonded: false });
  assert.equal(heirsOf(s).length, 0);
  assert.throws(() => inheritWill(s, "Nami"));
});

test("the heir gets their own canon fruit", () => {
  const s = base();
  s.crew.push({ ...newCrewmate(s, "Nico Robin", "Archaeologist"), bonded: true });
  const { state: h } = inheritWill(s, "Nico Robin");
  assert.equal(h.player.fruit, "Hana Hana no Mi");
  assert.equal(h.player.poneglyphReader, true);
});

test("vows: no-fruit forces a fruitless start and breaks when you eat one; marine forces the Marines", () => {
  const s = base({ fruit: "Gomu Gomu no Mi", vows: { nofruit: true, marine: true } });
  assert.equal(s.player.fruit, "");
  assert.equal(s.allegiance.faction, "marines");
  const ate = applyResult(s, { narration: "You eat it.", devil_fruit: "Mera Mera no Mi" }, "eat");
  assert.equal(ate.vows.nofruit, false);
  assert.equal(ate.vows.marine, true);
  assert.equal(ate.turns, 1);
});

test("perks give their head start", () => {
  const s = base({ perks: ["snail", "purse"] });
  assert.ok(s.player.items.includes("Den Den Mushi"));
  assert.equal(s.player.berries, 5000 + 1000000);
});

test("checkpoints: save, cap at 3, restore, and go with the slot", () => {
  const store = fakeStore();
  const s = writeSlot(base(), store);
  for (let d = 1; d <= 4; d++) saveCheckpoint({ ...s, day: d }, `cp${d}`, store);
  const list = listCheckpoints(s.slotId, store);
  assert.deepEqual(list.map((c) => c.name), ["cp2", "cp3", "cp4"]);
  assert.equal(loadCheckpoint(s.slotId, list[0].savedAt, store).day, 2);
  assert.throws(() => saveCheckpoint({ ...s, vows: { ironman: true } }, "x", store));
  deleteSlot(s.slotId, store);
  assert.equal(listCheckpoints(s.slotId, store).length, 0);
});

test("auto checkpoints: one before a boss, replaced each time, never pushing out the player's own", () => {
  const store = fakeStore();
  const s = writeSlot(base(), store);
  saveCheckpoint(s, "mine", store);
  autoCheckpoint({ ...s, day: 2 }, "Arlong", store);
  autoCheckpoint({ ...s, day: 3 }, "Kaido", store);
  assert.deepEqual(listCheckpoints(s.slotId, store).map((c) => c.name), ["mine", "Before Kaido"]);
  saveCheckpoint(s, "a", store); saveCheckpoint(s, "b", store); // the player's own push the auto one out
  autoCheckpoint(s, "Big Mom", store);
  assert.deepEqual(listCheckpoints(s.slotId, store).map((c) => c.name), ["mine", "a", "b"]);
  autoCheckpoint({ ...s, vows: { ironman: true } }, "x", store); // no throw, nothing saved
  deleteSlot(s.slotId, store);
});

test("feats: earned once, gold under a vow, unlock backgrounds and perks", () => {
  const store = fakeStore();
  const s = base();
  assert.ok(lockedBackground("Impel Down Escapee", readHall(store)));
  s.player.bounty = 2e8;
  const first = earnFeats(s, store).map((f) => f.id);
  assert.ok(first.includes("wanted") && first.includes("bounty_100m"));
  assert.deepEqual(earnFeats(s, store), []);
  assert.ok(!lockedBackground("Impel Down Escapee", readHall(store)));
  const gold = earnFeats({ ...s, vows: { ironman: true } }, store);
  assert.ok(gold.every((f) => f.gold) && gold.some((f) => f.id === "wanted"));
  s.crew = Array.from({ length: 5 }, (_, i) => ({ name: `M${i}`, role: "Crewmate" }));
  earnFeats(s, store);
  assert.ok(perksFor(readHall(store)).some((p) => p.id === "snail"));
  for (const f of FEATS) assert.equal(typeof f.test(base()), "boolean", f.id);
});

test("runs are recorded once per captain and the recap reads the save", () => {
  const store = fakeStore();
  const s = { ...base(), slotId: "a" };
  s.deeds.push({ day: 1, text: "Small thing", notoriety: 0, kind: "other", targets: [] }, { day: 2, text: "Big thing", notoriety: 3, kind: "defeated", targets: [] });
  recordRun(s, store); recordRun(s, store);
  assert.equal(readHall(store).runs.length, 1);
  assert.equal(readHall(store).runs[0].defeated, 1);
  assert.equal(topDeeds(s)[0].text, "Big thing");
  const r = recapOf(s);
  assert.match(r.lines[0], /^Day 1 at /);
  assert.equal(r.deeds[0], "Day 2: Big thing");
});

test("a legend is remembered for its biggest deeds, not its latest; legendary deeds outlast the cap", () => {
  const s = base();
  s.deeds.push(
    { day: 5, text: "Defeated Kaido and took his place as Emperor", notoriety: 3, kind: "defeated", targets: ["Kaido"] },
    { day: 9, text: "Struck down Admiral Kizaru", notoriety: 3, kind: "defeated", targets: ["Borsalino"] },
    ...Array.from({ length: 8 }, (_, i) => ({ day: 20 + i, text: `Raided a port ${i}`, notoriety: 3, kind: "other", targets: [] })),
  );
  const top = topDeeds(s, 3).map((d) => d.text);
  assert.deepEqual(top.slice(0, 2), ["Defeated Kaido and took his place as Emperor", "Struck down Admiral Kizaru"]);
  assert.equal(top[2], "Raided a port 0", "then the earliest of the rest");

  for (let i = 0; i < 200; i++) s.deeds.push({ day: 30 + i, text: `Bar fight ${i}`, notoriety: 0, kind: "other", targets: [] });
  const t = applyResult(s, { narration: "x", deeds: [{ text: "Another brawl", kind: "other", notoriety: 0 }] }, "a");
  assert.equal(t.deeds.length, 150);
  assert.ok(t.deeds.some((d) => d.text.startsWith("Defeated Kaido")), "the legend isn't forgotten");
});

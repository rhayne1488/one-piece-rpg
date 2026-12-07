import { test } from "node:test";
import assert from "node:assert/strict";
import { applyResult, meritFor, migrate, newGame, nextPromotion, randomCharacter } from "./state.js";

const marine = (rank, merit) => { const s = migrate(newGame({ ...randomCharacter(), fruit: "", affiliation: "Pirate", race: "human" })); s.allegiance = { faction: "marines", rank, captain: "", merit }; return s; };

test("enough merit promotes you without asking, as far as it reaches", () => {
  const s = marine("Seaman Recruit", 0);
  assert.deepEqual(nextPromotion(s), { rank: "Seaman", merit: 25 });
  const quiet = applyResult(s, { narration: "Drills.", merit_change: 10 }, "a");
  assert.equal(quiet.allegiance.rank, "Seaman Recruit", "not yet");
  const big = applyResult({ ...s, allegiance: { ...s.allegiance, merit: meritFor(4) - 5 } }, { narration: "Caught a pirate.", merit_change: 5 }, "a");
  assert.equal(big.allegiance.rank, "Ensign", "several ranks at once");
  assert.ok(big.log.some((e) => /Promoted!/.test(e.text) && /Ensign/.test(e.text)));
});

test("seats aren't handed out; only the Government side is promoted this way", () => {
  const va = marine("Vice Admiral", 1e6);
  assert.equal(nextPromotion(va), null, "Admiral is a seat you take");
  assert.equal(applyResult(va, { narration: "x" }, "a").allegiance.rank, "Vice Admiral");
  const rev = marine("Recruit", 1e6);
  rev.allegiance.faction = "revolutionary";
  assert.equal(nextPromotion(rev), null);
});

test("joining a pirate crew: bottom rung, its captain, good terms, orders with plunder, promotions", async () => {
  const { runOrders, findCharacter } = await import("./state.js");
  const s = migrate(newGame({ ...randomCharacter(), fruit: "", affiliation: "Pirate", race: "human", era: "present" }));
  s.factions.redhair = -60;
  const t = applyResult(s, { narration: "Shanks welcomes you aboard.", allegiance_change: { faction: "Red Hair Pirates" } }, "I join Shanks.");
  assert.equal(t.allegiance.faction, "redhair");
  assert.equal(t.allegiance.rank, "Apprentice", "starts on the bottom rung");
  assert.equal(t.allegiance.captain, "Shanks");
  assert.ok(t.factions.redhair >= 50, "no longer enemies with the crew you joined");
  assert.deepEqual(nextPromotion(t), { rank: "Crewmate", merit: 25 });
  // The captain hands out orders, never against your own crew, and pays a share of the plunder.
  let o = null;
  for (let i = 0; i < 40 && !o; i++) { t.lastOrder = -999; t.orders = []; runOrders(t, Math.random); o = t.orders[0]; }
  assert.ok(o, "an order comes");
  assert.equal(o.from, "Shanks");
  if (o.kind === "defeat") assert.notEqual(findCharacter(o.target, t.era)?.faction, "redhair");
  const cash = t.player.berries;
  t.allegiance.merit = 20; // close to the next rung
  if (o.kind === "defeat") t.fates[o.target] = { status: "knocked out", day: t.day }; else t.location = o.loc;
  runOrders(t, () => 0.99);
  assert.ok(t.allegiance.merit >= 20 + o.merit && t.player.berries > cash, "merit and a share of the plunder");
  assert.notEqual(t.allegiance.rank, "Apprentice", "promoted by merit");
});

test("a senior, strong or famous Government officer recruits more easily, and reassigns their own", async () => {
  const { recruitChance, attemptRecruit } = await import("./state.js");
  const base = marine("Seaman Recruit", 0);
  base.era = "present"; base.player.level = 1;
  const va = structuredClone(base);
  va.allegiance.rank = "Vice Admiral";
  const pirate = "Alvida", ally = "Helmeppo";
  assert.ok(recruitChance(va, pirate) > recruitChance(base, pirate), "rank helps with pirates too");
  assert.ok(recruitChance(base, ally) < 100);
  assert.equal(recruitChance(va, ally), 100, "a Vice Admiral simply has him reassigned");
  const r = attemptRecruit(va, ally, () => 0.99);
  assert.equal(r.outcome, "joined");
  assert.equal(r.from, null, "a transfer, not a defection");
  assert.equal(r.state.factions.marines ?? 0, va.factions.marines ?? 0);
  const pirateSide = structuredClone(va);
  pirateSide.allegiance = { faction: "own", rank: "Captain", captain: "", merit: 0 };
  assert.ok(recruitChance(pirateSide, ally) < 100, "only on the Government's side");
  assert.ok(recruitChance(va, "Koby") < 100, "not someone far stronger than you");
});

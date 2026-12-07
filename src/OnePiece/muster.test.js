import test from "node:test";
import assert from "node:assert/strict";
import { fleetOfficers, newGame, rosterFor, whereOf } from "./state.js";
import { rollEvents } from "./events.js";

test("a taken Arlong Pirates still has its officers once Arlong is gone", () => {
  const s = newGame({ name: "T", era: "romance" });
  s.fates = { Arlong: { status: "dead" } };
  assert.deepEqual(fleetOfficers(s, { id: "Arlong-1", from: "Arlong" }), ["Hatchan", "Kuroobi", "Chew"]);
});

const start = (holy) => {
  const s = newGame({ name: "T" });
  const loc = holy ? "maryGeoise" : "newmarineford";
  s.bigEvent = { id: "war", title: "War", desc: "x", location: loc, day: s.day, phase: "brewing", startsDay: s.day, ...(holy ? { holy: true } : {}) };
  s.fates = { "Sakazuki": { status: "dead" } };
  s.crew.push({ name: "Koby" });
  return { s: rollEvents(s, () => 0.99).state, loc };
};

test("the day a war at Marine HQ begins, every free named Marine is there; the dead and yours aren't", () => {
  const { s, loc } = start(false);
  const marines = rosterFor(s.era).filter((c) => c.faction === "marines" && !["deceased", "unborn", "captured"].includes(c.loc) && !["Sakazuki", "Koby"].includes(c.name));
  assert.ok(marines.length > 5);
  for (const c of marines) assert.equal(whereOf(s, c), loc, c.name);
  assert.notEqual(s.whereabouts.Sakazuki, loc);
  assert.notEqual(s.whereabouts.Koby, loc);
  const cp = rosterFor(s.era).find((c) => c.faction === "cp" && c.loc !== "deceased");
  assert.notEqual(whereOf(s, cp), loc, "only Marines are recalled to HQ");
});

test("the assault on Mary Geoise meets everyone still serving the World Government there", () => {
  const { s, loc } = start(true);
  for (const f of ["cp", "knights", "marines"]) {
    const c = rosterFor(s.era).find((x) => x.faction === f && !["deceased", "unborn", "captured"].includes(x.loc) && x.name !== "Koby" && x.name !== "Sakazuki");
    assert.equal(whereOf(s, c), loc, c.name);
  }
});

test("a captain who submits serves in your fleet: the story can't make them a crewmate, and a crewmate can go back", async () => {
  const { applyResult, forceSubmission, subordinates, sendToUnit } = await import("./state.js");
  let s = newGame({ name: "T", era: "romance" });
  s.location = "cocoyasi";
  s.player.level = 99; s.player.power = 90;
  const sub = forceSubmission(s, "Arlong");
  assert.ok(sub.summary, "Arlong submits");
  const r = applyResult(sub.state, { narration: "He bows.", crew_join: [{ name: "Arlong" }, { name: "Hatchan" }] }, "x");
  assert.ok(!r.crew.some((m) => ["Arlong", "Hatchan"].includes(m.name)));
  assert.ok(subordinates(r).includes("Arlong") && subordinates(r).includes("Hatchan"));
  // An older save where the story put them aboard anyway:
  const old = { ...sub.state, crew: [...sub.state.crew, { name: "Arlong", gear: { weapon: "Kiribachi" } }] };
  const back = sendToUnit(old, "Arlong").state;
  assert.ok(!back.crew.some((m) => m.name === "Arlong"));
  assert.ok(subordinates(back).includes("Arlong"));
  assert.ok(back.player.items.includes("Kiribachi"));
});

test("Pacifista back the Government's Vice Admiral and Admiral hunts, except in Roger's era", async () => {
  const { pursuitEvent } = await import("./state.js");
  const hunted = (era) => { const s = newGame({ name: "T", era }); s.player.bounty = 2e9; s.player.level = 99; s.player.power = 90; s.factions = {}; return pursuitEvent(s, () => 0.06); };
  assert.match(hunted("present"), /Admiral.*Pacifista/);
  assert.doesNotMatch(hunted("roger"), /Pacifista/);
});

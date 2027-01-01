import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { BRUMAS } from "../module/config.mjs";
import {
  CARD_HAND_MAX,
  EXTRA_ACTION_CARDS,
  canPlayCard,
  cardsForTalent,
  drawRandomCard,
  drawsExtraCard
} from "../module/rules/cards.mjs";
import { pjVitalityCondition } from "../module/rules/vitality.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function lcg(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test("p.13: PDF example, 6 dice and 4 successes against difficulty 5 is Partial and draws a card", () => {
  assert.equal(drawsExtraCard({ successes: 4, diceCount: 6 }), true);
});

test("p.13: exactly 50% with 3 successes draws a card", () => {
  assert.equal(drawsExtraCard({ successes: 3, diceCount: 6 }), true);
});

test("p.13: below 50% does not draw, even with 3+ successes", () => {
  assert.equal(drawsExtraCard({ successes: 3, diceCount: 7 }), false);
});

test("p.13: fewer than 3 successes does not draw, even at 100%", () => {
  assert.equal(drawsExtraCard({ successes: 2, diceCount: 2 }), false);
});

test("p.13: invalid counts are rejected", () => {
  assert.throws(() => drawsExtraCard({ successes: 4, diceCount: 3 }), RangeError);
  assert.throws(() => drawsExtraCard({ successes: 0, diceCount: 0 }), RangeError);
});

test("p.13-14: complete catalog has 25 cards (5 per Talent) and max hand is 3", () => {
  assert.equal(CARD_HAND_MAX, 3);
  assert.equal(Object.keys(EXTRA_ACTION_CARDS).length, 25);
  for (const talent of ["combat", "movement", "survival", "social", "occult"]) {
    assert.equal(cardsForTalent(talent).length, 5);
    const drawn = drawRandomCard(talent, () => 0);
    assert.equal(drawn.talent, talent);
  }
});

test("p.13-14: every Extra Action Card ships its front face image", () => {
  for (const id of Object.keys(EXTRA_ACTION_CARDS)) {
    const face = BRUMAS.cardFaces[id];
    assert.ok(face, `missing CONFIG.BRUMAS.cardFaces.${id}`);
    assert.match(face, /^systems\/brumas-rpg\/assets\/cards\/faces\/[A-Za-z]+\.webp$/);
    assert.ok(existsSync(join(ROOT, face.replace(/^systems\/brumas-rpg\//, ""))), `missing ${face}`);
  }
  assert.equal(Object.keys(BRUMAS.cardFaces).length, 25);
});

test("Portal rules: dead characters cannot play any card; incapacitated characters can only play Determinação", () => {
  const injured = pjVitalityCondition({ pv: 2, pvMax: 16, cor: 2 });
  const unconscious = pjVitalityCondition({ pv: -2, pvMax: 16, cor: 2 });
  const critical = pjVitalityCondition({ pv: -9, pvMax: 16, cor: 2 });
  const dead = pjVitalityCondition({ pv: -10, pvMax: 16, cor: 2 });

  assert.equal(canPlayCard({ cardId: "reflexo", condition: injured }).allowed, true);
  assert.equal(canPlayCard({ cardId: "reflexo", condition: unconscious }).allowed, false);
  assert.equal(canPlayCard({ cardId: "determinacao", condition: unconscious }).allowed, true);
  assert.equal(canPlayCard({ cardId: "determinacao", condition: critical }).allowed, true);
  assert.equal(canPlayCard({ cardId: "determinacao", condition: dead }).allowed, false);
});

test("simulation: every one of the 25 cards has a label/effect in all languages and can be drawn", () => {
  const languages = ["pt-br", "en", "es", "ja"].map((lang) =>
    JSON.parse(readFileSync(join(ROOT, "lang", `${lang}.json`), "utf8")).BRUMAS
  );
  const talents = Object.keys(BRUMAS.talents);
  const rng = lcg(20261220);
  const drawn = new Map();
  for (let round = 0; round < 5000; round++) {
    const talent = talents[round % talents.length];
    const card = drawRandomCard(talent, rng);
    assert.equal(card.talent, talent);
    assert.ok(EXTRA_ACTION_CARDS[card.id]);
    drawn.set(card.id, (drawn.get(card.id) ?? 0) + 1);
  }
  assert.equal(drawn.size, 25, "every card eventually comes out of the deck");
  for (const [id, count] of drawn) {
    assert.ok(count > 0, id);
    const config = BRUMAS.extraActionCards[id];
    assert.ok(config, `missing CONFIG.BRUMAS.extraActionCards.${id}`);
    assert.equal(typeof config.label, "string");
    assert.equal(typeof config.effect, "string");
    for (const lang of languages) {
      assert.equal(typeof lang.Cards.List[id]?.name, "string", `${id} name`);
      assert.equal(typeof lang.Cards.List[id]?.effect, "string", `${id} effect`);
    }
  }
});

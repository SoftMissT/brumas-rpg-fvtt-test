// Operator rule: the Narrator (GM) must never see the Extra Action Card a player holds.
// Interface seal: view models, templates and the claim/pop-up gates. No Foundry stub: rules are pure.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { BRUMAS } from "../module/config.mjs";
import { EXTRA_ACTION_CARDS, cardAccess, cardHandView } from "../module/rules/cards.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(join(ROOT, file), "utf8");
const HAND = ["reflexo", "agilidade", "determinacao"];

test("cardAccess: only a non-GM owner sees the hand or claims; the GM reveals only without a player owner", () => {
  assert.deepEqual(cardAccess({ isGM: true, isOwner: true, hasPlayerOwner: true }), {
    canSeeHand: false,
    canClaim: false,
    canReveal: false
  });
  assert.deepEqual(cardAccess({ isGM: true, isOwner: true, hasPlayerOwner: false }), {
    canSeeHand: false,
    canClaim: false,
    canReveal: true
  });
  assert.deepEqual(cardAccess({ isGM: false, isOwner: true, hasPlayerOwner: true }), {
    canSeeHand: true,
    canClaim: true,
    canReveal: true
  });
  assert.deepEqual(cardAccess({ isGM: false, isOwner: false, hasPlayerOwner: true }), {
    canSeeHand: false,
    canClaim: false,
    canReveal: false
  });
  assert.deepEqual(cardAccess(), { canSeeHand: false, canClaim: false, canReveal: false });
});

test("cardHandView for the GM (or any non-owner) carries no card id, name or effect", () => {
  const { cards, cardSlots } = cardHandView(HAND, { config: BRUMAS, canSeeHand: false, freshIndex: 1 });
  assert.equal(cards.length, 3);
  assert.equal(cardSlots.length, 3);
  const serialized = JSON.stringify({ cards, cardSlots });
  for (const id of HAND) assert.ok(!serialized.includes(id), `card id ${id} leaked to the GM view`);
  assert.ok(!serialized.includes("BRUMAS.Cards.List"), "card name/effect key leaked to the GM view");
  for (const slot of cardSlots) {
    assert.deepEqual(Object.keys(slot).sort(), ["backImg", "flip", "index", "talentIcon", "talentKey", "talentLabel"]);
  }
  // The Talent theme is public (card back); the slot order and flip still work by index.
  assert.deepEqual(cardSlots.map((slot) => slot.talentKey), HAND.map((id) => EXTRA_ACTION_CARDS[id].talent));
  assert.deepEqual(cardSlots.map((slot) => slot.index), [0, 1, 2]);
  assert.deepEqual(cardSlots.map((slot) => slot.flip), [false, true, false]);
});

test("cardHandView for the owning player reveals name and effect; empty slots stay null", () => {
  const { cards, cardSlots } = cardHandView(["reflexo"], { config: BRUMAS, canSeeHand: true });
  assert.equal(cards.length, 1);
  assert.deepEqual(cardSlots.slice(1), [null, null]);
  assert.equal(cardSlots[0].id, "reflexo");
  assert.equal(cardSlots[0].name, BRUMAS.extraActionCards.reflexo.label);
  assert.equal(cardSlots[0].effect, BRUMAS.extraActionCards.reflexo.effect);
  assert.equal(cardSlots[0].faceImg, BRUMAS.cardFaces.reflexo);
  assert.equal(cardSlots[0].talentKey, "combat");
  assert.deepEqual(cardHandView(undefined, { config: BRUMAS }).cardSlots, [null, null, null]);
});

test("hand templates address cards by index only and never print a card id", () => {
  for (const file of ["templates/actor/character-sheet.hbs", "templates/dialog/collection-popup.hbs"]) {
    const source = read(file);
    assert.doesNotMatch(source, /data-card-id/, `${file}: data-card-id must not be emitted`);
    assert.doesNotMatch(source, /slot\.id\b/, `${file}: slot.id must not be printed`);
    assert.match(source, /data-card-index="\{\{slot\.index\}\}"/, `${file}: slots carry data-card-index`);
    // Name/effect are only printed inside the canRevealCards branch (before its {{else}}).
    for (const block of source.matchAll(/\{\{#if \.\.\/canRevealCards\}\}([\s\S]*?)\{\{else\}\}([\s\S]*?)\{\{\/if\}\}/g)) {
      assert.doesNotMatch(block[2], /slot\.(name|effect|id)/, `${file}: secret branch prints card data`);
      assert.match(block[1], /data-action="playCard" data-index="\{\{slot\.index\}\}"/, `${file}: play by index`);
      assert.match(block[1], /data-action="discardCard" data-index="\{\{slot\.index\}\}"/, `${file}: discard by index`);
    }
  }
});

test("earned-card pop-up: gated for the GM in the rolls, the chat claim and the pop-up itself", () => {
  const actor = read("module/documents/actor.mjs");
  assert.equal((actor.match(/outcome\.drawsCard && this\.#canClaimEarnedCard\(\)/g) ?? []).length, 2);
  assert.match(actor, /cardAccess\(\{[\s\S]*?\}\)\.canClaim/);

  const entry = read("module/brumas.mjs");
  assert.match(entry, /rules\.cardAccess\(/);
  assert.match(entry, /claimBtn\.remove\(\)/);

  const fx = read("module/fx/tabletop-fx.mjs");
  assert.match(fx, /if \(!access\.canReveal\) return null;/);
  // The card name is never notified on the GM's screen.
  assert.match(fx, /isGM\s*\?\s*i18n\.localize\(["']BRUMAS\.Cards\.keptNoticeGeneric["']\)/);
  // The pop-up result does not hand the drawn card back to callers (macros/console).
  assert.doesNotMatch(fx, /return \{ kept: (true|false), card \}/);
});

test("draw broadcasts card-back ONLY (never face/id) while play broadcasts Master Duel invocation with 5 VFX plates + 5 stingers", () => {
  const actor = read("module/documents/actor.mjs");
  assert.match(actor, /broadcastCardSurprise\(\{[\s\S]*?playLocal:\s*false/, "draw must show card-back only to other players and GM");
  assert.match(actor, /broadcastCardPlay\(/, "playing a card must trigger Master Duel tabletop invocation");

  const fx = read("module/fx/tabletop-fx.mjs");
  assert.match(fx, /export function playCardPlayFx\(/);
  assert.match(fx, /export function broadcastCardPlay\(/);
  assert.match(fx, /payload\.type === 'cardSurprise'/);
  assert.match(fx, /payload\.type === 'cardPlay'/);

  for (const talent of ["combat", "movement", "survival", "social", "occult"]) {
    assert.ok(existsSync(join(ROOT, "assets", "fx", `card-invoke-${talent}.webm`)), `missing VFX plate for ${talent}`);
    assert.ok(existsSync(join(ROOT, "assets", "audio", `card-play-${talent}.ogg`)), `missing audio stinger for ${talent}`);
  }
});

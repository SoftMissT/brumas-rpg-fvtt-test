/**
 * Actor document class of Brumas RPG (supports `character` and `npc`).
 * Talents are embedded `talent` Items on characters (one Item per Talent key).
 */
import { BrumasRoll } from '../rolls/brumas-roll.mjs';
import { rollBreakdownView } from '../rolls/roll-breakdown.mjs';
import { broadcastCardPlay, broadcastCardSurprise, broadcastCoinDrop, promptEarnedCard } from '../fx/tabletop-fx.mjs';
import { requestDrawFromWorldDeck, returnCardToDiscard } from '../cards/extra-deck.mjs';
import { executeCardMechanic, postCardDrawChatMessage } from '../cards/card-effects.mjs';
import {
    CARD_HAND_MAX,
    COIN_CAP,
    EXTRA_ACTION_CARDS,
    consumeArmedDamageBonus,
    consumeArmedSuccesses,
    TALENT_KEYS,
    TALENT_LEVEL_MAX,
    TALENT_LEVEL_MIN,
    armorWearTrigger,
    bonusDiceFromPoints,
    canBuyPc,
    canPlayCard,
    cardAccess,
    canUpgradeKnowledge,
    canUpgradeTalent,
    damageFormulaFor,
    isTalentKey,
    npcAttackRawDamage,
    pickTagAttribute,
    planConflict,
    resolveAttackRoll,
    wearArmor as wearArmorRule,
} from '../rules/index.mjs';
const CHAT_TEMPLATE = 'systems/brumas-rpg/templates/chat/conflict-roll.hbs';
const ATTACK_TEMPLATE = 'systems/brumas-rpg/templates/chat/attack-roll.hbs';
const ROLL_BREAKDOWN_PARTIAL = 'systems/brumas-rpg/templates/chat/parts/roll-breakdown.hbs';
const NPC_ATTACK_TEMPLATE = 'systems/brumas-rpg/templates/chat/npc-attack.hbs';
const EXTRA_CARD_TEMPLATE = 'systems/brumas-rpg/templates/chat/extra-card.hbs';
const DESTINY_EVENT_TEMPLATE = 'systems/brumas-rpg/templates/chat/destiny-event.hbs';
/** Embedded Item source of a default Talent (level 1, localized name and description). */
function defaultTalentItemData(key) {
    const i18n = game.i18n;
    return {
        type: 'talent',
        name: i18n.localize(`BRUMAS.Talent.${key}`),
        img: CONFIG.BRUMAS.icons.talents[key],
        system: {
            key,
            level: TALENT_LEVEL_MIN,
            description: `<p>${i18n.localize(`BRUMAS.TalentDesc.${key}`)}</p>`,
        },
    };
}
/** Whether the Item can be used for an attack test (weapon or power). */
export function isAttackItem(item) {
    return (
        item?.type === 'power' || (item?.type === 'equipment' && item.system?.category === 'weapon')
    );
}
export class BrumasActor extends foundry.documents.Actor {
    /** @override */
    async _preCreate(data, options, user) {
        await super._preCreate(data, options, user);
        // p.16: all 5 Talents start at level 1; they live on the sheet as draggable Items.
        if (
            this.type === 'character' &&
            !(this._source.items ?? []).some((item) => item.type === 'talent')
        ) {
            this.updateSource({
                items: TALENT_KEYS.map((key) => defaultTalentItemData(key)),
            });
        }
    }
    /* -------------------------------------------- */
    /*  Talents (embedded Items)                    */
    /* -------------------------------------------- */
    /**
     * The embedded Talent Item for a key, if present.
     * @param {string} key
     * @returns {Item|null}
     */
    getTalentItem(key) {
        for (const item of this.items) {
            if (item.type === 'talent' && item.system.key === key) return item;
        }
        return null;
    }
    /**
     * Level (number of d12) of a Talent Item; throws a localized error when the sheet has no such Item.
     * @param {string} key
     * @returns {number}
     */
    getTalentLevel(key) {
        const item = this.getTalentItem(key);
        if (!item) {
            throw new Error(
                game.i18n.format('BRUMAS.Error.talentItemMissing', {
                    talent: game.i18n.localize(`BRUMAS.Talent.${key}`),
                })
            );
        }
        return item.system.level;
    }
    /**
     * Create the default Talent Item (level 1) when it is missing from the sheet.
     * @param {string} key
     * @returns {Promise<Item>}
     */
    /**
     * Create the default Talent Item (level 1) when it is missing from the sheet.
     * GM-only: only the GM creates or alters Talents directly.
     * @param {string} key
     * @returns {Promise<Item>}
     */
    async ensureTalent(key) {
        if (this.type !== 'character')
            throw new Error(game.i18n.localize('BRUMAS.Error.characterOnly'));
        if (game.user && !game.user.isGM)
            throw new Error(game.i18n.localize('BRUMAS.Error.gmOnlyTalent'));
        if (!isTalentKey(key)) throw new RangeError(`unknown talent: ${key}`);
        const existing = this.getTalentItem(key);
        if (existing) return existing;
        const [created] = await this.createEmbeddedDocuments('Item', [defaultTalentItemData(key)]);
        return created;
    }
    /**
     * Manually adjust a Talent level by -1/+1 (clamped to 1..5) without spending XP.
     * GM-only: players evolve Talents via XP (`upgradeTalentWithXp`).
     * @param {string} key
     * @param {number} delta
     */
    async adjustTalentLevel(key, delta) {
        if (game.user && !game.user.isGM)
            throw new Error(game.i18n.localize('BRUMAS.Error.gmOnlyTalent'));
        const item = this.getTalentItem(key);
        if (!item) {
            throw new Error(
                game.i18n.format('BRUMAS.Error.talentItemMissing', {
                    talent: game.i18n.localize(`BRUMAS.Talent.${key}`),
                })
            );
        }
        const next = Math.min(
            TALENT_LEVEL_MAX,
            Math.max(TALENT_LEVEL_MIN, item.system.level + delta)
        );
        if (next !== item.system.level)
            await item.update({
                'system.level': next,
            });
    }
    /**
     * Apply GM management updates (editMode, active, XP delta, PC delta) atomically.
     * @param {{ editMode?: boolean, active?: boolean, xpDelta?: number, pcDelta?: number }} [changes]
     */
    async applyGmManagement({ editMode, active, xpDelta = 0, pcDelta = 0 } = {}) {
        if (this.type !== 'character')
            throw new Error(game.i18n.localize('BRUMAS.Error.characterOnly'));
        if (game.user && !game.user.isGM)
            throw new Error(game.i18n.localize('BRUMAS.Error.gmOnlyAction'));
        const patch = {};
        if (typeof editMode === 'boolean') patch['system.editMode'] = editMode;
        if (typeof active === 'boolean') patch['system.active'] = active;
        const dXp = Math.trunc(Number(xpDelta) || 0);
        if (dXp !== 0) patch['system.xp'] = Math.max(0, (this.system.xp ?? 0) + dXp);
        const dPc = Math.trunc(Number(pcDelta) || 0);
        if (dPc !== 0)
            patch['system.resources.pc.value'] = Math.max(
                0,
                (this.system.resources.pc?.value ?? 0) + dPc
            );
        if (Object.keys(patch).length > 0) await this.update(patch);
        return patch;
    }
    /* -------------------------------------------- */
    /*  Conflict Tests                              */
    /* -------------------------------------------- */
    /**
     * Names of the embedded Items picked in the dialog, validated against this actor's own Items
     * (names shown on the chat card never come from the form).
     * @param {string[]} ids
     * @param {(item: Item) => boolean} accepts
     * @param {string} errorKey
     * @returns {Item[]}
     */
    #pickedItems(ids, accepts, errorKey) {
        if (!Array.isArray(ids)) throw new TypeError('item ids must be an array');
        return ids.map((id) => {
            const item = this.items.get(id);
            if (!item || !accepts(item))
                throw new Error(
                    game.i18n.format(errorKey, {
                        id: String(id),
                    })
                );
            return item;
        });
    }
    /**
     * Validate options, build the dice pool and the (unevaluated) BrumasRoll shared by
     * Conflict Tests and Weapon/Power attack tests ("Rolando Dados": Vitality -> Talent -> Skill ->
     * Knowledge -> Advantages/Disadvantages -> Bonus Points -> Final Difficulty).
     * `advantageIds` (optional) names the Advantage Items behind `advantageDice` (same order);
     * Disadvantages only add `disadvantageDn` to the difficulty and never remove dice.
     */
    #buildConflictRoll({
        talent,
        skill,
        attribute = null,
        knowledgeIds = [],
        advantageDice = [],
        advantageIds = [],
        disadvantageIds = [],
        disadvantageDn = 0,
        difficultyReduction = 0,
        narratorDice = 0,
        bonusPoints = 0,
        difficulty = 1,
        applyVitalityPenalty = true,
    } = {}) {
        const config = CONFIG.BRUMAS;
        const i18n = game.i18n;
        if (this.type !== 'character') throw new Error(i18n.localize('BRUMAS.Error.characterOnly'));
        if (this.system.active === false && game.user && !game.user.isGM) {
            throw new Error(i18n.localize('BRUMAS.Error.characterInactive'));
        }
        if (this.system.vitalityCondition?.incapacitated) {
            throw new Error(i18n.localize('BRUMAS.Error.incapacitatedCannotRoll'));
        }
        if (!(talent in config.talents))
            throw new Error(
                i18n.format('BRUMAS.Error.unknownTalent', {
                    talent: String(talent),
                })
            );
        if (!skill) throw new Error(i18n.localize('BRUMAS.Error.skillRequired'));
        const skillConfig = config.skills[skill];
        if (skillConfig?.talent !== talent) {
            throw new Error(
                i18n.format('BRUMAS.Error.skillTalentMismatch', {
                    skill: String(skill),
                    talent: i18n.localize(config.talents[talent].label),
                })
            );
        }
        if (attribute) pickTagAttribute(skillConfig.tags, attribute);
        const talentLevel = this.getTalentLevel(talent);
        const dnModifier = applyVitalityPenalty
            ? (this.system.vitalityCondition?.dnModifier ?? 0)
            : 0;
        const knowledgeItems = this.#pickedItems(
            knowledgeIds,
            (item) => item.type === 'knowledge',
            'BRUMAS.Error.unknownKnowledge'
        );
        const isPeculiarity = (kind) => (item) =>
            item.type === 'peculiarity' && item.system.kind === kind;
        const advantageItems = this.#pickedItems(
            advantageIds,
            isPeculiarity('advantage'),
            'BRUMAS.Error.unknownAdvantage'
        );
        if (advantageItems.length > 0 && advantageItems.length !== advantageDice.length) {
            throw new RangeError('advantageIds and advantageDice must have the same length');
        }
        const disadvantageItems = this.#pickedItems(
            disadvantageIds,
            isPeculiarity('disadvantage'),
            'BRUMAS.Error.unknownDisadvantage'
        );
        let bonusAttribute = null;
        let bonusDice = 0;
        if (bonusPoints) {
            if ((this.system.resources.pb?.value ?? 0) < bonusPoints) {
                throw new Error(i18n.localize('BRUMAS.Error.insufficientPb'));
            }
            bonusAttribute = pickTagAttribute(skillConfig.tags, attribute);
            bonusDice = bonusDiceFromPoints({
                points: bonusPoints,
                attributeValue: this.system.attributes[bonusAttribute].value,
            });
        }
        const plan = planConflict({
            talentLevel,
            knowledgeLevels: knowledgeItems.map((item) => item.system.level),
            advantageDice,
            narratorDice,
            bonusDice,
            baseDifficulty: difficulty,
            vitalityDnModifier: dnModifier,
            disadvantageDn,
            reduction: difficultyReduction,
        });
        const { pool, finalDifficulty } = plan;
        const roll = BrumasRoll.fromPool(pool, {
            difficulty: finalDifficulty,
            talent,
            skill,
            bonusAttribute,
            bonusPoints,
        });
        // Attribute shown next to the Skill on the chat card ("Luta (MD)").
        const shownAttribute =
            bonusAttribute ??
            attribute ??
            (skillConfig.tags.length === 1 ? skillConfig.tags[0] : null);
        return {
            roll,
            pool,
            skillConfig,
            finalDifficulty,
            difficultyParts: plan.difficulty,
            bonusAttribute,
            bonusPoints,
            talentLevel,
            shownAttribute,
            selection: {
                knowledgeNames: knowledgeItems.map((item) => item.name),
                advantageNames: advantageItems.map((item) => item.name),
                disadvantageNames: disadvantageItems.map((item) => item.name),
            },
        };
    }
    /** Coin lines shared by the chat cards (coins are applied to the sheet by #applyRollOutcome). */
    #coinLines(outcome) {
        const config = CONFIG.BRUMAS;
        const i18n = game.i18n;
        return ['chaos', 'inspiration']
            .filter((type) => outcome.coins[type].rolled > 0)
            .map((type) =>
                i18n.format('BRUMAS.Roll.coinLine', {
                    coin: i18n.localize(config.coins[type].label),
                    rolled: outcome.coins[type].rolled,
                    gained: outcome.coins[type].gained,
                })
            );
    }
    /**
     * Chat card view shared by Conflict, Attack and Armor cards (official bot layout): "N Sucessos" title,
     * pool summary, Total, Resultado counts, "Dados Rolados" chips and the actor portrait.
     * The roll formula is never rendered; the Roll stays attached to the message for Dice So Nice.
     * @param {object} args
     * @param {Roll} args.roll                    Evaluated BrumasRoll.
     * @param {object} args.pool
     * @param {string} args.resultType
     * @param {number} args.difficulty            Final Difficulty.
     * @param {string|null} args.tier
     * @param {object|null} [args.difficultyParts]   conflictDifficulty() output, for the breakdown hint.
     * @param {string|null} [args.sourceLabel]       Single label for every source (Armor: "Durabilidade").
     * @param {object} [args.selection]              Item names picked in the dialog.
     * @param {string|null} [args.attribute]         Attribute shown after the Skill ("Luta (MD)").
     */
    #rollCardContext({
        roll,
        pool,
        resultType,
        difficulty,
        tier,
        difficultyParts = null,
        sourceLabel = null,
        selection = {},
        attribute = null,
    }) {
        const config = CONFIG.BRUMAS;
        const i18n = game.i18n;
        const labelFor = sourceLabel
            ? () => sourceLabel
            : (source) =>
                  config.diceSources[source] ? i18n.localize(config.diceSources[source].label) : '';
        const view = rollBreakdownView({
            diceTerms: roll.dice,
            pool,
            labelFor,
            fullSummary: !sourceLabel,
        });
        const successes = view.tally.successes;
        const modified =
            difficultyParts &&
            (difficultyParts.disadvantage > 0 ||
                difficultyParts.vitality > 0 ||
                difficultyParts.reduction > 0);
        const names = (list) => (list?.length ? list.join(', ') : null);
        return {
            ...view,
            actorImg: this.img,
            actorName: this.name,
            resultType,
            resultLabel: i18n.localize(config.resultTypes[resultType].label),
            successTitle: i18n.format(
                successes === 1 ? 'BRUMAS.Roll.successTitleOne' : 'BRUMAS.Roll.successTitleMany',
                {
                    count: successes,
                }
            ),
            difficulty,
            tierLabel: tier ? i18n.localize(config.difficultyTiers[tier].label) : null,
            difficultyBreakdown: modified
                ? i18n.format('BRUMAS.Roll.difficultyBreakdown', difficultyParts)
                : null,
            attributeAbbr: attribute ? i18n.localize(config.attributes[attribute].abbr) : null,
            knowledgeNames: names(selection.knowledgeNames),
            advantageNames: names(selection.advantageNames),
            disadvantageNames: names(selection.disadvantageNames),
        };
    }
    /** Render a roll chat card, making sure the shared "Dados Rolados" partial is registered. */
    async #renderRollCard(template, context) {
        const handlebars = foundry.applications.handlebars;
        if (!globalThis.Handlebars?.partials?.[ROLL_BREAKDOWN_PARTIAL]) {
            await handlebars.loadTemplates([ROLL_BREAKDOWN_PARTIAL]);
        }
        return handlebars.renderTemplate(template, context);
    }
    #bonusLine(bonusAttribute) {
        if (!bonusAttribute) return null;
        return game.i18n.format('BRUMAS.Roll.bonusSpent', {
            attribute: game.i18n.localize(CONFIG.BRUMAS.attributes[bonusAttribute].abbr),
        });
    }
    /**
     * Automatically apply mechanical side effects of a Conflict/Attack roll to the character:
     * spend PB (if used), grant Destiny Coins (1 -> Chaos, 12 -> Inspiration, cap 3),
     * and record earned Extra Action Card draws (3+ successes & >=50%).
     */
    async #applyRollOutcome(outcome, { bonusPoints = 0, talent = null } = {}) {
        const patch = {};
        if (bonusPoints > 0) {
            patch['system.resources.pb.value'] = Math.max(
                0,
                (this.system.resources.pb?.value ?? 0) - bonusPoints
            );
        }
        const chaosGain = outcome.coins?.chaos?.gained ?? 0;
        if (chaosGain > 0) {
            patch['system.coins.chaos'] = Math.min(
                COIN_CAP,
                (this.system.coins?.chaos ?? 0) + chaosGain
            );
        }
        const inspGain = outcome.coins?.inspiration?.gained ?? 0;
        if (inspGain > 0) {
            patch['system.coins.inspiration'] = Math.min(
                COIN_CAP,
                (this.system.coins?.inspiration ?? 0) + inspGain
            );
        }
        if (outcome.drawsCard && talent && isTalentKey(talent)) {
            const pending = [...(this.system.pendingCardDraws ?? []), talent];
            patch['system.pendingCardDraws'] = pending;
        }
        if (Object.keys(patch).length > 0) {
            await this.update(patch);
        }
    }
    /**
     * Roll a Conflict Test and post it to chat (brpg.pdf p.8, p.10-13).
     * Applies PJ vitality DN modifier (+1 Ferido, +2 Atordoado) when `applyVitalityPenalty` is true.
     */
    async rollConflict(options = {}) {
        const config = CONFIG.BRUMAS;
        const i18n = game.i18n;
        const built = this.#buildConflictRoll(options);
        const { roll, pool, bonusAttribute, bonusPoints } = built;
        await roll.evaluate();
        const outcome = roll.getOutcome({
            held: {
                chaos: this.system.coins.chaos,
                inspiration: this.system.coins.inspiration,
            },
        });
        // Consume any armed Extra Action Card guaranteed successes matching this roll.
        const armedBefore = this.getFlag?.('brumas-rpg', 'armedCards') ?? [];
        const armedCheck = consumeArmedSuccesses(armedBefore, {
            talent: options.talent,
            skill: options.skill,
        });
        if (armedCheck.bonusSuccesses > 0) {
            outcome.successes += armedCheck.bonusSuccesses;
            if (outcome.successes >= outcome.difficulty && (outcome.type === 'failure' || outcome.type === 'partial')) {
                outcome.type = 'success';
            } else if (outcome.successes > 0 && outcome.type === 'failure') {
                outcome.type = 'partial';
            }
            await this.setFlag('brumas-rpg', 'armedCards', armedCheck.remaining);
            const consumedIds = new Set(armedCheck.consumed.map((c) => c.cardId));
            const fxToDelete = this.effects
                ?.filter((e) => e.getFlag?.('brumas-rpg', 'armedCard') && consumedIds.has(e.getFlag?.('brumas-rpg', 'cardId')))
                ?.map((e) => e.id) ?? [];
            if (fxToDelete.length) await this.deleteEmbeddedDocuments('ActiveEffect', fxToDelete);
        }
        // Record failed roll so the `sorte` Extra Action Card can re-roll it.
        if (outcome.type === 'failure' || outcome.type === 'criticalFailure') {
            await this.setFlag?.('brumas-rpg', 'lastFailedRoll', {
                talent: options.talent,
                skill: options.skill,
                difficulty: options.difficulty,
                attribute: options.attribute,
                knowledgeId: options.knowledgeId ?? null,
                advantageDice: options.advantageDice ?? 0,
                narratorDice: options.narratorDice ?? 0,
            });
        }
        await this.#applyRollOutcome(outcome, {
            bonusPoints,
            talent: options.talent,
        });
        const { talent, skill } = options;
        const content = await this.#renderRollCard(CHAT_TEMPLATE, {
            ...this.#rollCardContext({
                roll,
                pool,
                resultType: outcome.type,
                difficulty: outcome.difficulty,
                tier: outcome.tier,
                difficultyParts: built.difficultyParts,
                selection: built.selection,
                attribute: built.shownAttribute,
            }),
            talentLabel: i18n.localize(config.talents[talent].label),
            skillLabel: i18n.localize(config.skills[skill].label),
            coinLines: this.#coinLines(outcome),
            drawsCard: outcome.drawsCard,
            actorId: this.id,
            talentKey: talent,
            bonusLine: bonusPoints ? this.#bonusLine(bonusAttribute) : null,
        });
        const msg = await roll.toMessage({
            speaker: foundry.documents.ChatMessage.implementation.getSpeaker({
                actor: this,
            }),
            flavor: `${i18n.localize(config.talents[talent].label)}: ${i18n.localize(config.skills[skill].label)}`,
            content,
        });
        if (outcome.drawsCard && this.#canClaimEarnedCard()) {
            queueMicrotask(() => promptEarnedCard(this, talent));
        }
        return msg;
    }
    /**
     * Whether the current user gets the earned-card Pop-up right after a roll: only a non-GM owner.
     * When the Narrator rolls for a player's character the draw stays pending for the player to claim.
     */
    #canClaimEarnedCard() {
        return cardAccess({
            isGM: Boolean(game.user?.isGM),
            isOwner: Boolean(this.isOwner),
            hasPlayerOwner: Boolean(this.hasPlayerOwner),
        }).canClaim;
    }
    /**
     * Roll an attack with a Weapon or Power ("Ofício ou Classe"; brpg.pdf p.8, p.10).
     * Uses the same Conflict Test pool, classifies with `resolveAttackRoll` and rolls the weapon/power
     * damage dice (`damageDice`) when present. Raw damage only: Absorption and Vitality are manual.
     * @param {string} itemId
     * @param {object} options   Conflict dialog options; `talent` comes from the Item.
     */
    async rollItemAttack(itemId, options = {}) {
        const config = CONFIG.BRUMAS;
        const i18n = game.i18n;
        const item = this.items.get(itemId);
        if (!isAttackItem(item)) throw new Error(i18n.localize('BRUMAS.Error.notAttackItem'));
        const built = this.#buildConflictRoll({
            ...options,
            talent: item.system.talent,
        });
        const { roll, pool, finalDifficulty, bonusAttribute, bonusPoints } = built;
        await roll.evaluate();
        const outcome = roll.getOutcome({
            held: {
                chaos: this.system.coins.chaos,
                inspiration: this.system.coins.inspiration,
            },
        });
        // Consume armed damage bonus (`danoConcentrado`: +1 damage die per success)
        const armedAtk = this.getFlag?.('brumas-rpg', 'armedCards') ?? [];
        const dmgCheck = consumeArmedDamageBonus(armedAtk);
        if (dmgCheck.dicePerSuccess > 0) {
            await this.setFlag('brumas-rpg', 'armedCards', dmgCheck.remaining);
            const consumedIds = new Set(dmgCheck.consumed.map((c) => c.cardId));
            const fxToDelete = this.effects
                ?.filter((e) => e.getFlag?.('brumas-rpg', 'armedCard') && consumedIds.has(e.getFlag?.('brumas-rpg', 'cardId')))
                ?.map((e) => e.id) ?? [];
            if (fxToDelete.length) await this.deleteEmbeddedDocuments('ActiveEffect', fxToDelete);
        }
        await this.#applyRollOutcome(outcome, {
            bonusPoints,
            talent: item.system.talent,
        });
        // Full damage: roll the catalog damage dice when the text has dice notation, else the numeric field.
        let fullBase = item.system.fullDamage;
        let damageRoll = null;
        let damageFormula = damageFormulaFor(item.system.damageDice, {
            cor: this.system.attributes.cor.value,
        });
        if (damageFormula && dmgCheck.dicePerSuccess > 0 && outcome.successes > 0) {
            const dieMatch = damageFormula.match(/d(\d+)/i);
            const dieFaces = dieMatch ? dieMatch[1] : '6';
            const extraDice = outcome.successes * dmgCheck.dicePerSuccess;
            damageFormula = `${damageFormula} + ${extraDice}d${dieFaces}`;
        }
        if (damageFormula) {
            try {
                damageRoll = new foundry.dice.Roll(damageFormula);
                await damageRoll.evaluate();
                fullBase = damageRoll.total;
            } catch (err) {
                damageRoll = null;
                console.warn(
                    `Brumas RPG | invalid damageDice "${damageFormula}" on ${item.name}`,
                    err
                );
            }
        }
        const attack = resolveAttackRoll({
            dice: roll.faces,
            difficulty: finalDifficulty,
            fullDamage: fullBase,
            partialDamage: item.system.partialDamage,
        });
        const kindLabel =
            item.type === 'power'
                ? i18n.localize(`BRUMAS.Power.Kind.${item.system.kind}`)
                : i18n.localize(config.equipmentCategories[item.system.category].label);
        const content = await this.#renderRollCard(ATTACK_TEMPLATE, {
            ...this.#rollCardContext({
                roll,
                pool,
                resultType: attack.type,
                difficulty: finalDifficulty,
                tier: outcome.tier,
                difficultyParts: built.difficultyParts,
                selection: built.selection,
                attribute: built.shownAttribute,
            }),
            itemName: item.name,
            itemImg: item.img,
            itemKindLabel: kindLabel,
            talentLabel: i18n.localize(config.talents[item.system.talent].label),
            skillLabel: i18n.localize(config.skills[options.skill].label),
            coinLines: this.#coinLines(outcome),
            drawsCard: outcome.drawsCard,
            actorId: this.id,
            talentKey: item.system.talent,
            bonusLine: bonusPoints ? this.#bonusLine(bonusAttribute) : null,
            rawDamage: attack.rawDamage,
            fullBase,
            partialMin: attack.partialMin,
            damageFormula: damageFormula || null,
            damageTotal: damageRoll ? damageRoll.total : null,
            partialDamage: item.system.partialDamage,
        });
        const msg = await roll.toMessage({
            speaker: foundry.documents.ChatMessage.implementation.getSpeaker({
                actor: this,
            }),
            flavor: `${item.name}: ${i18n.localize(config.skills[options.skill].label)}`,
            content,
        });
        if (outcome.drawsCard && this.#canClaimEarnedCard()) {
            queueMicrotask(() => promptEarnedCard(this, item.system.talent));
        }
        return msg;
    }
    /**
     * Roll Armor Resistance using custom d12 dice ("Dados Customizados" - Resistência da Armadura).
     * Rolls `durability` dice as a custom BrumasRoll and posts the result to chat.
     * @param {string} itemId
     */
    async rollArmorResistance(itemId) {
        const i18n = game.i18n;
        const item = this.items.get(itemId);
        if (item?.type !== 'equipment' || item.system.category !== 'armor') {
            throw new Error(i18n.localize('BRUMAS.Error.armorOnly'));
        }
        const diceCount = item.system.durability;
        if (diceCount < 1) throw new Error(i18n.localize('BRUMAS.Error.armorBroken'));
        const pool = {
            sources: [
                {
                    source: 'talent',
                    dice: diceCount,
                },
            ],
            total: diceCount,
        };
        const roll = BrumasRoll.fromPool(pool, {
            difficulty: 1,
            armorResistance: true,
            itemId,
        });
        await roll.evaluate();
        const outcome = roll.getOutcome({
            held: {
                chaos: 0,
                inspiration: 0,
            },
        });
        const content = await this.#renderRollCard(CHAT_TEMPLATE, {
            ...this.#rollCardContext({
                roll,
                pool,
                resultType: outcome.type,
                difficulty: 1,
                tier: null,
                sourceLabel: i18n.localize('BRUMAS.Equipment.durability'),
            }),
            talentLabel: item.name,
            skillLabel: i18n.localize('BRUMAS.Equipment.armorResistance'),
            coinLines: [],
            drawsCard: false,
            bonusLine: null,
        });
        return roll.toMessage({
            speaker: foundry.documents.ChatMessage.implementation.getSpeaker({
                actor: this,
            }),
            flavor: `${item.name} - ${i18n.localize('BRUMAS.Equipment.armorResistance')}`,
            content,
        });
    }
    /* -------------------------------------------- */
    /*  Equipment: armor wear & repair              */
    /* -------------------------------------------- */
    /**
     * Wear 1 point of Durability (or `wear`) from an Armor Item. Absorption drops to 0 when D reaches 0.
     * @param {string} itemId
     * @param {number} [wear=1]
     */
    async wearArmorItem(itemId, wear = 1) {
        const i18n = game.i18n;
        const item = this.items.get(itemId);
        if (item?.type !== 'equipment' || item.system.category !== 'armor') {
            throw new Error(i18n.localize('BRUMAS.Error.armorOnly'));
        }
        const result = wearArmorRule({
            durability: item.system.durability,
            wear,
        });
        await item.update({
            'system.durability': result.durability,
        });
        return result;
    }
    /**
     * Apply the armor wear rule ("Ofício ou Classe"): raw damage >= 50% of Absorption costs 1 Durability.
     * @param {string} itemId
     * @param {number} rawDamage
     */
    async applyArmorDamage(itemId, rawDamage) {
        const item = this.items.get(itemId);
        if (item?.type !== 'equipment' || item.system.category !== 'armor') {
            throw new Error(game.i18n.localize('BRUMAS.Error.armorOnly'));
        }
        if (
            !armorWearTrigger({
                absorption: item.system.absorption,
                rawDamage,
            })
        )
            return null;
        return this.wearArmorItem(itemId, 1);
    }
    /** Restore an Armor Item Durability to its maximum. */
    async repairArmor(itemId) {
        const i18n = game.i18n;
        const item = this.items.get(itemId);
        if (item?.type !== 'equipment' || item.system.category !== 'armor') {
            throw new Error(i18n.localize('BRUMAS.Error.armorOnly'));
        }
        await item.update({
            'system.durability': item.system.maxDurability,
        });
        return item.system.maxDurability;
    }
    /* -------------------------------------------- */
    /*  Extra Action Cards                          */
    /* -------------------------------------------- */
    /**
     * Draw an Extra Action Card of a Talent (its suit only) into this character's hand (max 3).
     * Returns null, without changing the hand or the pending draw, when the Talent is invalid or the suit has no
     * card left (a warning is shown in both cases).
     * @param {string} talent
     * @returns {Promise<object|null>}  the card definition drawn
     */
    async drawExtraCard(talent) {
        const i18n = game.i18n;
        // Operator rule: the GM never draws, plays or discards Extra Action Cards (defence in depth: the UI hides these).
        if (game.user?.isGM) {
            ui.notifications.warn(i18n.localize('BRUMAS.Lockout.restricted'));
            return null;
        }
        if (this.type !== 'character') throw new Error(i18n.localize('BRUMAS.Error.characterOnly'));
        const hand = [...(this.system.cards ?? [])];
        if (hand.length >= CARD_HAND_MAX) {
            throw new Error(i18n.localize('BRUMAS.Error.cardHandFull'));
        }
        const pending = [...(this.system.pendingCardDraws ?? [])];
        const pendingIdx = pending.indexOf(talent);
        if (game.user && !game.user.isGM && pendingIdx === -1) {
            throw new Error(i18n.localize('BRUMAS.Error.noPendingCardDraw'));
        }
        if (!isTalentKey(talent)) {
            ui.notifications.warn(i18n.localize('BRUMAS.Error.invalidCardTalent'));
            return null;
        }
        const drawn = await requestDrawFromWorldDeck(talent);
        if (!drawn?.cardId || !EXTRA_ACTION_CARDS[drawn.cardId]) {
            ui.notifications.warn(i18n.localize('BRUMAS.Error.noCardAvailable'));
            return null;
        }
        const card = EXTRA_ACTION_CARDS[drawn.cardId];
        hand.push(card.id);
        const patch = {
            'system.cards': hand,
        };
        if (pendingIdx !== -1) {
            pending.splice(pendingIdx, 1);
            patch['system.pendingCardDraws'] = pending;
        }
        await this.update(patch);
        // Show other players and the GM that a card of this suit was drawn (card-back ONLY, face stays private).
        broadcastCardSurprise({
            talent: card.talent ?? talent,
            actorName: this.name,
            playLocal: false,
        });
        await postCardDrawChatMessage(this, card.talent ?? talent);
        return card;
    }
    /**
     * Play an Extra Action Card from hand by index, respecting Vitality & Death rules.
     * @param {number} index
     */
    async playExtraCard(index) {
        const i18n = game.i18n;
        const config = CONFIG.BRUMAS;
        if (game.user?.isGM) {
            ui.notifications.warn(i18n.localize('BRUMAS.Lockout.restricted'));
            return null;
        }
        if (this.type !== 'character') throw new Error(i18n.localize('BRUMAS.Error.characterOnly'));
        const hand = [...(this.system.cards ?? [])];
        const cardId = hand[index];
        if (!cardId || !EXTRA_ACTION_CARDS[cardId]) {
            throw new Error(
                i18n.format('BRUMAS.Error.unknownCard', {
                    index: String(index),
                })
            );
        }
        const check = canPlayCard({
            cardId,
            condition: this.system.vitalityCondition,
        });
        if (!check.allowed) {
            throw new Error(
                i18n.localize(
                    check.reason === 'dead'
                        ? 'BRUMAS.Error.deadCannotPlayCard'
                        : 'BRUMAS.Error.incapacitatedCannotPlayCard'
                )
            );
        }
        const card = EXTRA_ACTION_CARDS[cardId];
        const cardConfig = config.extraActionCards[cardId];
        const cardName = i18n.localize(cardConfig.label);
        const cardEffect = i18n.localize(cardConfig.effect);
        hand.splice(index, 1);

        const mech = await executeCardMechanic(this, cardId, {
            cardName,
            cardEffect,
            icon: config.icons.talents[card.talent],
        });
        const updateData = {
            ...mech.updateData,
            'system.cards': hand,
        };
        if (updateData.__stolenCardId) {
            if (hand.length < CARD_HAND_MAX) hand.push(updateData.__stolenCardId);
            delete updateData.__stolenCardId;
            updateData['system.cards'] = hand;
        }
        await this.update(updateData);
        await returnCardToDiscard(cardId);
        broadcastCardPlay({
            talent: card.talent,
            faceImg: config.cardFaces?.[card.id] ?? '',
            backImg: config.cardBacks?.[card.talent] ?? '',
            cardName,
            cardEffect,
            actorName: this.name,
        });
        const content = await foundry.applications.handlebars.renderTemplate(EXTRA_CARD_TEMPLATE, {
            talentKey: card.talent,
            talentIcon: config.icons.talents[card.talent],
            faceImg: config.cardFaces?.[card.id] ?? '',
            cardName,
            talentLabel: i18n.localize(config.talents[card.talent].label),
            cardEffect,
            pbNote: null,
            guaranteedNote:
                card.guaranteedSuccesses > 0
                    ? i18n.format('BRUMAS.Cards.guaranteedNote', {
                          count: card.guaranteedSuccesses,
                      })
                    : null,
            mechanicNotes: mech.notes,
        });
        const chatMsg = await foundry.documents.ChatMessage.implementation.create({
            speaker: foundry.documents.ChatMessage.implementation.getSpeaker({
                actor: this,
            }),
            flavor: `${i18n.localize('BRUMAS.Cards.title')}: ${cardName}`,
            content,
        });
        if (mech.rerollPayload) {
            queueMicrotask(() => this.rollConflict(mech.rerollPayload));
        }
        return chatMsg;
    }
    /**
     * Discard an Extra Action Card from hand by index.
     * @param {number} index
     */
    async discardExtraCard(index) {
        if (game.user?.isGM) {
            ui.notifications.warn(game.i18n.localize('BRUMAS.Lockout.restricted'));
            return;
        }
        const hand = [...(this.system.cards ?? [])];
        if (index < 0 || index >= hand.length) return;
        const [removed] = hand.splice(index, 1);
        await this.update({
            'system.cards': hand,
        });
        if (removed) await returnCardToDiscard(removed);
    }
    /* -------------------------------------------- */
    /*  Destiny Coins                               */
    /* -------------------------------------------- */
    /**
     * Trigger a Chaotic or Inspiring Event when 3 Destiny Coins of that type are held (brpg.pdf p.12).
     * Discards all 3 coins and posts the event to chat.
     * @param {"chaos"|"inspiration"} type
     */
    async triggerDestinyEvent(type) {
        const i18n = game.i18n;
        if (this.type !== 'character') throw new Error(i18n.localize('BRUMAS.Error.characterOnly'));
        if (type !== 'chaos' && type !== 'inspiration')
            throw new RangeError(`unknown coin type: ${type}`);
        if (type === 'chaos' && game.user && !game.user.isGM) {
            throw new Error(i18n.localize('BRUMAS.Error.gmOnlyChaos'));
        }
        if ((this.system.coins?.[type] ?? 0) < COIN_CAP) {
            throw new Error(i18n.localize('BRUMAS.Error.notEnoughCoins'));
        }
        await this.update({
            [`system.coins.${type}`]: 0,
        });
        broadcastCoinDrop({
            coinType: type,
            actorName: this.name,
        });
        const eventTitle = i18n.localize(
            type === 'chaos' ? 'BRUMAS.Coin.chaoticEvent' : 'BRUMAS.Coin.inspiringEvent'
        );
        const eventDescription = i18n.localize(
            type === 'chaos' ? 'BRUMAS.Coin.chaoticEventDesc' : 'BRUMAS.Coin.inspiringEventDesc'
        );
        const content = await foundry.applications.handlebars.renderTemplate(
            DESTINY_EVENT_TEMPLATE,
            {
                eventTitle,
                eventDescription,
            }
        );
        return foundry.documents.ChatMessage.implementation.create({
            speaker: foundry.documents.ChatMessage.implementation.getSpeaker({
                actor: this,
            }),
            flavor: eventTitle,
            content,
        });
    }
    /* -------------------------------------------- */
    /*  XP Evolution                                */
    /* -------------------------------------------- */
    /**
     * Spend XP to upgrade a Talent Item by +1 level (brpg.pdf p.20).
     * @param {string} talent
     */
    async upgradeTalentWithXp(talent) {
        const i18n = game.i18n;
        if (this.type !== 'character') throw new Error(i18n.localize('BRUMAS.Error.characterOnly'));
        const item = this.getTalentItem(talent);
        if (!item) {
            throw new Error(
                i18n.format('BRUMAS.Error.talentItemMissing', {
                    talent: i18n.localize(`BRUMAS.Talent.${talent}`),
                })
            );
        }
        const currentLevel = item.system.level;
        const check = canUpgradeTalent({
            currentLevel,
            xp: this.system.xp,
        });
        if (!check.allowed) throw new Error(i18n.localize('BRUMAS.Error.notEnoughXp'));
        await this.update({
            'system.xp': check.remainingXp,
        });
        await item.update({
            'system.level': currentLevel + 1,
        });
    }
    /**
     * Spend 300 XP to buy +1 Knowledge Point (PC) (brpg.pdf p.20).
     */
    async buyPcWithXp() {
        const i18n = game.i18n;
        if (this.type !== 'character') throw new Error(i18n.localize('BRUMAS.Error.characterOnly'));
        const check = canBuyPc({
            xp: this.system.xp,
        });
        if (!check.allowed) throw new Error(i18n.localize('BRUMAS.Error.notEnoughXp'));
        await this.update({
            'system.resources.pc.value': this.system.resources.pc.value + 1,
            'system.xp': check.remainingXp,
        });
    }
    /**
     * Spend 1 PC to raise a Knowledge Item by +1 level ("Conhecimentos": 1 PC per level).
     * @param {string} itemId
     */
    async upgradeKnowledgeWithPc(itemId) {
        const i18n = game.i18n;
        if (this.type !== 'character') throw new Error(i18n.localize('BRUMAS.Error.characterOnly'));
        const item = this.items.get(itemId);
        if (item?.type !== 'knowledge')
            throw new Error(i18n.localize('BRUMAS.Error.knowledgeOnly'));
        const check = canUpgradeKnowledge({
            currentLevel: item.system.level,
            pc: this.system.resources.pc.value,
        });
        if (!check.allowed) {
            throw new Error(
                i18n.localize(
                    check.cost === null
                        ? 'BRUMAS.Error.knowledgeMaxLevel'
                        : 'BRUMAS.Error.notEnoughPc'
                )
            );
        }
        await this.update({
            'system.resources.pc.value': check.remainingPc,
        });
        await item.update({
            'system.level': item.system.level + 1,
        });
    }
    /* -------------------------------------------- */
    /*  NPC attacks                                 */
    /* -------------------------------------------- */
    /**
     * Publish a registered NPC attack to chat ("Criando NPCs" §9 & §12).
     * Does not deduct Vitality from any target automatically.
     * @param {number} index   Index inside `this.system.attacks`.
     * @returns {Promise<ChatMessage|object>}
     */
    async postNpcAttack(index) {
        const i18n = game.i18n;
        const config = CONFIG.BRUMAS;
        if (this.type !== 'npc') throw new Error(i18n.localize('BRUMAS.Error.npcOnly'));
        const attack = this.system.attacks?.[index];
        if (!attack)
            throw new Error(
                i18n.format('BRUMAS.Error.unknownAttack', {
                    index: String(index),
                })
            );
        const condition = this.system.vitalityCondition;
        const talentEntry = this.system.talents[attack.talent];
        const effectivePressure = talentEntry?.effectivePressure ?? null;
        const talentLabel = i18n.localize(config.talents[attack.talent].label);
        const conditionLabel = i18n.localize(config.npcVitalityConditions[condition.key].label);
        const failureDamage =
            effectivePressure !== null
                ? npcAttackRawDamage({
                      reactionOutcome: 'failure',
                      fullDamage: attack.fullDamage,
                      partialDamage: attack.partialDamage,
                      effectivePressure,
                  })
                : null;
        const content = await foundry.applications.handlebars.renderTemplate(NPC_ATTACK_TEMPLATE, {
            attackName: attack.name || i18n.localize('BRUMAS.Npc.unnamedAttack'),
            talentLabel,
            conditionLabel,
            incapacitated: condition.incapacitated,
            effectivePressure,
            fullDamage: attack.fullDamage,
            partialDamage: attack.partialDamage,
            failureDamage,
            description: attack.description,
        });
        return foundry.documents.ChatMessage.implementation.create({
            speaker: foundry.documents.ChatMessage.implementation.getSpeaker({
                actor: this,
            }),
            flavor: `${this.name}: ${attack.name || i18n.localize('BRUMAS.Npc.unnamedAttack')}`,
            content,
        });
    }
}

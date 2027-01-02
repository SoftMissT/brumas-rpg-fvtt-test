/**
 * Foundry VTT runtime execution engine for all 25 Extra Action Cards
 * + secret-safe chat announcement on card draw.
 */
import { escapeHtml } from '../catalog/build.mjs';
import { CARD_HAND_MAX, EXTRA_ACTION_CARDS } from '../rules/cards.mjs';
import {
    canReuseCardOnTarget,
    getCardMechanic,
    recordCardTargetUse,
} from '../rules/card-engine.mjs';

const FLAG_SCOPE = 'brumas-rpg';

/**
 * Post a secret-safe chat message when a player draws/keeps an Extra Action Card.
 * Shows ONLY the official card-back & talent suit — NEVER the card face, name, or ID.
 */
export async function postCardDrawChatMessage(actor, talent) {
    if (!actor || typeof foundry === 'undefined') return null;
    const config = CONFIG.BRUMAS;
    const i18n = game.i18n;
    const safeTalent = config?.talents?.[talent] ? talent : 'combat';
    const backImg = config?.cardBacks?.[safeTalent] ?? config?.cardBacks?.combat ?? '';
    const talentLabel = config?.talents?.[safeTalent]
        ? i18n.localize(config.talents[safeTalent].label)
        : safeTalent;
    const title = i18n.format('BRUMAS.Cards.surpriseTitle', { talent: talentLabel });
    const subtitle = i18n.localize('BRUMAS.Cards.surpriseSub');

    const content = `
    <div class="brumas-chat brumas-card-draw-chat brumas-card-theme--${escapeHtml(safeTalent)}">
      <div class="brumas-card-draw-row">
        ${backImg ? `<img class="brumas-card-draw-thumb" src="${escapeHtml(backImg)}" alt="" loading="lazy">` : ''}
        <div class="brumas-card-draw-meta">
          <strong class="brumas-card-draw-title">${escapeHtml(title)}</strong>
          <p class="brumas-card-draw-sub">${escapeHtml(subtitle)}</p>
        </div>
      </div>
    </div>
  `;

    return foundry.documents.ChatMessage.implementation.create({
        speaker: foundry.documents.ChatMessage.implementation.getSpeaker({ actor }),
        flavor: title,
        content,
    });
}

function getFirstTargetActor() {
    const targets = Array.from(game.user?.targets ?? []);
    return targets[0]?.actor ?? null;
}

async function createCardActiveEffect(targetActor, { cardId, name, icon, description, flags = {} }) {
    if (!targetActor?.createEmbeddedDocuments) return false;
    try {
        await targetActor.createEmbeddedDocuments('ActiveEffect', [
            {
                name,
                img: icon || 'icons/svg/aura.svg',
                description,
                origin: targetActor.uuid,
                flags: {
                    [FLAG_SCOPE]: {
                        cardId,
                        ...flags,
                    },
                },
            },
        ]);
        return true;
    } catch (err) {
        console.warn(`Brumas RPG | could not create ActiveEffect for ${cardId} on ${targetActor.name}`, err);
        return false;
    }
}

/**
 * Execute the full mechanical effect of an Extra Action Card when played.
 * Returns `{ notes: string[], updateData: object, rerollPayload?: object }`.
 */
export async function executeCardMechanic(actor, cardId, { cardName, cardEffect, icon } = {}) {
    const mechanic = getCardMechanic(cardId);
    const notes = [];
    const updateData = {};
    let rerollPayload = null;

    if (!mechanic || !actor) return { notes, updateData, rerollPayload };

    const i18n = game.i18n;
    const armed = [...(actor.getFlag?.(FLAG_SCOPE, 'armedCards') ?? [])];
    const usedTargets = { ...(actor.getFlag?.(FLAG_SCOPE, 'cardUsedTargets') ?? {}) };

    switch (mechanic.kind) {
        case 'pbRecovery': {
            const maxPb = actor.system.resources?.pb?.max ?? 0;
            const curPb = actor.system.resources?.pb?.value ?? 0;
            const nextPb = mechanic.amount === 'all' ? maxPb : Math.min(maxPb, curPb + mechanic.amount);
            updateData['system.resources.pb.value'] = nextPb;
            notes.push(
                i18n.format('BRUMAS.Cards.pbRecovered', {
                    value: nextPb,
                    max: maxPb,
                })
            );
            break;
        }

        case 'armGuaranteedSuccesses': {
            const entry = {
                cardId,
                cardName,
                kind: 'armGuaranteedSuccesses',
                count: mechanic.count,
                talent: mechanic.talent,
                skillHint: mechanic.skillHint ?? null,
                createdAt: Date.now(),
            };
            armed.push(entry);
            updateData[`flags.${FLAG_SCOPE}.armedCards`] = armed;
            await createCardActiveEffect(actor, {
                cardId,
                name: `${cardName} (+${mechanic.count} Sucesso${mechanic.count > 1 ? 's' : ''})`,
                icon,
                description: cardEffect,
                flags: { armedCard: true, count: mechanic.count, talent: mechanic.talent },
            });
            notes.push(
                `Motor armado: +${mechanic.count} Sucesso${mechanic.count > 1 ? 's' : ''} garantido${mechanic.count > 1 ? 's' : ''} aplicado automaticamente no próximo teste compatível.`
            );
            break;
        }

        case 'armDamagePerSuccess': {
            armed.push({
                cardId,
                cardName,
                kind: 'armDamagePerSuccess',
                dicePerSuccess: mechanic.dicePerSuccess,
                createdAt: Date.now(),
            });
            updateData[`flags.${FLAG_SCOPE}.armedCards`] = armed;
            await createCardActiveEffect(actor, {
                cardId,
                name: `${cardName} (+${mechanic.dicePerSuccess} dado/Sucesso)`,
                icon,
                description: cardEffect,
                flags: { armedCard: true, dicePerSuccess: mechanic.dicePerSuccess },
            });
            notes.push(
                `Motor armado: próximo ataque adiciona +${mechanic.dicePerSuccess} dado de dano por Sucesso obtido.`
            );
            break;
        }

        case 'armHealBonus': {
            armed.push({
                cardId,
                cardName,
                kind: 'armHealBonus',
                healDiePerSuccess: mechanic.healDiePerSuccess,
                cleanseNegativeEffects: mechanic.cleanseNegativeEffects,
                createdAt: Date.now(),
            });
            updateData[`flags.${FLAG_SCOPE}.armedCards`] = armed;
            const target = getFirstTargetActor();
            await createCardActiveEffect(actor, {
                cardId,
                name: `${cardName} (+${mechanic.healDiePerSuccess} PV/Sucesso)`,
                icon,
                description: cardEffect,
                flags: { armedCard: true },
            });
            if (target && target.isOwner) {
                const neg = target.effects?.filter((e) => e.getFlag?.(FLAG_SCOPE, 'isNegative')) ?? [];
                if (neg.length) {
                    await target.deleteEmbeddedDocuments('ActiveEffect', neg.map((e) => e.id));
                    notes.push(`Efeitos negativos removidos de ${target.name}.`);
                }
            }
            notes.push(`Motor armado: +${mechanic.healDiePerSuccess} PV por Sucesso no teste de cura e remoção de efeitos negativos.`);
            break;
        }

        case 'firstInInitiative': {
            const combat = game.combat;
            const combatant = combat?.combatants?.find((c) => c.actorId === actor.id);
            if (combat && combatant) {
                const maxInit = combat.combatants.reduce(
                    (acc, c) => (typeof c.initiative === 'number' ? Math.max(acc, c.initiative) : acc),
                    0
                );
                await combat.setInitiative(combatant.id, maxInit + 1);
                notes.push(`Iniciativa definida para ${maxInit + 1} — ${actor.name} age primeiro na cena!`);
            } else {
                await createCardActiveEffect(actor, {
                    cardId,
                    name: `${cardName} (1º a Agir)`,
                    icon,
                    description: cardEffect,
                });
                notes.push(`${actor.name} age primeiro na cena, sem rolar Iniciativa.`);
            }
            break;
        }

        case 'grantAllyGuaranteedSuccesses': {
            const target = getFirstTargetActor();
            if (target && target.id !== actor.id) {
                if (target.isOwner) {
                    const targetArmed = [...(target.getFlag?.(FLAG_SCOPE, 'armedCards') ?? [])];
                    targetArmed.push({
                        cardId,
                        cardName,
                        kind: 'armGuaranteedSuccesses',
                        count: mechanic.count,
                        talent: 'any',
                        fromActor: actor.name,
                        createdAt: Date.now(),
                    });
                    await target.setFlag(FLAG_SCOPE, 'armedCards', targetArmed);
                    await createCardActiveEffect(target, {
                        cardId,
                        name: `${cardName} (+${mechanic.count} Sucesso)`,
                        icon,
                        description: cardEffect,
                        flags: { armedCard: true, count: mechanic.count, talent: 'any' },
                    });
                }
                notes.push(`+${mechanic.count} Sucesso garantido concedido a ${target.name} para o próximo Teste de Talento.`);
            } else {
                notes.push(`Selecione um aliado como alvo no mapa para doar +${mechanic.count} Sucesso garantido.`);
            }
            break;
        }

        case 'stealRandomCard': {
            const target = getFirstTargetActor();
            const victim =
                target && target.id !== actor.id && (target.system?.cards?.length ?? 0) > 0
                    ? target
                    : game.actors?.find(
                          (a) =>
                              a.type === 'character' &&
                              a.id !== actor.id &&
                              (a.system?.cards?.length ?? 0) > 0
                      ) ?? null;

            if (victim) {
                const victimHand = [...(victim.system.cards ?? [])];
                const stealIdx = Math.floor(Math.random() * victimHand.length);
                const [stolenId] = victimHand.splice(stealIdx, 1);
                if (stolenId && EXTRA_ACTION_CARDS[stolenId]) {
                    const currentHand = [...(actor.system.cards ?? [])];
                    if (currentHand.length < CARD_HAND_MAX) {
                        if (victim.isOwner) {
                            await victim.update({ 'system.cards': victimHand });
                        } else {
                            game.socket?.emit('system.brumas-rpg', {
                                type: 'cardStealCommit',
                                victimActorId: victim.id,
                                stolenIndex: stealIdx,
                            });
                        }
                        updateData.__stolenCardId = stolenId;
                        notes.push(`Roubou 1 carta secreta da mão de ${victim.name}!`);
                    } else {
                        notes.push(`Mão cheia (máx. ${CARD_HAND_MAX} cartas) — não foi possível guardar a carta roubada.`);
                    }
                }
            } else {
                notes.push('Nenhum outro personagem com cartas na mão encontrado para roubar.');
            }
            break;
        }

        case 'rerollLastFailure': {
            const lastFailed = actor.getFlag?.(FLAG_SCOPE, 'lastFailedRoll') ?? null;
            if (lastFailed && lastFailed.talent && lastFailed.skill) {
                rerollPayload = {
                    ...lastFailed,
                    bonusPoints: 0,
                    spendBonus: false,
                };
                updateData[`flags.${FLAG_SCOPE}.lastFailedRoll`] = null;
                notes.push(`Repetindo o último teste falho (${lastFailed.skill}) sem gastar/recuperar Pontos de Bônus!`);
            } else {
                notes.push('Nenhum teste falho recente registrado nesta ficha para repetir.');
            }
            break;
        }

        case 'ignorePainAndConvertOccultToPv': {
            await createCardActiveEffect(actor, {
                cardId,
                name: `${cardName} (Ignora Dor)`,
                icon,
                description: cardEffect,
                flags: { ignoreVitalityPenalty: true },
            });
            const occultLevel = Math.max(1, Number(actor.system?.talents?.occult?.value ?? 1));
            const roll = new foundry.dice.Roll(`${occultLevel}d12cs>=8`);
            await roll.evaluate();
            const successes = Number(roll.total ?? 0);
            if (successes > 0) {
                const curPv = Number(actor.system?.resources?.pv?.value ?? 0);
                const maxPv = Number(actor.system?.resources?.pv?.max ?? 10);
                const base = Math.max(0, curPv);
                const nextPv = Math.min(maxPv, base + successes);
                updateData['system.resources.pv.value'] = nextPv;
                notes.push(
                    `Penalidades por dor ignoradas. Teste de Oculto (${occultLevel}d12): ${successes} Sucesso(s) → PV ajustado para ${nextPv}/${maxPv}!`
                );
            } else {
                notes.push(`Penalidades por dor ignoradas. Teste de Oculto (${occultLevel}d12): 0 Sucessos.`);
            }
            break;
        }

        case 'targetCondition': {
            const target = getFirstTargetActor();
            if (target) {
                if (!canReuseCardOnTarget(usedTargets, cardId, target.id)) {
                    notes.push(`Aviso: ${cardName} já foi usada anteriormente contra ${target.name}.`);
                } else {
                    const nextTargets = recordCardTargetUse(usedTargets, cardId, target.id);
                    updateData[`flags.${FLAG_SCOPE}.cardUsedTargets`] = nextTargets;
                    if (target.isOwner) {
                        await createCardActiveEffect(target, {
                            cardId,
                            name: cardName,
                            icon,
                            description: cardEffect,
                            flags: {
                                isNegative: true,
                                conditionId: mechanic.conditionId,
                                difficultyPenalty: mechanic.difficultyPenalty ?? 0,
                            },
                        });
                    }
                    notes.push(`Efeito "${cardName}" aplicado em ${target.name}.`);
                }
            } else {
                await createCardActiveEffect(actor, {
                    cardId,
                    name: `${cardName} (Ativo)`,
                    icon,
                    description: cardEffect,
                    flags: { conditionId: mechanic.conditionId },
                });
                notes.push(`Efeito "${cardName}" ativado (marque um alvo no mapa para aplicar diretamente nele).`);
            }
            break;
        }

        case 'selfCondition': {
            await createCardActiveEffect(actor, {
                cardId,
                name: cardName,
                icon,
                description: cardEffect,
                flags: {
                    conditionId: mechanic.conditionId,
                    spotDifficulty: mechanic.spotDifficulty ?? null,
                    immuneToInfluence: Boolean(mechanic.immuneToInfluence),
                },
            });
            notes.push(`Efeito ativo "${cardName}" aplicado em ${actor.name}.`);
            break;
        }
    }

    return { notes, updateData, rerollPayload };
}

/**
 * Tabletop FX & Socket Broadcasts for Brumas RPG:
 *  - 3D Destiny Coin drop animation across the tabletop for ALL connected players
 *  - 3D Embossed Card-Back surprise reveal for other players when someone earns a card
 *  - Earned Card decision Pop-up for the rolling player (Keep / Replace 1 of 3 / Discard)
 */
import { CARD_HAND_MAX, EXTRA_ACTION_CARDS, cardAccess, isTalentKey } from '../rules/index.mjs';
import { escapeHtml } from '../catalog/build.mjs';
import {
    drawTopCardSilentGM,
    requestDrawFromWorldDeck,
    returnCardToDiscard,
    returnDrawnToDeck,
} from '../cards/extra-deck.mjs';
import { getSuitTheme, mountCardCinematicCanvas } from './card-cinematic.mjs';
import { postCardDrawChatMessage } from '../cards/card-effects.mjs';
const SOCKET_CHANNEL = 'system.brumas-rpg';
const OVERLAY_ID = 'brumas-tabletop-fx';

function getOverlayRoot() {
    let root = document.getElementById(OVERLAY_ID);
    if (!root) {
        root = document.createElement('div');
        root.id = OVERLAY_ID;
        root.className = 'brumas brumas-tabletop-fx';
        root.setAttribute('aria-live', 'polite');
        document.body.appendChild(root);
    }
    return root;
}
/**
 * Play the 3D Destiny Coin drop animation on the local tabletop.
 * Composite-only GPU animations (`transform` + `opacity`); pointer-events: none.
 * @param {{ coinType: "chaos"|"inspiration", actorName?: string }} payload
 */
export function playCoinDropFx({ coinType = 'inspiration', actorName = '' } = {}) {
    if (typeof document === 'undefined') return;
    const type = coinType === 'chaos' ? 'chaos' : 'inspiration';
    const root = getOverlayRoot();
    const i18n = game.i18n;
    const title = i18n.localize(
        type === 'chaos' ? 'BRUMAS.Coin.chaoticEvent' : 'BRUMAS.Coin.inspiringEvent'
    );
    const subtitle = actorName ? escapeHtml(actorName) : '';
    const stage = document.createElement('div');
    stage.className = `brumas-fx-coin-drop brumas-fx-coin-drop--${type}`;
    stage.innerHTML = `
    <div class="brumas-fx-shockwave" aria-hidden="true"></div>
    <div class="brumas-fx-coin-trio" aria-hidden="true">
      <span class="brumas-fx-coin brumas-fx-coin--1"><span class="brumas-coin-3d brumas-coin-3d--${type}"></span></span>
      <span class="brumas-fx-coin brumas-fx-coin--2"><span class="brumas-coin-3d brumas-coin-3d--${type}"></span></span>
      <span class="brumas-fx-coin brumas-fx-coin--3"><span class="brumas-coin-3d brumas-coin-3d--${type}"></span></span>
    </div>
    <div class="brumas-fx-banner">
      <span class="brumas-fx-kicker">${escapeHtml(title)}</span>
      ${subtitle ? `<strong class="brumas-fx-actor">${subtitle}</strong>` : ''}
    </div>
  `;
    root.appendChild(stage);
    window.setTimeout(() => {
        stage.classList.add('brumas-fx-exit');
        window.setTimeout(() => stage.remove(), 480);
    }, 3200);
}
/**
 * Broadcast the Destiny Coin drop animation to ALL connected clients + play locally.
 * @param {{ coinType: "chaos"|"inspiration", actorName?: string }} payload
 */
export function broadcastCoinDrop(payload) {
    playCoinDropFx(payload);
    game.socket?.emit(SOCKET_CHANNEL, {
        type: 'coinDrop',
        ...payload,
    });
}
/**
 * Play the 3D embossed Card-Back surprise animation on the local tabletop.
 * Shows ONLY the official Talent card-back in embossed relief so the card stays secret.
 * @param {{ talent: string, actorName?: string }} payload
 */
export function playCardSurpriseFx({ talent = 'combat', actorName = '' } = {}) {
    if (typeof document === 'undefined') return;
    const safeTalent = isTalentKey(talent) ? talent : 'combat';
    const config = CONFIG.BRUMAS;
    const theme = getSuitTheme(safeTalent);
    const backImg = config.cardBacks?.[safeTalent] ?? config.cardBacks?.combat ?? '';
    const talentLabel = config.talents?.[safeTalent]
        ? game.i18n.localize(config.talents[safeTalent].label)
        : safeTalent;
    try {
        foundry.audio?.AudioHelper?.play?.(
            {
                src: 'systems/brumas-rpg/assets/audio/card-draw.ogg',
                volume: 0.65,
                autoplay: true,
                loop: false,
            },
            false
        );
    } catch {
        // Ignore browser autoplay restrictions silently.
    }
    const root = getOverlayRoot();
    const stage = document.createElement('div');
    stage.className = `brumas-fx-card-surprise brumas-fx-card-draw brumas-card-theme--${escapeHtml(safeTalent)}`;
    stage.style.setProperty('--ygo-primary', theme.primary);
    stage.style.setProperty('--ygo-secondary', theme.secondary);
    stage.style.setProperty('--ygo-core', theme.core);
    stage.innerHTML = `
    <div class="brumas-fx-draw-arc" aria-hidden="true">
      <div class="brumas-fx-draw-card">
        ${backImg ? `<img src="${escapeHtml(backImg)}" alt="">` : `<span class="brumas-card-3d brumas-card-3d--${escapeHtml(safeTalent)}"></span>`}
        <span class="brumas-fx-foil-sweep" aria-hidden="true"></span>
      </div>
    </div>
    <div class="brumas-fx-banner brumas-fx-banner--draw">
      <span class="brumas-fx-kicker">${escapeHtml(game.i18n.format('BRUMAS.Cards.surpriseTitle', { talent: talentLabel }))}</span>
      ${actorName ? `<strong class="brumas-fx-actor">${escapeHtml(actorName)}</strong>` : ''}
    </div>
  `;
    root.appendChild(stage);
    const stopCanvas = mountCardCinematicCanvas(stage, {
        talent: safeTalent,
        mode: 'draw',
        durationMs: 2800,
    });
    window.setTimeout(() => {
        stage.classList.add('brumas-fx-exit');
        window.setTimeout(() => {
            stopCanvas();
            stage.remove();
        }, 420);
    }, 2600);
}
/**
 * Broadcast the embossed Card-Back surprise to OTHER connected players on the table.
 * @param {{ talent: string, actorName?: string }} payload
 */
export function broadcastCardSurprise({ talent, actorName = '', playLocal = true } = {}) {
    if (playLocal) {
        playCardSurpriseFx({
            talent,
            actorName,
        });
    }
    game.socket?.emit(SOCKET_CHANNEL, {
        type: 'cardSurprise',
        talent,
        actorName,
        senderId: game.user?.id ?? null,
    });
}
/**
 * Play the Yu-Gi-Oh style Extra Action Card invocation on the local tabletop (ONLY when a player PLAYS a card).
 * Combines the suit's Blender VFX plate (screen-blended), 3D Slam + 180° Flip revealing the real card face,
 * readable effect banner, and the suit's dedicated musical stinger.
 */
export function playCardPlayFx({
    talent = 'combat',
    faceImg = '',
    backImg = '',
    cardName = '',
    cardEffect = '',
    actorName = '',
} = {}) {
    if (typeof document === 'undefined') return;
    const safeTalent = isTalentKey(talent) ? talent : 'combat';
    const config = CONFIG.BRUMAS;
    const theme = getSuitTheme(safeTalent);
    const resolvedBack =
        backImg || config?.cardBacks?.[safeTalent] || config?.cardBacks?.combat || '';
    const vfxSrc = `systems/brumas-rpg/assets/fx/card-invoke-${safeTalent}.webm`;
    const audioSrc = `systems/brumas-rpg/assets/audio/card-play-${safeTalent}.ogg`;
    try {
        foundry.audio?.AudioHelper?.play?.(
            {
                src: audioSrc,
                volume: 0.75,
                autoplay: true,
                loop: false,
            },
            false
        );
    } catch {
        // Ignore browser autoplay restrictions silently.
    }
    const root = getOverlayRoot();
    const stage = document.createElement('div');
    stage.className = `brumas-fx-card-play brumas-card-theme--${escapeHtml(safeTalent)}`;
    stage.style.setProperty('--ygo-primary', theme.primary);
    stage.style.setProperty('--ygo-secondary', theme.secondary);
    stage.style.setProperty('--ygo-core', theme.core);
    stage.innerHTML = `
    <div class="brumas-fx-vignette" aria-hidden="true"></div>
    <div class="brumas-fx-cutin-slash" aria-hidden="true"></div>
    <div class="brumas-fx-impact-flash" aria-hidden="true"></div>
    <video class="brumas-fx-vfx-plate" src="${escapeHtml(vfxSrc)}" autoplay muted playsinline aria-hidden="true"></video>
    <div class="brumas-fx-ygo-stage" aria-hidden="true">
      <div class="brumas-fx-ygo-card">
        <div class="brumas-fx-ygo-face brumas-fx-ygo-face--back">
          ${resolvedBack ? `<img src="${escapeHtml(resolvedBack)}" alt="">` : ''}
        </div>
        <div class="brumas-fx-ygo-face brumas-fx-ygo-face--front">
          ${faceImg ? `<img src="${escapeHtml(faceImg)}" alt="${escapeHtml(cardName)}">` : ''}
          <span class="brumas-fx-foil-sweep" aria-hidden="true"></span>
        </div>
      </div>
    </div>
    <div class="brumas-fx-banner brumas-fx-banner--play">
      ${actorName ? `<span class="brumas-fx-kicker">${escapeHtml(actorName)}</span>` : ''}
      ${cardName ? `<strong class="brumas-fx-actor">${escapeHtml(cardName)}</strong>` : ''}
      ${cardEffect ? `<p class="brumas-fx-effect">${escapeHtml(cardEffect)}</p>` : ''}
    </div>
  `;
    root.appendChild(stage);
    const stopCanvas = mountCardCinematicCanvas(stage, {
        talent: safeTalent,
        mode: 'play',
        durationMs: 3600,
    });
    window.setTimeout(() => {
        stage.classList.add('brumas-fx-exit');
        window.setTimeout(() => {
            stopCanvas();
            stage.remove();
        }, 450);
    }, 3400);
}
/**
 * Broadcast the Yu-Gi-Oh card play invocation to ALL connected players and the GM + play locally.
 */
export function broadcastCardPlay(payload = {}) {
    playCardPlayFx(payload);
    game.socket?.emit(SOCKET_CHANNEL, {
        type: 'cardPlay',
        ...payload,
        senderId: game.user?.id ?? null,
    });
}
/**
 * Register the system socket listener on `ready`.
 */
export function registerTabletopFx() {
    game.socket?.on(SOCKET_CHANNEL, async (payload) => {
        if (!payload || typeof payload !== 'object') return;
        if (payload.type === 'coinDrop') {
            playCoinDropFx(payload);
        } else if (payload.type === 'cardSurprise') {
            if (payload.senderId && payload.senderId === game.user?.id) return;
            playCardSurpriseFx(payload);
        } else if (payload.type === 'cardPlay') {
            if (payload.senderId && payload.senderId === game.user?.id) return;
            playCardPlayFx(payload);
        } else if (payload.type === 'acervoOpen') {
            if (payload.entryId) {
                import('../sheets/acervo-panel.mjs').then(({ openAcervoPanel }) => {
                    openAcervoPanel(payload.entryId, {
                        edit: false,
                    });
                });
            }
        } else if (payload.type === 'deckDrawRequest' && game.user?.isGM) {
            const firstActiveGM = game.users?.find((u) => u.isGM && u.active);
            if (firstActiveGM && firstActiveGM.id !== game.user.id) return;
            const result = await drawTopCardSilentGM(payload.talent);
            game.socket?.emit(SOCKET_CHANNEL, {
                type: 'deckDrawResult',
                requestId: payload.requestId,
                targetUserId: payload.requesterUserId,
                result,
            });
        } else if (payload.type === 'deckReturnDiscard' && game.user?.isGM) {
            const firstActiveGM = game.users?.find((u) => u.isGM && u.active);
            if (firstActiveGM && firstActiveGM.id !== game.user.id) return;
            await returnCardToDiscard(payload.cardId);
        } else if (payload.type === 'deckUndraw' && game.user?.isGM) {
            const firstActiveGM = game.users?.find((u) => u.isGM && u.active);
            if (firstActiveGM && firstActiveGM.id !== game.user.id) return;
            await returnDrawnToDeck(payload.cardId);
        } else if (payload.type === 'cardStealCommit' && game.user?.isGM) {
            const firstActiveGM = game.users?.find((u) => u.isGM && u.active);
            if (firstActiveGM && firstActiveGM.id !== game.user.id) return;
            const victim = game.actors?.get(payload.victimActorId);
            if (victim) {
                const hand = [...(victim.system?.cards ?? [])];
                if (
                    Number.isInteger(payload.stolenIndex) &&
                    payload.stolenIndex >= 0 &&
                    payload.stolenIndex < hand.length
                ) {
                    hand.splice(payload.stolenIndex, 1);
                    await victim.update({
                        'system.cards': hand,
                    });
                }
            }
        }
    });
}
/**
 * Give back a card that was drawn from the world deck but not kept. The GM does it directly; a player asks the GM over
 * the socket. A card from the no-GM fallback never left the deck, so there is nothing to give back.
 * @param {{cardId: string, fromDeck?: boolean}|null} drawn
 */
async function giveBackDrawnCard(drawn) {
    if (!drawn?.fromDeck || !drawn.cardId) return;
    if (game.user?.isGM) {
        await returnDrawnToDeck(drawn.cardId);
        return;
    }
    game.socket?.emit(SOCKET_CHANNEL, {
        type: 'deckUndraw',
        cardId: drawn.cardId,
    });
}
/**
 * Show the embossed card-back surprise to the table, while giving the owner a Pop-up to reveal and decide
 * whether to keep/replace/discard (max 3).
 * The Narrator never opens this Pop-up for a character that has a player owner (see `cardAccess`): the draw
 * stays pending and the player claims it from the chat button or the sheet.
 * @param {Actor} actor
 * @param {string} talent
 * @returns {Promise<{kept: boolean}|null>}   null when nothing was drawn.
 */
export async function promptEarnedCard(actor, talent) {
    if (!actor || actor.type !== 'character') return null;
    // Operator rule: the GM never draws, reveals or keeps an Extra Action Card (no pop-up, no silent draw from here).
    if (game.user?.isGM) return null;
    const isGM = Boolean(game.user?.isGM);
    const access = cardAccess({
        isGM,
        isOwner: actor.isOwner,
        hasPlayerOwner: actor.hasPlayerOwner,
    });
    if (!access.canReveal) return null;
    // A player may only reveal a draw that is actually pending for this Talent.
    if (!isGM && !(actor.system.pendingCardDraws ?? []).includes(talent)) return null;
    // An invalid Talent never draws (no suit to draw from): warn and keep whatever is pending.
    if (!isTalentKey(talent)) {
        ui.notifications.warn(game.i18n.localize('BRUMAS.Error.invalidCardTalent'));
        return null;
    }
    const config = CONFIG.BRUMAS;
    const i18n = game.i18n;
    const drawn = await requestDrawFromWorldDeck(talent);
    if (!drawn?.cardId || !EXTRA_ACTION_CARDS[drawn.cardId]) {
        ui.notifications.warn(i18n.localize('BRUMAS.Error.noCardAvailable'));
        return null;
    }
    const card = EXTRA_ACTION_CARDS[drawn.cardId];
    const cardTalent = card.talent;
    const cardCfg = config.extraActionCards[card.id];
    const backImg = config.cardBacks?.[cardTalent] ?? config.cardBacks?.combat;
    const faceImg = config.cardFaces?.[card.id] ?? '';
    // Master Duel style draw: show OTHER players and the GM that a card was drawn (card-back + suit ONLY, never face/id).
    broadcastCardSurprise({
        talent: cardTalent,
        actorName: actor.name,
        playLocal: false,
    });
    // Build Pop-up for the rolling player: reveal the card + Keep / Replace (if 3/3) / Discard.
    const hand = [...(actor.system.cards ?? [])];
    const isFull = hand.length >= CARD_HAND_MAX;
    let replaceSection = '';
    if (isFull) {
        const options = hand
            .map((heldId, idx) => {
                const heldCfg = config.extraActionCards[heldId];
                const heldName = heldCfg ? i18n.localize(heldCfg.label) : heldId;
                return `<label class="brumas-replace-opt"><input type="radio" name="replaceIndex" value="${idx}"${idx === 0 ? ' checked' : ''}><span>${escapeHtml(heldName)}</span></label>`;
            })
            .join('');
        replaceSection = `
      <div class="brumas-earned-replace">
        <p class="brumas-earned-limit">${escapeHtml(i18n.localize('BRUMAS.Cards.handFullReplace'))}</p>
        <div class="brumas-replace-list">${options}</div>
      </div>
    `;
    }
    const content = `
    <div class="brumas-earned-popup brumas-card-theme--${escapeHtml(cardTalent)}">
      <div class="brumas-earned-stage">
        <div class="brumas-earned-card-flip">
          <div class="brumas-earned-face brumas-earned-face--back">
            <img src="${escapeHtml(backImg)}" alt="" class="brumas-embossed-img">
          </div>
          <div class="brumas-earned-face brumas-earned-face--front">
            <img class="brumas-earned-face-img" src="${escapeHtml(faceImg)}" alt="${escapeHtml(i18n.localize(cardCfg.label))}">
            <p class="brumas-sr-only">${escapeHtml(i18n.localize(cardCfg.effect))}</p>
          </div>
        </div>
      </div>
      <p class="brumas-earned-prompt">${escapeHtml(i18n.localize('BRUMAS.Cards.earnedPrompt'))}</p>
      ${replaceSection}
    </div>
  `;
    const choice = await foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog', 'brumas-earned-dialog'],
        window: {
            title: i18n.localize('BRUMAS.Cards.earnedTitle'),
        },
        position: {
            width: 440,
        },
        content,
        buttons: [
            {
                action: 'keep',
                icon: 'fa-solid fa-hand-holding-heart',
                label: i18n.localize(
                    isFull ? 'BRUMAS.Cards.replaceAndKeep' : 'BRUMAS.Cards.keepCard'
                ),
                default: true,
                callback: (event, button) => {
                    const formData = button.form
                        ? new foundry.applications.ux.FormDataExtended(button.form).object
                        : {};
                    return {
                        action: 'keep',
                        replaceIndex: Number(formData.replaceIndex ?? 0),
                    };
                },
            },
            {
                action: 'discard',
                icon: 'fa-solid fa-trash',
                label: i18n.localize('BRUMAS.Cards.discardNew'),
                callback: () => ({
                    action: 'discard',
                }),
            },
        ],
        rejectClose: false,
    });
    // Closed with X (or Escape) means "decide later": the pending draw stays, and the card goes back into its deck
    // so the next claim draws fairly.
    if (!choice) {
        await giveBackDrawnCard(drawn);
        return {
            kept: false,
        };
    }
    // Consume one pending draw for this talent if present. Re-read after the dialog: a second claim
    // (chat button while the Pop-up was open) may already have consumed it.
    const pending = [...(actor.system.pendingCardDraws ?? [])];
    const pendingIdx = pending.indexOf(talent);
    if (!isGM && pendingIdx === -1) {
        await giveBackDrawnCard(drawn);
        return {
            kept: false,
        };
    }
    const patch = {};
    if (pendingIdx !== -1) {
        pending.splice(pendingIdx, 1);
        patch['system.pendingCardDraws'] = pending;
    }
    if (choice?.action === 'keep') {
        const nextHand = [...(actor.system.cards ?? [])];
        let replacedId = null;
        if (nextHand.length >= CARD_HAND_MAX) {
            const idx =
                Number.isInteger(choice.replaceIndex) &&
                choice.replaceIndex >= 0 &&
                choice.replaceIndex < nextHand.length
                    ? choice.replaceIndex
                    : 0;
            replacedId = nextHand[idx];
            nextHand[idx] = card.id;
        } else {
            nextHand.push(card.id);
        }
        patch['system.cards'] = nextHand;
        await actor.update(patch);
        if (replacedId) await returnCardToDiscard(replacedId);
        // Secret-safe public chat notice: announces only the card-back & talent suit.
        await postCardDrawChatMessage(actor, cardTalent);
        // The card name only ever reaches the owning player's own screen.
        ui.notifications.info(
            isGM
                ? i18n.localize('BRUMAS.Cards.keptNoticeGeneric')
                : i18n.format('BRUMAS.Cards.keptNotice', {
                      card: i18n.localize(cardCfg.label),
                  })
        );
        return {
            kept: true,
        };
    }
    if (Object.keys(patch).length > 0) await actor.update(patch);
    await returnCardToDiscard(card.id);
    return {
        kept: false,
    };
}

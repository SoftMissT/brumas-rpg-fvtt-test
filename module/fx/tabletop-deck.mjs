/**
 * Physical, diegetic Extra Action Card Deck on the LEFT side of the Foundry VTT canvas.
 * No boxy panel: renders as a real 3D stack of 5 layered Brumas tarot cards with
 * hover fan-out, idle breathing, riffle-shuffle animation, draw-flight animation,
 * and sleek micro-controls that expand on hover/click.
 */
import { SYSTEM_ID } from '../config.mjs';
import { escapeHtml } from '../catalog/build.mjs';
import { getDeckStatus } from '../cards/extra-deck.mjs';
import { isExtraDeckRole } from '../rules/index.mjs';
import { promptEarnedCard } from './tabletop-fx.mjs';
const DOCK_ID = 'brumas-canvas-deck';
let menuOpen = false;
let hooksRegistered = false;
/** Last markup written to the dock. Identical markup is not written again (no restarted animations). */
let lastMarkup = null;
let renderTimer = null;
/** End time of the running pulse animation; the dock is not rebuilt until it ends. */
let pulseUntil = 0;
/** Resolve the current player's active character (assigned character or owned PJ with pending draw). */
function resolvePlayerActor() {
    if (game.user?.character?.type === 'character') return game.user.character;
    const owned = game.actors?.filter((a) => a.type === 'character' && a.isOwner) ?? [];
    return owned.find((a) => (a.system.pendingCardDraws?.length ?? 0) > 0) ?? owned[0] ?? null;
}
/** Play a brief CSS animation class on the physical deck stack. */
function pulseDeckAnim(host, className, durationMs = 680) {
    if (!host) return;
    host.classList.remove(className);
    void host.offsetWidth;
    host.classList.add(className);
    pulseUntil = Math.max(pulseUntil, Date.now() + durationMs);
    window.setTimeout(() => host.classList.remove(className), durationMs);
}
/**
 * Debounced refresh of the dock: one render per burst of document updates instead of one per update.
 * @param {number} [delay=120]  milliseconds
 */
export function scheduleTabletopDeckRender(delay = 120) {
    window.clearTimeout(renderTimer);
    renderTimer = window.setTimeout(() => {
        renderTimer = null;
        renderTabletopDeck();
    }, delay);
}
/**
 * Only the Extra Action Deck / Discard Pile documents, their cards, and character actors change what the dock shows.
 * @param {object} doc  the Foundry document of a document hook
 * @returns {boolean}
 */
export function isDeckRelevantDocument(doc) {
    if (!doc) return false;
    if (doc.documentName === 'Card') {
        return isExtraDeckRole(doc.parent?.getFlag?.(SYSTEM_ID, 'role'));
    }
    if (doc.documentName === 'Cards') return isExtraDeckRole(doc.getFlag?.(SYSTEM_ID, 'role'));
    if (doc.documentName === 'Actor') return doc.type === 'character';
    return false;
}
/** Render or refresh the physical left-side canvas deck in-place. */
export function renderTabletopDeck() {
    if (typeof document === 'undefined' || !game.ready) return;
    // Operator rule: the GM never sees the deck (no counters, no controls). Remove any dock left from before.
    if (game.user?.isGM) {
        document.getElementById(DOCK_ID)?.remove();
        lastMarkup = null;
        return;
    }
    // A pulse animation is running: rebuild after it ends, so its child animations are not restarted.
    const pulseLeft = pulseUntil - Date.now();
    if (pulseLeft > 0) {
        scheduleTabletopDeckRender(pulseLeft + 20);
        return;
    }
    let host = document.getElementById(DOCK_ID);
    if (!host) {
        host = document.createElement('aside');
        host.id = DOCK_ID;
        host.className = 'brumas brumas-canvas-deck';
        host.setAttribute('aria-label', game.i18n.localize('BRUMAS.Deck.canvasTitle'));
        document.body.appendChild(host);
    }
    const status = getDeckStatus();
    const actor = resolvePlayerActor();
    const pending = actor?.system?.pendingCardDraws ?? [];
    const hasPending = pending.length > 0;
    const pendingTalent = hasPending ? pending[0] : null;
    const topBackImg = pendingTalent ? (CONFIG.BRUMAS?.cardBacks?.[pendingTalent] ?? '') : '';
    const i18n = game.i18n;
    host.classList.toggle('brumas-canvas-deck--open', menuOpen);
    host.classList.toggle('brumas-canvas-deck--pending', hasPending);
    host.classList.toggle('brumas-canvas-deck--empty', status.available === 0);
    const primaryAction = hasPending ? 'draw' : 'toggle';
    const stackTitle = hasPending
        ? i18n.format('BRUMAS.Deck.drawPending', {
              count: pending.length,
          })
        : i18n.localize('BRUMAS.Deck.canvasTitle');
    const markup = `
      <div class="brumas-deck-stage">
        <button type="button" class="brumas-deck-pile" data-deck-action="${primaryAction}"
                aria-label="${escapeHtml(stackTitle)}" title="${escapeHtml(stackTitle)}">
          <span class="brumas-deck-shadow" aria-hidden="true"></span>
          <span class="brumas-deck-card brumas-deck-card--5" aria-hidden="true"></span>
          <span class="brumas-deck-card brumas-deck-card--4" aria-hidden="true"></span>
          <span class="brumas-deck-card brumas-deck-card--3" aria-hidden="true"></span>
          <span class="brumas-deck-card brumas-deck-card--2" aria-hidden="true"></span>
          <span class="brumas-deck-card brumas-deck-card--1"${topBackImg ? ` style="background-image: url('${escapeHtml(topBackImg)}')"` : ''} aria-hidden="true">
            <span class="brumas-deck-sheen"></span>
          </span>
          <span class="brumas-deck-counter">
            <span class="brumas-deck-count-num">${status.available}</span>
            <span class="brumas-deck-count-sep">/</span>
            <span class="brumas-deck-count-total">${status.total}</span>
          </span>
          ${hasPending ? `<span class="brumas-deck-pending-pill">+${pending.length}</span>` : ''}
        </button>

        <div class="brumas-deck-rail">
          <span class="brumas-deck-discard-chip" title="${escapeHtml(i18n.localize('BRUMAS.Deck.discardShort'))}">
            <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
            <span>${status.discarded}</span>
          </span>
          ${
              hasPending
                  ? `<button type="button" class="brumas-deck-fab brumas-deck-fab--gold" data-deck-action="draw"
                             aria-label="${escapeHtml(i18n.format('BRUMAS.Deck.drawPending', { count: pending.length }))}"
                             title="${escapeHtml(i18n.format('BRUMAS.Deck.drawPending', { count: pending.length }))}">
                       <i class="fa-solid fa-hand-sparkles" aria-hidden="true"></i>
                     </button>`
                  : ''
          }
          <button type="button" class="brumas-deck-fab brumas-deck-fab--accent" data-deck-action="openHub"
                  aria-label="${escapeHtml(i18n.localize('BRUMAS.Hub.openTooltip'))}"
                  title="${escapeHtml(i18n.localize('BRUMAS.Hub.openTooltip'))}">
            <i class="fa-solid fa-book-journal-whills" aria-hidden="true"></i>
          </button>
        </div>
      </div>
    `;
    if (markup !== lastMarkup) {
        host.innerHTML = markup;
        lastMarkup = markup;
    }
    host.onclick = async (event) => {
        const btn = event.target.closest?.('[data-deck-action]');
        if (!btn) return;
        const action = btn.dataset.deckAction;
        try {
            if (action === 'toggle') {
                menuOpen = !menuOpen;
                host.classList.toggle('brumas-canvas-deck--open', menuOpen);
            } else if (action === 'draw') {
                const targetActor = resolvePlayerActor();
                const nextTalent = targetActor?.system?.pendingCardDraws?.[0];
                if (!targetActor || !nextTalent) {
                    ui.notifications.warn(i18n.localize('BRUMAS.Error.noPendingCardDraw'));
                    return;
                }
                pulseDeckAnim(host, 'brumas-deck-drawing', 520);
                await promptEarnedCard(targetActor, nextTalent);
            } else if (action === 'openHub') {
                await game.brumas?.hub?.toggle({
                    tab: 'vault',
                });
            }
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    };
}
/** Mount the physical left-side canvas deck and wire live Foundry VTT hooks. */
export function mountTabletopDeck() {
    renderTabletopDeck();
    if (hooksRegistered) return;
    hooksRegistered = true;
    for (const hook of [
        'createCards',
        'updateCards',
        'deleteCards',
        'createCard',
        'updateCard',
        'deleteCard',
        'updateActor',
    ]) {
        Hooks.on(hook, (document) => {
            if (isDeckRelevantDocument(document)) scheduleTabletopDeckRender();
        });
    }
}

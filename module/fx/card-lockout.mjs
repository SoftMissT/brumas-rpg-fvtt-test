/**
 * GM lockout for the Extra Action Card decks (operator rule, 2026-12-26): the GM never sees, draws, shuffles, deals or
 * counts the cards in play. Players are not affected.
 *  - Sidebar: the GM's Cards directory does not list the 5 decks or the discard pile.
 *  - Sheets: the deck and pile sheets are refused to the GM, so no card is rendered for them.
 *  - Dialogs: the core Draw, Deal and Pass dialogs do not offer those stacks to the GM as a source or a target.
 *  - Operations: no deal, pass (draw is a pass) or return may move a card into or out of those stacks.
 * The system's own work is not affected: the silent draw in cards/extra-deck.mjs marks cards with updateEmbeddedDocuments
 * and recalls its deck through Cards#recall, which for a deck does not run the `returnCards` hook.
 * Known gap (UI-level lock, as specified): Cards#reset posts no hook, so it is only refused through the sheet.
 * Installed from the `init` hook, so the directory is filtered from its very first render.
 */
import { SYSTEM_ID } from '../config.mjs';
import { isExtraDeckRole } from '../rules/index.mjs';

/** True for one of the Extra Action Card decks or the discard pile (a Cards document with an extra-deck role). */
export function isLockedCardStack(stack) {
    return Boolean(stack) && stack.documentName === 'Cards' && isExtraDeckRole(stack.getFlag?.(SYSTEM_ID, 'role'));
}

/** Neutral notice, shown only to the GM. It never names a card. */
function notifyGmRestricted() {
    if (game.user?.isGM) ui.notifications.warn(game.i18n.localize('BRUMAS.Lockout.restricted'));
}

/** Prevents a Cards operation (`false` from a hook) when any stack it touches is locked. */
function blockIfLocked(stacks) {
    if (!stacks.some(isLockedCardStack)) return undefined;
    notifyGmRestricted();
    return false;
}

/** Install the GM lockout hooks and the sheet refusal. Call once, from the `init` hook. */
export function installCardLockout() {
    // 1. Sidebar: drop the locked entries from the Cards directory (rendered for the GM only).
    Hooks.on('renderCardsDirectory', (_app, element) => {
        if (!game.user?.isGM) return;
        for (const entry of element.querySelectorAll('[data-entry-id]')) {
            if (isLockedCardStack(game.cards?.get(entry.dataset.entryId))) entry.remove();
        }
    });

    // 2. Sheets: the deck and pile document sheets refuse to render for the GM. Foundry checks `_canRender` before any
    //    markup is built, so no card is drawn, not even for a frame. The base `_canRender` still runs (and may throw).
    for (const SheetClass of [
        foundry.applications.sheets.CardDeckConfig,
        foundry.applications.sheets.CardPileConfig,
    ]) {
        const canRender = SheetClass.prototype._canRender;
        SheetClass.prototype._canRender = function (options) {
            if (game.user?.isGM && isLockedCardStack(this.document)) {
                notifyGmRestricted();
                return false;
            }
            return canRender.call(this, options);
        };
    }

    // 3. Dialogs: the core Draw ("from") and Pass ("to") dialogs list stacks as <option value="id">. The GM is not offered
    //    the locked ones, so cannot pick them as a source, nor probe their size through the draw count.
    Hooks.on('renderDialogV2', (_dialog, element) => {
        if (!game.user?.isGM) return;
        for (const option of element.querySelectorAll('select option[value]')) {
            if (isLockedCardStack(game.cards?.get(option.value))) option.remove();
        }
    });

    // 4. Operations: deal (several destinations), pass, and draw (a pass from another deck) may not touch a locked stack.
    Hooks.on('dealCards', (from, to) => blockIfLocked([from, ...to]));
    Hooks.on('passCards', (from, to) => blockIfLocked([from, to]));
    // A return sends cards from one stack back to their origins: refused when either side is locked. Only the decks' own
    // recall (which runs no hook) moves cards in and out of the locked stacks.
    Hooks.on('returnCards', (stack, cards) => blockIfLocked([stack, ...cards.map((card) => card?.origin)]));
}

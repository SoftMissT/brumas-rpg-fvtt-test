/**
 * Portal Brumas bootstrap (`scripts/portal/`).
 * Exposes `game.brumas.portal` in `setup` (after `module/brumas.mjs` initializes `game.brumas`).
 */
import { initGmAuthority, queryActiveGM } from './gm-authority.mjs';
import { initTempo, openClockEditDialog, renderStageClock } from './tempo.mjs';
import { executeFreeRoll, initRolagens, openFreeRollDialog } from './rolagens.mjs';
import { openConflictWizard } from './conflito.mjs';
import {
    finalizeXpVoteSession,
    initXp,
    openXpChecklistDialog,
    openXpVoteDialog,
    startXpVoteSession,
} from './xp.mjs';
import { initItens, openItemDeliveryDialog, openTradeDialog } from './itens.mjs';

Hooks.once('init', () => {
    initGmAuthority();
    initTempo();
    initRolagens();
    initXp();
    initItens();
});

Hooks.once('setup', () => {
    game.brumas = game.brumas ?? {};
    game.brumas.portal = {
        queryActiveGM,
        renderStageClock,
        openClockEditDialog,
        openFreeRoll: openFreeRollDialog,
        executeFreeRoll,
        openConflictWizard,
        openXpChecklist: openXpChecklistDialog,
        startXpVote: startXpVoteSession,
        openXpVote: openXpVoteDialog,
        finalizeXpVote: finalizeXpVoteSession,
        openItemDelivery: openItemDeliveryDialog,
        openTrade: openTradeDialog,
    };
});

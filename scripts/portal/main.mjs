/**
 * Portal Brumas bootstrap (`scripts/portal/`).
 * Exposes `game.brumas.portal` in `setup` (after `module/brumas.mjs` initializes `game.brumas`).
 */
import { initTempo, openClockEditDialog, renderStageClock } from './tempo.mjs';
import { executeFreeRoll, initRolagens, openFreeRollDialog } from './rolagens.mjs';
import { openConflictWizard } from './conflito.mjs';
Hooks.once('init', () => {
    initTempo();
    initRolagens();
});
Hooks.once('setup', () => {
    game.brumas = game.brumas ?? {};
    game.brumas.portal = {
        renderStageClock,
        openClockEditDialog,
        openFreeRoll: openFreeRollDialog,
        executeFreeRoll,
        openConflictWizard,
    };
});

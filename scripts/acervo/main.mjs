/**
 * Entry point for the in-system Acervo Narrativo subsystem (`scripts/acervo/`).
 * Imported as a thin bridge from `module/brumas.mjs`.
 */
import { ACERVO_SUBTYPE, createConteudoModelClass } from './data/conteudo-model.mjs';
import * as ContentService from './services/content-service.mjs';
import * as VisibilityService from './services/visibility-service.mjs';
import * as ModelsRegistry from './models/index.mjs';
import * as PuzzlesRegistry from './puzzles/index.mjs';
import { SystemAdapter } from './system-adapter.mjs';

Hooks.once('init', () => {
    const ConteudoModel = createConteudoModelClass();
    if (ConteudoModel && globalThis.CONFIG?.JournalEntryPage?.dataModels) {
        CONFIG.JournalEntryPage.dataModels[ACERVO_SUBTYPE] = ConteudoModel;
    }
});

Hooks.once('setup', () => {
    globalThis.game.brumas = globalThis.game.brumas ?? {};
    globalThis.game.brumas.acervo = {
        subtype: ACERVO_SUBTYPE,
        ContentService,
        VisibilityService,
        ModelsRegistry,
        PuzzlesRegistry,
        SystemAdapter,
    };
});

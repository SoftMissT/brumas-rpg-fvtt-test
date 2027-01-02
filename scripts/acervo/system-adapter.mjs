/**
 * SystemAdapter: thin bridge between `scripts/acervo/` and the Brumas RPG system
 * (Grimório Hub `J`, character menu, cards). Keeps Acervo extractable as a standalone module later.
 */
import { userIdsFromCharacters } from './services/visibility-service.mjs';

export const SystemAdapter = {
    getSystemId() {
        return 'brumas-rpg';
    },

    resolveCharacterOwners(actorIds = []) {
        const actors = actorIds.map((id) => game.actors?.get(id)).filter(Boolean);
        const users = Array.from(game.users ?? []);
        return userIdsFromCharacters(actors, users);
    },

    openHub() {
        return game.brumas?.hub?.toggle?.() ?? null;
    },
};

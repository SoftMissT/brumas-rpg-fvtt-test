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
    async sendEntryToScene(entry) {
        const scene = canvas?.scene;
        if (!scene || !entry) return false;
        const systemId = this.getSystemId();
        const centerX = Math.round((scene.dimensions?.sceneWidth ?? 1200) / 2);
        const centerY = Math.round((scene.dimensions?.sceneHeight ?? 900) / 2);
        let doc = game.journal?.find((j) => j.getFlag?.(systemId, 'acervoEntryId') === entry.id);
        if (!doc) {
            doc = await foundry.documents.JournalEntry.implementation.create({
                name: entry.name,
                flags: { [systemId]: { acervoEntryId: entry.id } },
                ownership: { default: entry.visibility === 'public' ? 2 : 0 },
            });
        }
        await scene.createEmbeddedDocuments('Note', [
            {
                entryId: doc.id,
                text: entry.name,
                x: centerX,
                y: centerY,
                iconSize: 48,
                texture: { tint: entry.markerColor || '#e2bd6c' },
                flags: { [systemId]: { acervoEntryId: entry.id } },
            },
        ]);
        return true;
    },
};

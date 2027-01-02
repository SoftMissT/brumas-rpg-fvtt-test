/**
 * Registry for all 12 official Acervo Narrativo presentation models.
 */
const models = new Map();

export function registerModel(key, definition) {
    if (!key || typeof key !== 'string')
        throw new TypeError('Model key must be a non-empty string');
    models.set(key, definition);
}

export function getModel(key) {
    return models.get(key) ?? null;
}

export function listModels() {
    return [...models.entries()].map(([key, def]) => ({
        key,
        ...def,
    }));
}

const BUILT_IN_MODELS = [
    ['standard', { paginated: false, icon: 'fa-file-lines' }],
    ['book', { paginated: true, icon: 'fa-book' }],
    ['card', { paginated: true, flipCard: true, icon: 'fa-clone' }],
    ['parchment', { paginated: true, icon: 'fa-scroll' }],
    ['letter', { paginated: true, icon: 'fa-envelope' }],
    ['terminal', { paginated: true, icon: 'fa-terminal' }],
    ['dossier', { paginated: true, tabs: true, icon: 'fa-folder-open' }],
    ['newspaper', { paginated: false, columns: true, icon: 'fa-newspaper' }],
    ['gallery', { paginated: false, zoomable: true, icon: 'fa-images' }],
    ['timeline', { paginated: false, filterable: true, icon: 'fa-timeline' }],
    ['panel', { paginated: false, spatial: true, icon: 'fa-diagram-project' }],
    ['device', { paginated: false, hotspots: true, icon: 'fa-microchip' }],
];
for (const [key, def] of BUILT_IN_MODELS) {
    registerModel(key, def);
}

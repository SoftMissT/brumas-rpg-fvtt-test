/**
 * Registry for Acervo presentation models (populated in P4 and P8).
 */
const models = new Map();

export function registerModel(key, definition) {
    if (!key || typeof key !== 'string') throw new TypeError('Model key must be a non-empty string');
    models.set(key, definition);
}

export function getModel(key) {
    return models.get(key) ?? null;
}

export function listModels() {
    return [...models.entries()].map(([key, def]) => ({ key, ...def }));
}

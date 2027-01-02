/**
 * Registry for Acervo puzzle types (populated in P6 and P7).
 */
const puzzles = new Map();

export function registerPuzzle(key, definition) {
    if (!key || typeof key !== 'string') throw new TypeError('Puzzle key must be a non-empty string');
    puzzles.set(key, definition);
}

export function getPuzzle(key) {
    return puzzles.get(key) ?? null;
}

export function listPuzzles() {
    return [...puzzles.entries()].map(([key, def]) => ({ key, ...def }));
}

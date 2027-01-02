/**
 * Registry for all 6 Acervo Narrativo interactive puzzles & minigames.
 */
const puzzles = new Map();

export function registerPuzzle(key, definition) {
    if (!key || typeof key !== 'string')
        throw new TypeError('Puzzle key must be a non-empty string');
    puzzles.set(key, definition);
}

export function getPuzzle(key) {
    return puzzles.get(key) ?? null;
}

export function listPuzzles() {
    return [...puzzles.entries()].map(([key, def]) => ({
        key,
        ...def,
    }));
}

// Register the 6 built-in puzzles & minigames out of the box
const BUILT_INS = [
    [
        'symbols',
        { label: 'BRUMAS.Acervo.PuzzleType.symbols', icon: 'fa-diagram-project', kind: 'puzzle' },
    ],
    [
        'terminal',
        { label: 'BRUMAS.Acervo.PuzzleType.terminal', icon: 'fa-terminal', kind: 'puzzle' },
    ],
    ['vault', { label: 'BRUMAS.Acervo.PuzzleType.vault', icon: 'fa-vault', kind: 'puzzle' }],
    ['cipher', { label: 'BRUMAS.Acervo.PuzzleType.cipher', icon: 'fa-key', kind: 'puzzle' }],
    [
        'sequence',
        { label: 'BRUMAS.Acervo.PuzzleType.sequence', icon: 'fa-music', kind: 'minigame' },
    ],
    [
        'lights',
        { label: 'BRUMAS.Acervo.PuzzleType.lights', icon: 'fa-border-all', kind: 'minigame' },
    ],
];
for (const [key, def] of BUILT_INS) {
    registerPuzzle(key, def);
}

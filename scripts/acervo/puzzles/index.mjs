/**
 * Registry for all 10 official Portal Brumas puzzles (+ bonus terminal, cipher, lights).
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

const BUILT_INS = [
    ['word', { label: 'BRUMAS.Acervo.PuzzleType.word', icon: 'fa-font', kind: 'puzzle' }],
    ['sequence', { label: 'BRUMAS.Acervo.PuzzleType.sequence', icon: 'fa-list-ol', kind: 'puzzle' }],
    ['switches', { label: 'BRUMAS.Acervo.PuzzleType.switches', icon: 'fa-toggle-on', kind: 'puzzle' }],
    ['selection', { label: 'BRUMAS.Acervo.PuzzleType.selection', icon: 'fa-check-double', kind: 'puzzle' }],
    ['order', { label: 'BRUMAS.Acervo.PuzzleType.order', icon: 'fa-arrow-down-a-z', kind: 'puzzle' }],
    ['match', { label: 'BRUMAS.Acervo.PuzzleType.match', icon: 'fa-link', kind: 'puzzle' }],
    ['rotate', { label: 'BRUMAS.Acervo.PuzzleType.rotate', icon: 'fa-vault', kind: 'puzzle' }],
    ['assemble', { label: 'BRUMAS.Acervo.PuzzleType.assemble', icon: 'fa-puzzle-piece', kind: 'minigame' }],
    ['connect', { label: 'BRUMAS.Acervo.PuzzleType.connect', icon: 'fa-diagram-project', kind: 'puzzle' }],
    ['route', { label: 'BRUMAS.Acervo.PuzzleType.route', icon: 'fa-route', kind: 'minigame' }],
    ['terminal', { label: 'BRUMAS.Acervo.PuzzleType.terminal', icon: 'fa-terminal', kind: 'puzzle' }],
    ['cipher', { label: 'BRUMAS.Acervo.PuzzleType.cipher', icon: 'fa-key', kind: 'puzzle' }],
    ['lights', { label: 'BRUMAS.Acervo.PuzzleType.lights', icon: 'fa-border-all', kind: 'minigame' }],
];
for (const [key, def] of BUILT_INS) {
    registerPuzzle(key, def);
}

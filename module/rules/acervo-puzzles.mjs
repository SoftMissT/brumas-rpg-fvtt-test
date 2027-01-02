/**
 * Pure logic for all 6 interactive Acervo Narrativo puzzles & minigames:
 *  1. `symbols`  — Connect symbol pairs (handled with module/rules/acervo.mjs)
 *  2. `terminal` — Interactive CRT command console + password unlock with match feedback
 *  3. `vault`    — Rotating combination dial with partial-match feedback (Mastermind / Cofre Parcial)
 *  4. `cipher`   — Live Caesar / rotational wheel cipher decoder
 *  5. `sequence` — Arcane memory / Simon Says rune sequence
 *  6. `lights`   — 3x3 Lights Out sigil logic minigame (guaranteed solvable)
 *
 * Zero Foundry globals — fully unit-testable.
 */
export const ACERVO_PUZZLE_TYPES = Object.freeze([
    'none',
    'symbols',
    'terminal',
    'vault',
    'cipher',
    'sequence',
    'lights',
]);
export const ACERVO_PUZZLE_TYPE_LABELS = Object.freeze({
    none: 'BRUMAS.Acervo.PuzzleType.none',
    symbols: 'BRUMAS.Acervo.PuzzleType.symbols',
    terminal: 'BRUMAS.Acervo.PuzzleType.terminal',
    vault: 'BRUMAS.Acervo.PuzzleType.vault',
    cipher: 'BRUMAS.Acervo.PuzzleType.cipher',
    sequence: 'BRUMAS.Acervo.PuzzleType.sequence',
    lights: 'BRUMAS.Acervo.PuzzleType.lights',
});

function norm(value) {
    return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}
/**
 * 2. TERMINAL — Evaluate a typed terminal command or password guess.
 * Supports built-ins (`help`, `ls`, `status`, `clear`), GM custom commands (`cmd = response` or `cmd`),
 * and unlocking via `unlock <secret>` or typing `<secret>` directly.
 */
export function evaluateTerminalCommand(rawInput = '', { answer = '', commands = [] } = {}) {
    const input = String(rawInput ?? '').trim();
    const clean = norm(input);
    const secret = norm(answer || 'brumas');
    if (!clean)
        return {
            action: 'noop',
            solved: false,
            lines: [],
        };
    if (clean === 'clear' || clean === 'cls')
        return {
            action: 'clear',
            solved: false,
            lines: [],
        };
    const customCmds = (Array.isArray(commands) ? commands : []).map((raw) => {
        const str = String(raw ?? '').trim();
        const eqIdx = str.indexOf('=');
        if (eqIdx > 0) {
            return {
                cmd: norm(str.slice(0, eqIdx)),
                label: str.slice(0, eqIdx).trim(),
                output: str.slice(eqIdx + 1).trim(),
            };
        }
        return {
            cmd: norm(str),
            label: str,
            output: `[OK] Comando "${str}" executado.`,
        };
    });
    if (clean === 'help' || clean === '?') {
        const extra = customCmds.length ? `, ${customCmds.map((c) => c.label).join(', ')}` : '';
        return {
            action: 'output',
            solved: false,
            lines: [
                `Comandos disponíveis: help, ls, status, clear, unlock <senha>${extra}`,
                'Dica: digite "unlock <senha>" ou insira a senha diretamente.',
            ],
        };
    }
    if (clean === 'ls' || clean === 'dir') {
        return {
            action: 'output',
            solved: false,
            lines: ['[ARQUIVO BLOQUEADO] registro_confidencial.enc (requer autenticação)'],
        };
    }
    if (clean === 'status') {
        return {
            action: 'output',
            solved: false,
            lines: [`STATUS: BLOQUEADO | Chave esperada: ${secret.length} caracteres.`],
        };
    }
    const customHit = customCmds.find((c) => c.cmd && c.cmd === clean);
    if (customHit) {
        return {
            action: 'output',
            solved: false,
            lines: [customHit.output],
        };
    }
    const candidate = clean.startsWith('unlock ') ? clean.slice(7).trim() : clean;
    if (candidate === secret) {
        return {
            action: 'unlock',
            solved: true,
            lines: ['[ACESSO CONCEDIDO] Descriptografando conteúdo do Acervo...'],
        };
    }
    // Fallout-style partial character match feedback
    let matching = 0;
    const minLen = Math.min(candidate.length, secret.length);
    for (let i = 0; i < minLen; i++) {
        if (candidate[i] === secret[i]) matching += 1;
    }
    return {
        action: 'deny',
        solved: false,
        lines: [
            `[ACESSO NEGADO] "${input}" incorreto (${matching}/${secret.length} posições corretas).`,
        ],
    };
}
/**
 * 3. VAULT — Rotating combination lock with partial feedback (Cofre Parcial).
 * Accepts 3–6 digit or uppercase letter codes (default `4729`).
 */
export function normalizeVaultCode(answer = '') {
    const cleaned = String(answer ?? '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 6);
    return cleaned.length >= 3 ? cleaned : '4729';
}
export function evaluateVaultGuess(guess = '', secret = '4729') {
    const target = normalizeVaultCode(secret);
    const attempt = String(guess ?? '')
        .toUpperCase()
        .slice(0, target.length);
    if (attempt.length !== target.length) {
        return {
            solved: false,
            exact: 0,
            misplaced: 0,
            length: target.length,
        };
    }
    let exact = 0;
    const remTarget = [];
    const remAttempt = [];
    for (let i = 0; i < target.length; i++) {
        if (attempt[i] === target[i]) {
            exact += 1;
        } else {
            remTarget.push(target[i]);
            remAttempt.push(attempt[i]);
        }
    }
    let misplaced = 0;
    for (const ch of remAttempt) {
        const idx = remTarget.indexOf(ch);
        if (idx !== -1) {
            misplaced += 1;
            remTarget.splice(idx, 1);
        }
    }
    return {
        solved: exact === target.length,
        exact,
        misplaced,
        length: target.length,
    };
}
/**
 * 4. CIPHER — Live Caesar rotational cipher.
 * Config format in `answer`: optional `"7 | FRASE SECRETA"` or just `"FRASE SECRETA"` (auto-shift 7).
 */
export function parseCipherConfig(answer = '') {
    const raw = String(answer ?? '').trim();
    const parts = raw.split('|');
    if (parts.length >= 2 && Number.isInteger(Number(parts[0].trim()))) {
        const shift = ((Number(parts[0].trim()) % 26) + 26) % 26 || 7;
        const plain = parts.slice(1).join('|').trim() || 'AS BRUMAS REVELAM A VERDADE';
        return {
            shift,
            plain,
            encoded: caesarShift(plain, shift),
        };
    }
    const plain = raw || 'AS BRUMAS REVELAM A VERDADE';
    const shift = 7;
    return {
        shift,
        plain,
        encoded: caesarShift(plain, shift),
    };
}
export function caesarShift(text = '', shift = 0) {
    const s = ((Number(shift) % 26) + 26) % 26;
    return String(text ?? '').replace(/[A-Za-z]/g, (ch) => {
        const base = ch >= 'a' ? 97 : 65;
        return String.fromCharCode(((ch.charCodeAt(0) - base + s) % 26) + base);
    });
}
/**
 * 5. SEQUENCE — Arcane memory / Simon Says rune sequence.
 * Config format in `answer`: comma-separated sequence (e.g. `"Lua, Sol, Corvo, Fogo"`).
 */
export function parseSequenceSteps(answer = '') {
    const items = String(answer ?? '')
        .split(/[,|\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    return items.length >= 2 ? items.slice(0, 8) : ['Lua', 'Sol', 'Corvo', 'Fogo'];
}
export function evaluateSequenceInput(inputSteps = [], targetSteps = []) {
    const attempt = Array.isArray(inputSteps) ? inputSteps : [];
    const target = Array.isArray(targetSteps) ? targetSteps : [];
    for (let i = 0; i < attempt.length; i++) {
        if (norm(attempt[i]) !== norm(target[i])) {
            return {
                validPrefix: false,
                solved: false,
                progress: i,
                total: target.length,
            };
        }
    }
    return {
        validPrefix: true,
        solved: target.length > 0 && attempt.length === target.length,
        progress: attempt.length,
        total: target.length,
    };
}
/**
 * 6. LIGHTS OUT 3x3 — Logic minigame (always guaranteed solvable by reverse-toggling from all-lit).
 */
export function toggleLightsCell(board = [], index = 0) {
    const next = [...board];
    if (index < 0 || index >= 9) return next;
    const row = Math.floor(index / 3);
    const col = index % 3;
    const flip = (r, c) => {
        if (r >= 0 && r < 3 && c >= 0 && c < 3) {
            const idx = r * 3 + c;
            next[idx] = !next[idx];
        }
    };
    flip(row, col);
    flip(row - 1, col);
    flip(row + 1, col);
    flip(row, col - 1);
    flip(row, col + 1);
    return next;
}
export function createLightsBoard(seedText = '') {
    // Start from solved state (all 9 lit) and apply deterministic moves so it is 100% solvable.
    let board = Array(9).fill(true);
    const customMoves = String(seedText ?? '')
        .split(/[,\s]+/)
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n >= 0 && n < 9);
    const moves = customMoves.length ? customMoves : [0, 4, 8, 2];
    for (const m of moves) {
        board = toggleLightsCell(board, m);
    }
    if (isLightsSolved(board)) board = toggleLightsCell(board, 4);
    return board;
}
export function isLightsSolved(board = []) {
    return Array.isArray(board) && board.length === 9 && board.every(Boolean);
}

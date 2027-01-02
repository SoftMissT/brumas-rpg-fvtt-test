/**
 * Puzzle "ligar os símbolos" do Acervo Narrativo. O ApplicationV2 da página é renderizado inline no Diário
 * (os filhos são movidos para fora do elemento raiz da sheet), então os listeners são diretos em cada nó.
 */
import {
    connectAcervoNodes,
    emptyAcervoPuzzleState,
    isAcervoPuzzleSolved,
    parseAcervoPairs,
} from '../rules/acervo.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function mountAcervoPuzzle(root) {
    if (!root || root.dataset.acervoMounted) return;
    root.dataset.acervoMounted = 'true';
    const solution = parseAcervoPairs(root.dataset.acervoPairs ?? '').edges;
    const buttons = [...root.querySelectorAll('[data-acervo-node]')];
    const lines = root.querySelector('.brumas-acervo-lines');
    const status = root.querySelector('[data-acervo-status]');
    const reset = root.querySelector('[data-acervo-reset]');
    const content = root.closest('.brumas-acervo')?.querySelector('[data-acervo-content]') ?? null;
    const contentLocked = Boolean(content?.hasAttribute('hidden'));
    const solvedLabel = root.dataset.acervoSolvedLabel ?? '';
    const coords = new Map(
        buttons.map((button) => [
            button.dataset.acervoNode,
            { x: Number(button.dataset.acervoX), y: Number(button.dataset.acervoY) },
        ])
    );
    let state = emptyAcervoPuzzleState();

    const paint = () => {
        const solved = isAcervoPuzzleSolved(state, solution);
        for (const button of buttons) {
            const id = button.dataset.acervoNode;
            const selected = state.selected === id;
            button.classList.toggle('is-selected', selected);
            button.setAttribute('aria-pressed', selected ? 'true' : 'false');
            button.classList.toggle(
                'is-linked',
                state.edges.some((edge) => edge.a === id || edge.b === id)
            );
        }
        if (lines) {
            lines.replaceChildren(
                ...state.edges.flatMap((edge) => {
                    const a = coords.get(edge.a);
                    const b = coords.get(edge.b);
                    if (!a || !b) return [];
                    const line = document.createElementNS(SVG_NS, 'line');
                    line.setAttribute('x1', String(a.x));
                    line.setAttribute('y1', String(a.y));
                    line.setAttribute('x2', String(b.x));
                    line.setAttribute('y2', String(b.y));
                    line.setAttribute('class', 'brumas-acervo-line');
                    return [line];
                })
            );
        }
        root.classList.toggle('is-solved', solved);
        if (status) status.textContent = solved ? solvedLabel : '';
        if (content && contentLocked) {
            content.toggleAttribute('hidden', !solved);
            content.classList.toggle('is-revealed', solved);
        }
    };

    for (const button of buttons) {
        button.addEventListener('click', () => {
            state = connectAcervoNodes(state, button.dataset.acervoNode);
            paint();
        });
    }
    reset?.addEventListener('click', () => {
        state = emptyAcervoPuzzleState();
        paint();
    });
    paint();
}

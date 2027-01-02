/**
 * 60fps Canvas2D Master Duel style VFX engine for Extra Action Card Play & Draw.
 * Zero external dependencies; renders perspective summoning circles, speedlines,
 * double shockwaves, lightning/embers/leaves/petals/mist particles per suit.
 */

const SUIT_THEMES = Object.freeze({
    combat: {
        primary: '#ff2b4a',
        secondary: '#7c1fa2',
        core: '#fff1c4',
        particleKind: 'ember',
        ringSides: 8,
    },
    movement: {
        primary: '#22d3ee',
        secondary: '#1d4ed8',
        core: '#f8fafc',
        particleKind: 'streak',
        ringSides: 6,
    },
    survival: {
        primary: '#10b981',
        secondary: '#f97316',
        core: '#fde68a',
        particleKind: 'leaf',
        ringSides: 6,
    },
    social: {
        primary: '#ec4899',
        secondary: '#a855f7',
        core: '#ffe4f2',
        particleKind: 'petal',
        ringSides: 10,
    },
    occult: {
        primary: '#ba35f2',
        secondary: '#4c1d95',
        core: '#fde047',
        particleKind: 'rune',
        ringSides: 12,
    },
});

export function getSuitTheme(talent) {
    return SUIT_THEMES[talent] ?? SUIT_THEMES.combat;
}

/**
 * Mounts a full-viewport 60fps Canvas VFX burst behind the Master Duel card overlay.
 * @param {HTMLElement} container
 * @param {{ talent: string, mode: 'play'|'draw', durationMs?: number }} options
 * @returns {() => void} cleanup function
 */
export function mountCardCinematicCanvas(container, { talent = 'combat', mode = 'play', durationMs = 3400 } = {}) {
    if (typeof document === 'undefined' || !container) return () => {};
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {};

    const theme = getSuitTheme(talent);
    const canvas = document.createElement('canvas');
    canvas.className = 'brumas-ygo-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    container.prepend(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) return () => canvas.remove();

    // Cap DPR at 1.5 so 4K/Retina displays stay inside the 8ms/16ms frame budget.
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
        canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
        canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    };
    resize();

    const W = () => canvas.width;
    const H = () => canvas.height;
    const CX = () => W() * 0.5;
    const CY = () => H() * 0.48;

    const particleCount = mode === 'play' ? 76 : 36;
    const particles = Array.from({ length: particleCount }, (_, i) => {
        const angle = (i / particleCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const speed = (mode === 'play' ? 2.6 : 1.4) + Math.random() * 6.5;
        return {
            x: 0,
            y: 0,
            vx: Math.cos(angle) * speed * dpr,
            vy: Math.sin(angle) * speed * dpr - (theme.particleKind === 'ember' ? 1.8 * dpr : 0),
            size: (3 + Math.random() * 6.5) * dpr,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 0.18,
            life: 0.55 + Math.random() * 0.45,
            delay: mode === 'play' ? 420 + Math.random() * 140 : 120 + Math.random() * 200,
            color: i % 3 === 0 ? theme.core : i % 2 === 0 ? theme.primary : theme.secondary,
        };
    });

    const speedlines = Array.from({ length: 28 }, () => ({
        y: Math.random(),
        len: 0.18 + Math.random() * 0.42,
        thickness: (1.5 + Math.random() * 3.5) * dpr,
        offset: Math.random(),
        speed: 1.8 + Math.random() * 2.4,
    }));

    const startTime = performance.now();
    let rafId = 0;
    let stopped = false;

    const drawPolygon = (x, y, r, sides, rot) => {
        ctx.beginPath();
        for (let i = 0; i <= sides; i++) {
            const a = rot + (i / sides) * Math.PI * 2;
            const px = x + Math.cos(a) * r;
            const py = y + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
    };

    const drawFrame = (now) => {
        if (stopped) return;
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        ctx.clearRect(0, 0, W(), H());

        const cx = CX();
        const cy = CY();
        const minDim = Math.min(W(), H());
        const fadeOut = progress > 0.82 ? Math.max(0, 1 - (progress - 0.82) / 0.18) : 1;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // 1. Diagonal speedlines during cut-in (play mode)
        if (mode === 'play' && elapsed < 1100) {
            const lineAlpha = elapsed < 450 ? elapsed / 450 : Math.max(0, 1 - (elapsed - 450) / 650);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(-0.22);
            ctx.translate(-cx, -cy);
            for (const sl of speedlines) {
                const xPos = (((elapsed * 0.0024 * sl.speed + sl.offset) % 1.6) - 0.3) * W();
                const yPos = sl.y * H();
                const grad = ctx.createLinearGradient(xPos, yPos, xPos + sl.len * W(), yPos);
                grad.addColorStop(0, 'transparent');
                grad.addColorStop(0.5, theme.primary);
                grad.addColorStop(1, 'transparent');
                ctx.globalAlpha = lineAlpha * 0.42;
                ctx.strokeStyle = grad;
                ctx.lineWidth = sl.thickness;
                ctx.beginPath();
                ctx.moveTo(xPos, yPos);
                ctx.lineTo(xPos + sl.len * W(), yPos);
                ctx.stroke();
            }
            ctx.restore();
        }

        // 2. Perspective Magic Summoning Circle (Master Duel portal)
        const portalScale =
            elapsed < 480
                ? 0.2 + 0.85 * (1 - Math.pow(1 - elapsed / 480, 3))
                : 1.05 - Math.min(0.05, (elapsed - 480) / 1000);
        const portalRadius = minDim * (mode === 'play' ? 0.36 : 0.22) * portalScale;
        ctx.save();
        ctx.translate(cx, cy + (mode === 'play' ? minDim * 0.04 : 0));
        ctx.scale(1, mode === 'play' ? 0.56 : 0.72);
        ctx.globalAlpha = 0.72 * fadeOut;

        // Outer glowing halo
        const halo = ctx.createRadialGradient(0, 0, portalRadius * 0.15, 0, 0, portalRadius * 1.25);
        halo.addColorStop(0, theme.core);
        halo.addColorStop(0.35, theme.primary);
        halo.addColorStop(0.75, theme.secondary);
        halo.addColorStop(1, 'transparent');
        ctx.fillStyle = halo;
        ctx.globalAlpha = (mode === 'play' ? 0.34 : 0.22) * fadeOut;
        ctx.beginPath();
        ctx.arc(0, 0, portalRadius * 1.25, 0, Math.PI * 2);
        ctx.fill();

        // Rotating double rings + polygon sigil (draw mode only; play mode uses the Magic1+Logo.obj WebM circle)
        if (mode === 'draw') {
            ctx.globalAlpha = 0.85 * fadeOut;
            ctx.strokeStyle = theme.primary;
            ctx.lineWidth = 3 * dpr;
            ctx.beginPath();
            ctx.arc(0, 0, portalRadius, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = theme.core;
            ctx.lineWidth = 2 * dpr;
            drawPolygon(0, 0, portalRadius * 0.84, theme.ringSides, elapsed * 0.0014);
            ctx.stroke();

            ctx.strokeStyle = theme.secondary;
            ctx.lineWidth = 2 * dpr;
            drawPolygon(0, 0, portalRadius * 0.62, theme.ringSides, -elapsed * 0.0021);
            ctx.stroke();
        }
        ctx.restore();

        // 3. Double Impact Shockwave at t = 440ms (play) / 200ms (draw)
        const impactAt = mode === 'play' ? 440 : 200;
        if (elapsed >= impactAt && elapsed < impactAt + 760) {
            const st = (elapsed - impactAt) / 760;
            const ease = 1 - Math.pow(1 - st, 3);
            for (const mult of [1.0, 0.72]) {
                const r = minDim * 0.55 * ease * mult;
                ctx.globalAlpha = (1 - st) * (mult === 1 ? 0.85 : 0.55);
                ctx.strokeStyle = mult === 1 ? theme.core : theme.primary;
                ctx.lineWidth = (1 - st) * 14 * dpr * mult;
                ctx.beginPath();
                ctx.arc(cx, cy, r, 0, Math.PI * 2);
                ctx.stroke();
            }
        }

        // 4. Elemental particles
        for (const p of particles) {
            if (elapsed < p.delay) continue;
            const pt = (elapsed - p.delay) / (durationMs * p.life);
            if (pt >= 1) continue;
            const px = cx + p.vx * (elapsed - p.delay) * 0.055;
            const py = cy + p.vy * (elapsed - p.delay) * 0.055 + (theme.particleKind === 'ember' ? -pt * 70 * dpr : 0);
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(p.rot + pt * p.vrot * 25);
            ctx.globalAlpha = Math.sin(pt * Math.PI) * 0.9 * fadeOut;
            ctx.fillStyle = p.color;
            if (theme.particleKind === 'streak') {
                ctx.fillRect(-p.size * 2.4, -p.size * 0.25, p.size * 4.8, p.size * 0.5);
            } else if (theme.particleKind === 'petal' || theme.particleKind === 'leaf') {
                ctx.beginPath();
                ctx.ellipse(0, 0, p.size * 1.3, p.size * 0.55, 0, 0, Math.PI * 2);
                ctx.fill();
            } else if (theme.particleKind === 'rune') {
                ctx.strokeStyle = p.color;
                ctx.lineWidth = 1.8 * dpr;
                ctx.strokeRect(-p.size * 0.7, -p.size * 0.7, p.size * 1.4, p.size * 1.4);
            } else {
                ctx.beginPath();
                ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        ctx.restore();

        if (elapsed < durationMs) {
            rafId = requestAnimationFrame(drawFrame);
        }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
        stopped = true;
        cancelAnimationFrame(rafId);
        canvas.remove();
    };
}

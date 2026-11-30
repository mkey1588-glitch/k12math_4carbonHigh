import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Animation2DMode, ConceptNode } from '../types/curriculum';
import { soundEngine } from '../audio/soundEngine';
import { Play, Pause, Volume2, RotateCcw } from 'lucide-react';

interface Interactive2DAnimationStudioProps {
  node: ConceptNode;
  onInteract: () => void;
}

export const RIEMANN_MIN_RECTANGLES = 2;
export const RIEMANN_MAX_RECTANGLES = 60;
const RIEMANN_SPAN = RIEMANN_MAX_RECTANGLES - RIEMANN_MIN_RECTANGLES; // 58

/**
 * Pure Midpoint Riemann Sum computation for f(x) = 3x² on [0, 2] (exact integral = 8).
 * Exported so unit tests can verify numerical accuracy directly alongside UI rendering.
 */
export function computeMidpointRiemann3x2On0To2(rectangleCount: number): {
  count: number;
  method: 'Midpoint Riemann Sum';
  functionLabel: string;
  intervalLabel: string;
  approximation: number;
  approximationFormatted: string;
  exactValue: number;
  errorFormatted: string;
} {
  const N = Math.max(
    RIEMANN_MIN_RECTANGLES,
    Math.min(RIEMANN_MAX_RECTANGLES, Math.round(rectangleCount))
  );
  const dx = 2 / N;
  let sum = 0;
  for (let i = 0; i < N; i++) {
    const xMid = (i + 0.5) * dx;
    sum += 3 * xMid * xMid * dx;
  }
  const exactValue = 8;
  const approxRounded = Math.round(sum * 10000) / 10000;
  const errRounded = Math.abs(exactValue - sum);
  return {
    count: N,
    method: 'Midpoint Riemann Sum',
    functionLabel: 'f(x) = 3x²',
    intervalLabel: '[0, 2]',
    approximation: sum,
    approximationFormatted: approxRounded.toFixed(4),
    exactValue,
    errorFormatted: errRounded.toFixed(4),
  };
}

const MODES_WITHOUT_SECONDARY_DIAL: ReadonlySet<Animation2DMode> = new Set([
  'riemann-accumulator',
  'pi-unroll-wheel',
  'pythagoras-rearrange',
  'tangent-zoom',
]);

export const Interactive2DAnimationStudio: React.FC<Interactive2DAnimationStudioProps> = ({
  node,
  onInteract,
}) => {
  const timelineId = useId();
  const rectCountId = useId();
  const dialId = useId();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mode = node.anim2D.mode;
  const isRiemann = mode === 'riemann-accumulator';
  const showSecondaryDial = !MODES_WITHOUT_SECONDARY_DIAL.has(mode);

  const [playing, setPlaying] = useState<boolean>(true);
  const [scrub, setScrub] = useState<number>(0.5);
  const [rectCount, setRectCount] = useState<number>(31);
  const [dial, setDial] = useState<number>(5);

  useEffect(() => {
    setPlaying(true);
    setScrub(0.5);
    setRectCount(Math.round(RIEMANN_MIN_RECTANGLES + 0.5 * RIEMANN_SPAN));
    setDial(5);
  }, [node.id]);

  // Animation loop updating scrub (and synchronized rectCount in Riemann mode) when playing
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setScrub((prev) => {
        const next = prev + dt * 0.18;
        const wrapped = next > 1 ? 0 : next;
        if (isRiemann) {
          setRectCount(Math.round(RIEMANN_MIN_RECTANGLES + wrapped * RIEMANN_SPAN));
        }
        return wrapped;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, isRiemann]);

  const riemannStats = useMemo(
    () => computeMidpointRiemann3x2On0To2(rectCount),
    [rectCount]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 760;
    const H = 320;
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    ctx.save();
    ctx.scale(dpr, dpr);

    // Clear sleek observatory canvas
    ctx.fillStyle = '#070d24';
    ctx.fillRect(0, 0, W, H);

    // Subtle background grid
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 40; y < H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    const t = scrub;
    ctx.font = '600 13.5px "Plus Jakarta Sans", sans-serif';

    if (mode === 'number-bonds' || mode === 'place-value-blocks') {
      const whole = 10;
      const split = Math.max(1, Math.min(9, dial));
      const right = whole - split;
      ctx.fillStyle = '#fde047';
      ctx.fillText(
        mode === 'number-bonds'
          ? `Conservation of Ten: ${split} (Emerald) + ${right} (Gold) = 10 Always!`
          : `Make-a-Ten Regrouping: 8 + ${dial} = (8 + 2) + ${Math.max(0, dial - 2)} = ${8 + dial}`,
        36,
        34
      );

      for (let i = 0; i < 10; i++) {
        const col = i % 5;
        const row = Math.floor(i / 5);
        const bx = 160 + col * 72 + (i >= split ? 45 * Math.sin(t * Math.PI) : 0);
        const by = 110 + row * 76;
        ctx.strokeStyle = '#475569';
        ctx.strokeRect(bx - 28, by - 28, 56, 56);
        ctx.beginPath();
        ctx.arc(bx, by, 20, 0, Math.PI * 2);
        ctx.fillStyle = i < split ? '#34d399' : '#fbbf24';
        ctx.fill();
      }
    } else if (mode === 'array-builder' || mode === 'area-multiplication') {
      const rows = 4;
      const colsA = Math.max(2, dial);
      const colsB = 3;
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(
        `Distributive Area Split: ${rows} × (${colsA} + ${colsB}) = ${rows * colsA} + ${rows * colsB} = ${rows * (colsA + colsB)} sq units`,
        36,
        34
      );
      const gap = 8 + t * 34;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < colsA + colsB; c++) {
          const isLeft = c < colsA;
          const x = 110 + c * 36 + (isLeft ? 0 : gap);
          const y = 80 + r * 42;
          ctx.fillStyle = isLeft ? 'rgba(56,189,248,0.78)' : 'rgba(251,191,36,0.78)';
          ctx.fillRect(x, y, 32, 36);
        }
      }
    } else if (mode === 'fraction-numberline' || mode === 'ratio-double-line') {
      const denom = Math.max(2, dial);
      const val = Math.min(1, t);
      ctx.fillStyle = '#f472b6';
      ctx.fillText(
        `Synchronized Unit Partitions (1/${denom} steps vs Equivalent Subdivisions)`,
        36,
        34
      );

      const x0 = 90;
      const barW = 580;
      for (let i = 0; i < denom; i++) {
        ctx.fillStyle = (i + 0.5) / denom <= val + 0.05 ? 'rgba(244,114,182,0.75)' : 'rgba(30,41,59,0.8)';
        ctx.fillRect(x0 + (i * barW) / denom, 80, barW / denom - 3, 42);
      }
      const d2 = denom * 2;
      for (let i = 0; i < d2; i++) {
        ctx.fillStyle = (i + 0.5) / d2 <= val + 0.05 ? 'rgba(56,189,248,0.75)' : 'rgba(30,41,59,0.8)';
        ctx.fillRect(x0 + (i * barW) / d2, 146, barW / d2 - 2, 42);
      }
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x0, 240);
      ctx.lineTo(x0 + barW, 240);
      ctx.stroke();

      const markerX = x0 + val * barW;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(markerX, 240, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(`${val.toFixed(2)}`, markerX - 16, 272);
    } else if (mode === 'pi-unroll-wheel') {
      const r = 40;
      const circumference = 2 * Math.PI * r;
      const rollDist = t * circumference;
      const startX = 110;
      const groundY = 235;

      ctx.fillStyle = '#fde047';
      ctx.fillText(
        `Rolling Diameter-1 Wheel: Turn ${(t * 100).toFixed(0)}% → Unrolled Track = ${(t * Math.PI).toFixed(3)} diameters (π ≈ 3.142!)`,
        36,
        34
      );

      const diamPx = 2 * r;
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(startX, groundY);
      ctx.lineTo(startX + 4 * diamPx, groundY);
      ctx.stroke();

      for (let d = 0; d <= 4; d++) {
        const tx = startX + d * diamPx;
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(tx - 1, groundY - 6, 2, 12);
        ctx.fillText(`${d}d`, tx - 8, groundY + 26);
      }
      const piX = startX + Math.PI * diamPx;
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(piX - 1.5, groundY - 12, 3, 24);
      ctx.fillText('π ≈ 3.1416', piX - 30, groundY + 46);

      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(startX, groundY);
      ctx.lineTo(startX + rollDist, groundY);
      ctx.stroke();

      const cx = startX + rollDist;
      const cy = groundY - r;
      const angle = t * Math.PI * 2;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.sin(angle) * r, cy + Math.cos(angle) * r);
      ctx.strokeStyle = '#f472b6';
      ctx.stroke();
    } else if (mode === 'pythagoras-rearrange') {
      const a = 68;
      const b = 100;
      const box = a + b;
      const ox = 285;
      const oy = 75;
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(
        `Slide 4 Congruent Right Triangles Inside (a+b)²: Empty c² (${Math.round(t * 100)}%) Morphs Into Empty a² + b²!`,
        36,
        34
      );
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox, oy, box, box);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
      ctx.fillRect(ox, oy, box, box);

      const drawTri = (pts: [number, number][]) => {
        ctx.beginPath();
        ctx.moveTo(ox + pts[0][0], oy + pts[0][1]);
        ctx.lineTo(ox + pts[1][0], oy + pts[1][1]);
        ctx.lineTo(ox + pts[2][0], oy + pts[2][1]);
        ctx.closePath();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();
      };

      const s = t;
      drawTri([[0, 0], [a, 0], [0, b]]);
      drawTri([
        [0 * (1 - s) + a * s, b * (1 - s) + 0 * s],
        [0, box * (1 - s) + b * s],
        [b * (1 - s) + a * s, box * (1 - s) + b * s],
      ]);
      drawTri([
        [a, b * s],
        [box, b * s],
        [box, a * (1 - s) + box * s],
      ]);
      drawTri([
        [box, a * (1 - s) + b * s],
        [box * (1 - s) + a * s, box * (1 - s) + b * s],
        [b * (1 - s) + a * s, box],
      ]);
    } else if (mode === 'unit-circle-synth' || mode === 'complex-rotor-2d') {
      const theta = t * Math.PI * 2;
      const cx = 165;
      const cy = 175;
      const R = 88;
      const px = cx + Math.cos(theta) * R;
      const py = cy - Math.sin(theta) * R;

      ctx.fillStyle = '#fb7185';
      ctx.fillText(
        `θ = ${(theta * (180 / Math.PI)).toFixed(0)}° (${(theta / Math.PI).toFixed(2)}π rad) → cos θ = ${Math.cos(theta).toFixed(2)}, sin θ = ${Math.sin(theta).toFixed(2)}`,
        36,
        34
      );

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, cy);
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(px, cy);
      ctx.lineTo(px, py);
      ctx.stroke();

      const waveStartX = 310;
      const waveW = 400;
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const u = i / 120;
        const ang = u * Math.PI * 2 * (dial / 5);
        const wx = waveStartX + u * waveW;
        const wy = cy - Math.sin(ang) * R;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      const curWaveX = waveStartX + t * waveW;
      const curWaveY = cy - Math.sin(theta * (dial / 5)) * R;
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(curWaveX, curWaveY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.arc(curWaveX, curWaveY, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'bayes-population') {
      const prevPer1000 = Math.max(1, dial * 4);
      const falsePosRate = 0.04;
      const healthy = 1000 - prevPer1000;
      const falsePos = Math.round(healthy * falsePosRate);
      const posterior = (prevPer1000 / (prevPer1000 + falsePos)) * 100;

      ctx.fillStyle = '#a78bfa';
      ctx.fillText(
        `1,000 Explorers: ${prevPer1000} True Cases (Emerald) + ${falsePos} False Alarms (Pink) → P(True | +) = ${posterior.toFixed(1)}%`,
        36,
        34
      );

      for (let i = 0; i < 400; i++) {
        const col = i % 25;
        const row = Math.floor(i / 25);
        const dx = 95 + col * 23;
        const dy = 64 + row * 15;
        const scaledIdx = Math.floor((i / 400) * 1000);
        if (scaledIdx < prevPer1000) {
          ctx.fillStyle = '#34d399';
        } else if (scaledIdx < prevPer1000 + falsePos) {
          ctx.fillStyle = '#f472b6';
        } else {
          ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
        }
        ctx.beginPath();
        ctx.arc(dx, dy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mode === 'tangent-zoom' || mode === 'riemann-accumulator') {
      const ox = 95;
      const oy = 268;
      const gw = 560;
      const gh = 190;

      if (mode === 'riemann-accumulator') {
        const N = riemannStats.count;
        const dx = 2 / N;

        // Axes & interval ticks [0, 2]
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ox, oy - gh - 10);
        ctx.lineTo(ox, oy);
        ctx.lineTo(ox + gw, oy);
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 12px "JetBrains Mono", monospace';
        ctx.fillText('x = 0', ox - 14, oy + 22);
        ctx.fillText('x = 1', ox + gw * 0.5 - 16, oy + 22);
        ctx.fillText('x = 2', ox + gw - 18, oy + 22);
        ctx.fillText('f(2) = 12', ox + gw + 8, oy - gh + 4);

        for (let i = 0; i < N; i++) {
          const xMid = (i + 0.5) * dx;
          const yVal = 3 * xMid * xMid;
          const rx = ox + (i / N) * gw;
          const rw = gw / N - (N <= 35 ? 1 : 0.4);
          const rh = (yVal / 12) * gh;
          ctx.fillStyle = 'rgba(56, 189, 248, 0.48)';
          ctx.fillRect(rx, oy - rh, Math.max(0.8, rw), rh);
        }

        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const u = i / 100;
          const x = u * 2;
          const y = 3 * x * x;
          const px = ox + u * gw;
          const py = oy - (y / 12) * gh;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.font = '600 13.5px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#fde047';
        ctx.fillText(
          `f(x) = 3x² on [0, 2] · Midpoint Riemann Sum (N = ${N}) ≈ ${riemannStats.approximationFormatted} · Exact FTC = 8`,
          36,
          34
        );
      } else {
        const f = (u: number) => Math.sin(u * Math.PI) * 0.75 + 0.2 * u;
        const df = (u: number) => Math.PI * Math.cos(u * Math.PI) * 0.75 + 0.2;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const u = i / 100;
          const px = ox + u * gw;
          const py = oy - 40 - f(u) * 140;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        const u0 = 0.1 + t * 0.8;
        const px0 = ox + u0 * gw;
        const py0 = oy - 40 - f(u0) * 140;
        const slope = df(u0);

        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(px0 - 90, py0 + (slope * 140 * 90) / gw);
        ctx.lineTo(px0 + 90, py0 - (slope * 140 * 90) / gw);
        ctx.stroke();

        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(px0, py0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText(
          `Surfing x = ${u0.toFixed(2)} → Instantaneous Derivative Slope f′(x) = ${slope.toFixed(2)} ${Math.abs(slope) < 0.15 ? '(PEAK HORIZONTAL TANGENT!)' : ''}`,
          36,
          34
        );
      }
    } else {
      const ox = 100;
      const oy = 258;
      const gw = 560;
      const gh = 185;

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ox, 56);
      ctx.lineTo(ox, oy);
      ctx.lineTo(ox + gw, oy);
      ctx.stroke();

      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const u = i / 100;
        let normY = u;
        if (mode === 'parabola-fountain') {
          normY = Math.max(0, 4 * u * (1 - u) * (dial / 6));
        } else if (mode === 'exponential-tree') {
          normY = Math.min(1.1, (Math.pow(1 + dial * 0.22, u * 4) - 1) / 14);
        } else if (mode === 'slope-maglev') {
          normY = Math.min(1.05, 0.15 + u * (dial / 7));
        } else {
          normY = 0.5 + 0.38 * Math.sin(u * Math.PI * 2 + t * Math.PI * 2) * (dial / 5);
        }
        const px = ox + u * gw;
        const py = oy - normY * gh;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      const tracerX = ox + t * gw;
      let tracerNormY = t;
      if (mode === 'parabola-fountain') tracerNormY = Math.max(0, 4 * t * (1 - t) * (dial / 6));
      else if (mode === 'exponential-tree') tracerNormY = Math.min(1.1, (Math.pow(1 + dial * 0.22, t * 4) - 1) / 14);
      else if (mode === 'slope-maglev') tracerNormY = Math.min(1.05, 0.15 + t * (dial / 7));
      else tracerNormY = 0.5 + 0.38 * Math.sin(t * Math.PI * 4) * (dial / 5);

      const tracerY = oy - tracerNormY * gh;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(tracerX, tracerY, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillText(
        `${node.anim2D.title} · Timeline ${(t * 100).toFixed(0)}% · Parameter k = ${dial}`,
        36,
        34
      );
    }

    ctx.restore();
  }, [node, mode, scrub, dial, riemannStats]);

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="relative flex-1 min-h-[245px] rounded-2xl overflow-hidden border border-slate-800 bg-[#070d24] flex items-center justify-center">
        <canvas
          ref={canvasRef}
          aria-label={node.anim2D.title}
          className="w-full h-full object-contain"
        />
      </div>

      {/* Accessible Text Readout for Calculus Riemann Sum (Synchronized with Animation & Controls) */}
      {isRiemann ? (
        <div
          aria-live="polite"
          data-testid="riemann-readout"
          className="grid grid-cols-2 sm:grid-cols-5 gap-2 rounded-xl bg-slate-950/85 border border-cyan-500/30 px-3.5 py-2.5 text-xs"
        >
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Function & Interval
            </div>
            <div className="font-mono-tech font-bold text-amber-200">
              {riemannStats.functionLabel} on {riemannStats.intervalLabel}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Method</div>
            <div className="font-semibold text-cyan-200">{riemannStats.method}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Rectangle Count
            </div>
            <div className="font-mono-tech font-bold text-white" data-testid="riemann-count-value">
              {riemannStats.count} / {RIEMANN_MAX_RECTANGLES}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Approximation
            </div>
            <div
              className="font-mono-tech font-bold text-cyan-300"
              data-testid="riemann-approx-value"
            >
              {riemannStats.approximationFormatted}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Exact Value (FTC)
            </div>
            <div
              className="font-mono-tech font-bold text-emerald-300"
              data-testid="riemann-exact-value"
            >
              {riemannStats.exactValue} (|err| {riemannStats.errorFormatted})
            </div>
          </div>
        </div>
      ) : null}

      <div className="prism-panel rounded-xl p-3 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onInteract();
            setPlaying((p) => !p);
          }}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs hover:brightness-110 transition cursor-pointer"
        >
          {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {playing ? 'Pause' : 'Animate'}
        </button>

        <div className="flex-1 min-w-[160px] flex flex-col gap-1">
          <div className="flex justify-between text-xs text-slate-300">
            <label htmlFor={timelineId}>Timeline Scrubber</label>
            <span className="font-mono-tech text-amber-300">{Math.round(scrub * 100)}%</span>
          </div>
          <input
            id={timelineId}
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={scrub}
            onChange={(e) => {
              const nextScrub = Number(e.target.value);
              setPlaying(false);
              setScrub(nextScrub);
              if (isRiemann) {
                setRectCount(
                  Math.round(RIEMANN_MIN_RECTANGLES + nextScrub * RIEMANN_SPAN)
                );
              }
              onInteract();
            }}
            className="prism-slider w-full"
          />
        </div>

        {isRiemann ? (
          <div className="flex-1 min-w-[175px] flex flex-col gap-1">
            <div className="flex justify-between text-xs text-slate-300">
              <label htmlFor={rectCountId}>Rectangle Count (N)</label>
              <span className="font-mono-tech text-cyan-300">{rectCount}</span>
            </div>
            <input
              id={rectCountId}
              type="range"
              min={RIEMANN_MIN_RECTANGLES}
              max={RIEMANN_MAX_RECTANGLES}
              step={1}
              value={rectCount}
              onChange={(e) => {
                const nextN = Number(e.target.value);
                setPlaying(false);
                setRectCount(nextN);
                setScrub((nextN - RIEMANN_MIN_RECTANGLES) / RIEMANN_SPAN);
                onInteract();
                soundEngine.playHarmonicTone(220 + nextN * 6, 0.08);
              }}
              className="prism-slider w-full"
            />
          </div>
        ) : showSecondaryDial ? (
          <div className="flex-1 min-w-[160px] flex flex-col gap-1">
            <div className="flex justify-between text-xs text-slate-300">
              <label htmlFor={dialId}>Model Parameter Dial</label>
              <span className="font-mono-tech text-cyan-300">{dial}</span>
            </div>
            <input
              id={dialId}
              type="range"
              min={2}
              max={9}
              step={1}
              value={dial}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDial(v);
                onInteract();
                soundEngine.playHarmonicTone(220 * (1 + v * 0.12), 0.12);
              }}
              className="prism-slider w-full"
            />
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => {
            onInteract();
            soundEngine.playHarmonicTone(261.63 * (1 + scrub), 0.3);
          }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-cyan-200 hover:border-cyan-400 transition cursor-pointer"
          title="Sonify current mathematical ratio!"
        >
          <Volume2 className="w-3.5 h-3.5" />
          Sonify Ratio
        </button>

        <button
          type="button"
          aria-label="Replay animation from start"
          onClick={() => {
            setScrub(0);
            if (isRiemann) setRectCount(RIEMANN_MIN_RECTANGLES);
            setPlaying(true);
          }}
          className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
          title="Replay from 0%"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="text-xs text-slate-400 px-1">{node.anim2D.caption}</p>
    </div>
  );
};

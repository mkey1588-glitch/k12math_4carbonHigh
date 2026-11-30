import React, { useEffect, useRef, useState } from 'react';
import { ConceptNode } from '../types/curriculum';
import { soundEngine } from '../audio/soundEngine';
import { Play, Pause, Volume2, RotateCcw } from 'lucide-react';

interface Interactive2DAnimationStudioProps {
  node: ConceptNode;
  onInteract: () => void;
}

export const Interactive2DAnimationStudio: React.FC<Interactive2DAnimationStudioProps> = ({
  node,
  onInteract,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState<boolean>(true);
  const [scrub, setScrub] = useState<number>(0.65);
  const [dial, setDial] = useState<number>(5);

  useEffect(() => {
    setPlaying(true);
    setScrub(0.5);
    setDial(5);
  }, [node.id]);

  // Animation loop updating scrub when playing
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setScrub((prev) => {
        const next = prev + dt * 0.22;
        return next > 1 ? 0 : next;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 760;
    const H = 340;
    if (canvas.width !== W * dpr) {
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

    const mode = node.anim2D.mode;
    const t = scrub;
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';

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
        36
      );

      for (let i = 0; i < 10; i++) {
        const col = i % 5;
        const row = Math.floor(i / 5);
        const bx = 160 + col * 72 + (i >= split ? 45 * Math.sin(t * Math.PI) : 0);
        const by = 115 + row * 78;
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
        36
      );
      const gap = 8 + t * 34;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < colsA + colsB; c++) {
          const isLeft = c < colsA;
          const x = 110 + c * 36 + (isLeft ? 0 : gap);
          const y = 85 + r * 42;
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
        36
      );

      // Top Bar
      const x0 = 90;
      const barW = 580;
      for (let i = 0; i < denom; i++) {
        ctx.fillStyle = (i + 0.5) / denom <= val + 0.05 ? 'rgba(244,114,182,0.75)' : 'rgba(30,41,59,0.8)';
        ctx.fillRect(x0 + (i * barW) / denom, 85, barW / denom - 3, 44);
      }
      // Doubled Equivalent Bar
      const d2 = denom * 2;
      for (let i = 0; i < d2; i++) {
        ctx.fillStyle = (i + 0.5) / d2 <= val + 0.05 ? 'rgba(56,189,248,0.75)' : 'rgba(30,41,59,0.8)';
        ctx.fillRect(x0 + (i * barW) / d2, 155, barW / d2 - 2, 44);
      }
      // Number line
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x0, 255);
      ctx.lineTo(x0 + barW, 255);
      ctx.stroke();

      const markerX = x0 + val * barW;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(markerX, 255, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(`${val.toFixed(2)}`, markerX - 16, 288);
    } else if (mode === 'pi-unroll-wheel') {
      const r = 42;
      const circumference = 2 * Math.PI * r;
      const rollDist = t * circumference;
      const startX = 110;
      const groundY = 250;

      ctx.fillStyle = '#fde047';
      ctx.fillText(
        `Rolling Diameter-1 Wheel: Turn ${(t * 100).toFixed(0)}% → Unrolled Track = ${(t * Math.PI).toFixed(3)} diameters (π ≈ 3.142!)`,
        36,
        36
      );

      // Number line in Diameter units (2r = 1 diameter)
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
        ctx.fillText(`${d}d`, tx - 8, groundY + 28);
      }
      // Pi mark!
      const piX = startX + Math.PI * diamPx;
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(piX - 1.5, groundY - 12, 3, 24);
      ctx.fillText('π ≈ 3.1416', piX - 30, groundY + 48);

      // Unrolled glowing paint trail
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(startX, groundY);
      ctx.lineTo(startX + rollDist, groundY);
      ctx.stroke();

      // Wheel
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
      const a = 70;
      const b = 105;
      const box = a + b;
      const ox = 280;
      const oy = 85;
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(
        `Slide 4 Congruent Right Triangles Inside (a+b)²: Empty c² (${Math.round(t * 100)}%) Morphs Into Empty a² + b²!`,
        36,
        36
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

      // Top-left triangle stays fixed: (0,0)-(a,0)-(0,b)
      drawTri([[0, 0], [a, 0], [0, b]]);
      // Bottom-left slides to join top-left into a×b rectangle
      const s = t;
      drawTri([
        [0 * (1 - s) + a * s, b * (1 - s) + 0 * s],
        [0 * (1 - s) + 0 * s, box * (1 - s) + b * s],
        [b * (1 - s) + a * s, box * (1 - s) + b * s],
      ]);
      // Top-right & Bottom-right slide to form right b×a rectangle
      drawTri([
        [a, 0 * (1 - s) + b * s],
        [box, 0 * (1 - s) + b * s],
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
      const cy = 185;
      const R = 92;
      const px = cx + Math.cos(theta) * R;
      const py = cy - Math.sin(theta) * R;

      ctx.fillStyle = '#fb7185';
      ctx.fillText(
        `θ = ${(theta * (180 / Math.PI)).toFixed(0)}° (${(theta / Math.PI).toFixed(2)}π rad) → cos θ = ${Math.cos(theta).toFixed(2)}, sin θ = ${Math.sin(theta).toFixed(2)}`,
        36,
        36
      );

      // Circle
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      // Cos (cyan) & Sin (gold) legs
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

      // Sine Wave unrolling on right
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

      // Horizontal projection dashed line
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
      const prevPer1000 = Math.max(1, dial * 4); // e.g., 4 to 40 per 1000
      const falsePosRate = 0.04;
      const healthy = 1000 - prevPer1000;
      const falsePos = Math.round(healthy * falsePosRate);
      const posterior = (prevPer1000 / (prevPer1000 + falsePos)) * 100;

      ctx.fillStyle = '#a78bfa';
      ctx.fillText(
        `1,000 Explorers: ${prevPer1000} True Cases (Emerald) + ${falsePos} False Alarms (Pink) → P(True | +) = ${posterior.toFixed(1)}%`,
        36,
        36
      );

      for (let i = 0; i < 400; i++) {
        const col = i % 25;
        const row = Math.floor(i / 25);
        const dx = 95 + col * 23;
        const dy = 68 + row * 16;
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
      const oy = 275;
      const gw = 560;
      const gh = 195;

      if (mode === 'riemann-accumulator') {
        const N = Math.max(2, Math.round(2 + t * 38));
        let sum = 0;
        const dx = 2 / N;
        for (let i = 0; i < N; i++) {
          const xMid = (i + 0.5) * dx;
          const yVal = 3 * xMid * xMid; // integral from 0 to 2 of 3x² = 8!
          sum += yVal * dx;
          const rx = ox + (i / N) * gw;
          const rw = gw / N - 1;
          const rh = (yVal / 12) * gh;
          ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
          ctx.fillRect(rx, oy - rh, Math.max(1, rw), rh);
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

        ctx.fillStyle = '#fde047';
        ctx.fillText(
          `Riemann Rectangles N = ${N} → Sum ≈ ${sum.toFixed(4)} vs Exact FTC F(2)−F(0) = 2³ − 0³ = 8.0000!`,
          36,
          36
        );
      } else {
        // Tangent Zoom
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
          36
        );
      }
    } else {
      // Dynamic Parametric Coordinate / Slope / Parabola / Matrix / Exponential Graph
      const ox = 100;
      const oy = 265;
      const gw = 560;
      const gh = 190;

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ox, 60);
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
          normY = 0.5 + 0.38 * Math.sin(u * Math.PI * 2 + t * Math.PI * 2);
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
      else tracerNormY = 0.5 + 0.38 * Math.sin(t * Math.PI * 4);

      const tracerY = oy - tracerNormY * gh;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(tracerX, tracerY, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillText(
        `${node.anim2D.title} · Timeline ${(t * 100).toFixed(0)}% · Parameter k = ${dial}`,
        36,
        36
      );
    }

    ctx.restore();
  }, [node, scrub, dial]);

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="relative flex-1 min-h-[270px] rounded-2xl overflow-hidden border border-slate-800 bg-[#070d24] flex items-center justify-center">
        <canvas ref={canvasRef} className="w-full h-full object-contain" />
      </div>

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
            <span>Timeline Scrubber</span>
            <span className="font-mono-tech text-amber-300">{Math.round(scrub * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={scrub}
            onChange={(e) => {
              setPlaying(false);
              setScrub(Number(e.target.value));
              onInteract();
            }}
            className="prism-slider w-full"
          />
        </div>

        <div className="flex-1 min-w-[160px] flex flex-col gap-1">
          <div className="flex justify-between text-xs text-slate-300">
            <span>Model Parameter Dial</span>
            <span className="font-mono-tech text-cyan-300">{dial}</span>
          </div>
          <input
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
          onClick={() => {
            setScrub(0);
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

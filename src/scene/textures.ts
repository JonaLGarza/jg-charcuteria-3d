import * as THREE from "three";
import { seeded, type Random } from "./random";

type Paint = (ctx: CanvasRenderingContext2D, size: number, rnd: Random) => void;

function canvasTexture(size: number, seed: number, paint: Paint) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d")!, size, seeded(seed));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** An irregular rounded blob: the building block for fat, seeds and pepper. */
function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rnd: Random) {
  const points = 7;
  const at = Array.from({ length: points }, (_, i) => {
    const a = (i / points) * Math.PI * 2;
    const d = r * rnd.range(0.6, 1.2);
    return [x + Math.cos(a) * d, y + Math.sin(a) * d] as const;
  });
  ctx.beginPath();
  at.forEach((p, i) => {
    const q = at[(i + 1) % points];
    const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as const;
    if (i === 0) ctx.moveTo(mid[0], mid[1]);
    else ctx.quadraticCurveTo(p[0], p[1], mid[0], mid[1]);
  });
  const [first, second] = at;
  ctx.quadraticCurveTo(first[0], first[1], (first[0] + second[0]) / 2, (first[1] + second[1]) / 2);
  ctx.fill();
}

function scatter(ctx: CanvasRenderingContext2D, size: number, rnd: Random, count: number, min: number, max: number, colors: string[]) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rnd.next() * colors.length)];
    const a = rnd.range(0, Math.PI * 2);
    const d = Math.sqrt(rnd.next()) * size * 0.46;
    blob(ctx, size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d, size * rnd.range(min, max), rnd);
  }
}

/** A cut slice seen from above. The casing colour fills everything outside the disc. */
const slice = (casing: string, meat: string, paint: Paint): Paint => (ctx, size, rnd) => {
  ctx.fillStyle = casing;
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.475, 0, Math.PI * 2);
  ctx.fillStyle = meat;
  ctx.fill();
  ctx.clip();
  paint(ctx, size, rnd);
  ctx.restore();
};

export const salamiTexture = () =>
  canvasTexture(512, 11, slice("#ead3c4", "#9c2a2b", (ctx, s, r) => {
    scatter(ctx, s, r, 160, 0.01, 0.04, ["#87201f", "#b13a37"]);
    scatter(ctx, s, r, 210, 0.006, 0.021, ["#f6ddd0", "#efc9ba", "#f9e8dd"]);
    scatter(ctx, s, r, 14, 0.006, 0.01, ["#2b1512"]);
  }));

export const chorizoTexture = () =>
  canvasTexture(512, 23, slice("#6e1710", "#c23a1c", (ctx, s, r) => {
    scatter(ctx, s, r, 120, 0.02, 0.06, ["#a92c14", "#d2512a"]);
    scatter(ctx, s, r, 60, 0.012, 0.045, ["#f5cfa8", "#efb98c"]);
  }));

export const mortadellaTexture = () =>
  canvasTexture(512, 37, slice("#e58f8d", "#f3b0ab", (ctx, s, r) => {
    scatter(ctx, s, r, 80, 0.02, 0.05, ["#f0a7a3", "#f6bcb6"]);
    scatter(ctx, s, r, 24, 0.018, 0.036, ["#fff1ea"]);
    scatter(ctx, s, r, 15, 0.012, 0.022, ["#8a9a3c", "#a3ae52"]);
    scatter(ctx, s, r, 18, 0.004, 0.007, ["#3a2420"]);
  }));

export const crackerTexture = () =>
  canvasTexture(512, 41, (ctx, s, r) => {
    ctx.fillStyle = "#d99b52";
    ctx.fillRect(0, 0, s, s);
    scatter(ctx, s, r, 150, 0.02, 0.07, ["#e2ab66", "#e8b876", "#d4954b"]);
    ctx.fillStyle = "#8d5522";
    for (const [ring, n] of [[0, 1], [0.17, 6], [0.33, 12]] as const)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(s / 2 + Math.cos(a) * ring * s, s / 2 + Math.sin(a) * ring * s, s * 0.013, 0, Math.PI * 2);
        ctx.fill();
      }
    scatter(ctx, s, r, 50, 0.004, 0.009, ["#4b2d14", "#f6e3bd"]);
  });

/** Runs along the ribbon (u) from the lean edge (v=0) to the fat edge (v=1). */
export const hamTexture = () =>
  canvasTexture(512, 53, (ctx, s, r) => {
    const g = ctx.createLinearGradient(0, s, 0, 0);
    g.addColorStop(0, "#8c1f2c");
    g.addColorStop(0.55, "#b33a42");
    g.addColorStop(0.78, "#c95a5c");
    g.addColorStop(0.84, "#f7ddd0");
    g.addColorStop(1, "#fbeee4");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.lineCap = "round";
    for (let i = 0; i < 46; i++) {
      ctx.strokeStyle = r.next() > 0.45 ? "rgba(250,214,202,.55)" : "rgba(110,16,30,.4)";
      ctx.lineWidth = r.range(1, 6);
      const y = r.range(s * 0.24, s);
      const x = r.range(-s * 0.2, s);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 60, y - 22, x + 120, y + 22, x + r.range(130, 300), y + r.range(-20, 20));
      ctx.stroke();
    }
  });

export const figTexture = () =>
  canvasTexture(512, 61, (ctx, s, r) => {
    ctx.fillStyle = "#f0dcb4";
    ctx.fillRect(0, 0, s, s);
    const g = ctx.createRadialGradient(s / 2, s * 0.42, s * 0.03, s / 2, s * 0.42, s * 0.42);
    g.addColorStop(0, "#f1b59a");
    g.addColorStop(0.35, "#c33a48");
    g.addColorStop(0.8, "#a3243b");
    g.addColorStop(1, "#f0dcb4");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(s / 2, s * 0.42, s * 0.4, s * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 260; i++) {
      const a = r.range(0, Math.PI * 2);
      const d = r.range(0.08, 0.34) * s;
      ctx.save();
      ctx.translate(s / 2 + Math.cos(a) * d, s * 0.42 + Math.sin(a) * d * 0.95);
      ctx.rotate(a);
      ctx.fillStyle = r.next() > 0.3 ? "#f3cf8e" : "#7c1428";
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.012, s * 0.005, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });

/** Fine streaks along u: almond skin and pulled Oaxaca cheese. */
export const streakTexture = (base: string, dark: string, light: string, seed: number) =>
  canvasTexture(256, seed, (ctx, s, r) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      ctx.strokeStyle = r.next() > 0.5 ? dark : light;
      ctx.globalAlpha = r.range(0.15, 0.5);
      ctx.lineWidth = r.range(1, 4);
      const y = r.range(0, s);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y);
      ctx.stroke();
    }
  });

export const woodTexture = () =>
  canvasTexture(1024, 71, (ctx, s, r) => {
    const planks = 5;
    const tones = ["#6f4127", "#7c4b2d", "#643a22", "#83522f", "#6b3f25"];
    for (let p = 0; p < planks; p++) {
      const top = (p / planks) * s;
      const h = s / planks;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, top, s, h);
      ctx.clip();
      ctx.fillStyle = tones[p];
      ctx.fillRect(0, top, s, h);
      const phase = r.range(0, 6);
      for (let i = 0; i < 46; i++) {
        const y0 = top + r.range(-10, h + 10);
        ctx.strokeStyle = r.next() > 0.35 ? "#3f2212" : "#a8703f";
        ctx.globalAlpha = r.range(0.08, 0.34);
        ctx.lineWidth = r.range(0.8, 4);
        ctx.beginPath();
        for (let x = 0; x <= s; x += 32) {
          const y = y0 + Math.sin(x * 0.006 + phase) * 11 + Math.sin(x * 0.017 + i) * 2;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = "#2f190d";
      ctx.fillRect(0, top, s, 2);
      ctx.restore();
    }
  });

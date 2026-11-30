import { LOOP, RAIN } from '../data/constants';
import type { GameTheme } from '../data/curriculum';
import type { Drop, GameEvent, GameSnapshot } from '../engine/rain-game';
import { drawHouse, moodFor } from './house';
import { ParticlePool } from './particles';

/**
 * Draws the rain game and the fire game from a snapshot of the engine (it holds no game rules).
 * Events from the engine only trigger effects (splashes, sparks); what is on screen always comes
 * from the snapshot. In the fire game the same "water" level is drawn as flames around the house.
 */
export interface RainRendererOptions {
  theme: GameTheme;
  /** No trembling, waves, flicker or splashes (reduced motion). */
  reducedMotion: boolean;
  /** Text shown for a moment after the countdown ("Go!"). */
  goLabel: string;
  /** Text shown when the final rush starts ("Faster!"). */
  surgeLabel: string;
  /** Source of 0..1 numbers for splash shapes. */
  rand: () => number;
}

interface Palette {
  skyTop: string;
  skyBottom: string;
  cloud: string;
  grass: string;
  grassEdge: string;
  dropFill: string;
  dropEdge: string;
  dropLockedEdge: string;
  textTodo: string;
  textDone: string;
  particle: string;
  /** Colour of the water and of its surface line. */
  water: string;
  waterLine: string;
}

const PALETTES: Record<GameTheme, Palette> = {
  rain: {
    skyTop: '#9fd3f5',
    skyBottom: '#e8f6ff',
    cloud: 'rgba(255,255,255,0.8)',
    grass: '#7ccf6a',
    grassEdge: '#4fa63f',
    dropFill: '#bfe6ff',
    dropEdge: '#1b66cc',
    dropLockedEdge: '#ff8a00',
    textTodo: '#0b2a4a',
    textDone: '#0f7a37',
    particle: '#7cc7f5',
    water: 'rgba(46, 125, 220, 0.62)',
    waterLine: 'rgba(255,255,255,0.7)',
  },
  fire: {
    skyTop: '#4a3463',
    skyBottom: '#ffb870',
    cloud: 'rgba(80,60,80,0.65)',
    grass: '#6f9a45',
    grassEdge: '#4a6b2b',
    dropFill: '#ffd36b',
    dropEdge: '#c2410c',
    dropLockedEdge: '#0b3d91',
    textTodo: '#3a1400',
    textDone: '#0a5a26',
    particle: '#ff8a1f',
    // The fire game draws flames instead; these only fill the record.
    water: 'rgba(214, 64, 16, 0.72)',
    waterLine: 'rgba(255,220,90,0.9)',
  },
  storm: {
    skyTop: '#2b3548',
    skyBottom: '#7486a0',
    cloud: 'rgba(36,44,60,0.85)',
    grass: '#4d8a45',
    grassEdge: '#356b2f',
    dropFill: '#cfe3fb',
    dropEdge: '#1f3f78',
    dropLockedEdge: '#ff9d00',
    textTodo: '#0b2a4a',
    textDone: '#0f7a37',
    particle: '#8fc2f0',
    water: 'rgba(24, 70, 150, 0.7)',
    waterLine: 'rgba(210,225,255,0.75)',
  },
};

const FONT_FAMILY = "Nunito, system-ui, 'Segoe UI', Roboto, Arial, sans-serif";
const TITLE_FONT = `'Baloo 2', ${FONT_FAMILY}`;
const GO_SHOW_MS = 700;
const SURGE_SHOW_MS = 1800;
const FLASH_MS = 160;
const FLASH_GAP_MS = { min: 4500, span: 7000 };
/** The shown level follows the real one with this time constant, so it visibly rises and sinks. */
const LEVEL_EASE_MS = 140;

function pillPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  const r = RAIN.radius;
  const left = x - w / 2;
  const right = x + w / 2;
  ctx.beginPath();
  ctx.moveTo(left + r, y - r);
  ctx.lineTo(right - r, y - r);
  ctx.arc(right - r, y, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(left + r, y + r);
  ctx.arc(left + r, y, r, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.closePath();
}

/** A raindrop (or falling fireball): round at the bottom, pointed at the top. */
function dropPath(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const r = RAIN.radius;
  const tip = y - r * 1.7;
  ctx.beginPath();
  ctx.moveTo(x, tip);
  ctx.bezierCurveTo(x + r * 0.15, y - r * 1.1, x + r, y - r * 0.7, x + r, y);
  ctx.arc(x, y, r, 0, Math.PI, false);
  ctx.bezierCurveTo(x - r, y - r * 0.7, x - r * 0.15, y - r * 1.1, x, tip);
  ctx.closePath();
}

export class RainRenderer {
  private readonly particles = new ParticlePool();
  private readonly palette: Palette;
  private background: HTMLCanvasElement | null = null;
  private backgroundScale = 0;
  private timeMs = 0;
  private surfaceY: number = RAIN.groundY;
  /** The water (or fire) level as drawn, easing towards the real one. */
  private shownLevel = 0;
  /** Time left to show the "Faster!" message. */
  private surgeMsLeft = 0;
  /** Thunderstorm only: time left in the current flash, and until the next one. */
  private flashMsLeft = 0;
  private nextFlashMs = 2500;
  private boltX = 640;

  constructor(private readonly options: RainRendererOptions) {
    this.palette = PALETTES[options.theme];
  }

  /** Rebuilds the cached sky and grass for a new buffer scale. Call after every canvas resize. */
  resize(scale: number): void {
    if (scale === this.backgroundScale && this.background) return;
    const layer = document.createElement('canvas');
    layer.width = Math.round(RAIN.width * scale);
    layer.height = Math.round(RAIN.canvasHeight * scale);
    const ctx = layer.getContext('2d');
    if (ctx) {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      this.paintBackground(ctx);
    }
    this.background = layer;
    this.backgroundScale = scale;
  }

  private paintBackground(ctx: CanvasRenderingContext2D): void {
    const p = this.palette;
    const sky = ctx.createLinearGradient(0, 0, 0, RAIN.groundY);
    sky.addColorStop(0, p.skyTop);
    sky.addColorStop(1, p.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, RAIN.width, RAIN.canvasHeight);

    // Soft clouds (dark smoke in the fire game).
    ctx.fillStyle = p.cloud;
    for (const [cx, cy, s] of [
      [180, 70, 1],
      [520, 40, 0.8],
      [880, 85, 1.1],
      [1140, 45, 0.7],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70 * s, 24 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 40 * s, cy - 14 * s, 44 * s, 26 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 38 * s, cy - 8 * s, 40 * s, 22 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grass and a darker edge where the house stands.
    ctx.fillStyle = p.grass;
    ctx.fillRect(0, RAIN.groundY, RAIN.width, RAIN.canvasHeight - RAIN.groundY);
    ctx.fillStyle = p.grassEdge;
    ctx.fillRect(0, RAIN.groundY, RAIN.width, 5);
  }

  /** Hooks the engine's events up to splashes and sparks. */
  onEvent(event: GameEvent): void {
    if (event.type === 'surge') {
      this.surgeMsLeft = SURGE_SHOW_MS;
      this.startFlash();
    }
    if (this.options.reducedMotion) return;
    if (event.type === 'correct' && event.popped) {
      this.particles.burst(event.x, event.y, 10, 0, this.options.rand);
    } else if (event.type === 'miss') {
      this.particles.burst(event.x, this.surfaceY, 12, 1, this.options.rand);
    }
  }

  /** A flash of lightning at a random place along the top of the sky (thunderstorm only). */
  private startFlash(): void {
    if (this.options.theme !== 'storm' || this.options.reducedMotion) return;
    this.flashMsLeft = FLASH_MS;
    this.boltX = 160 + this.options.rand() * (RAIN.width - 320);
  }

  private drawLightning(ctx: CanvasRenderingContext2D): void {
    const left = this.flashMsLeft / FLASH_MS;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.3 * left).toFixed(3) + ')';
    ctx.fillRect(0, 0, RAIN.width, RAIN.canvasHeight);
    ctx.strokeStyle = 'rgba(255, 244, 170, ' + left.toFixed(3) + ')';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    let x = this.boltX;
    ctx.moveTo(x, 0);
    for (let i = 1; i <= 6; i++) {
      x += (i % 2 === 0 ? 1 : -1) * (28 + 6 * i);
      ctx.lineTo(x, i * 48);
    }
    ctx.stroke();
  }

  reset(): void {
    this.particles.clear();
    this.timeMs = 0;
    this.shownLevel = 0;
    this.surgeMsLeft = 0;
    this.flashMsLeft = 0;
    this.nextFlashMs = 2500;
  }

  /**
   * `alpha` is how far we are into the next simulation step (0..1); drops are drawn that much
   * further down so motion stays smooth when the screen refreshes faster than 60 Hz.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    snap: GameSnapshot,
    alpha: number,
    frameMs: number,
    scale: number,
  ): void {
    this.timeMs += frameMs;
    this.surgeMsLeft = Math.max(0, this.surgeMsLeft - frameMs);
    this.flashMsLeft = Math.max(0, this.flashMsLeft - frameMs);
    if (this.options.theme === 'storm' && snap.phase === 'playing') {
      this.nextFlashMs -= frameMs;
      if (this.nextFlashMs <= 0) {
        this.startFlash();
        this.nextFlashMs = FLASH_GAP_MS.min + this.options.rand() * FLASH_GAP_MS.span;
      }
    }
    this.surfaceY = snap.surfaceY;
    const reduced = this.options.reducedMotion;
    this.easeLevel(snap.water, frameMs);

    if (this.background) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.background, 0, 0);
      ctx.restore();
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }

    drawHouse(ctx, moodFor(snap.water), this.timeMs, reduced);
    if (this.options.theme === 'fire') this.drawFire(ctx);
    else this.drawWater(ctx);

    const lead = snap.fallSpeed * alpha * (LOOP.stepMs / 1000);
    for (const drop of snap.drops) this.drawDrop(ctx, drop, drop.y + lead);

    if (!reduced) {
      this.particles.update(frameMs);
      this.particles.draw(ctx, this.palette.particle);
    }
    if (this.flashMsLeft > 0) this.drawLightning(ctx);
    this.drawOverlay(ctx, snap);
  }

  /** Moves the drawn level towards the real one; a drop of water sinks and rises, it does not jump. */
  private easeLevel(target: number, frameMs: number): void {
    if (this.options.reducedMotion || frameMs <= 0) {
      if (this.options.reducedMotion) this.shownLevel = target;
      return;
    }
    this.shownLevel += (target - this.shownLevel) * (1 - Math.exp(-frameMs / LEVEL_EASE_MS));
    if (Math.abs(target - this.shownLevel) < 0.05) this.shownLevel = target;
  }

  private shownSurface(): number {
    return RAIN.groundY - (this.shownLevel / 100) * RAIN.waterMaxPx;
  }

  private drawWater(ctx: CanvasRenderingContext2D): void {
    if (this.shownLevel <= 0) return;
    const top = this.shownSurface();
    const bottom = RAIN.canvasHeight;
    ctx.fillStyle = this.palette.water;
    ctx.beginPath();
    ctx.moveTo(0, bottom);
    const wave = this.options.reducedMotion ? 0 : 3;
    for (let x = 0; x <= RAIN.width; x += 20) {
      ctx.lineTo(x, top + Math.sin(x * 0.02 + this.timeMs * 0.003) * wave);
    }
    ctx.lineTo(RAIN.width, bottom);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = this.palette.waterLine;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= RAIN.width; x += 20) {
      const y = top + Math.sin(x * 0.02 + this.timeMs * 0.003) * wave;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  /** Flames along the ground and climbing the house as the level rises. */
  private drawFire(ctx: CanvasRenderingContext2D): void {
    if (this.shownLevel <= 0) return;
    const top = this.shownSurface();
    const bottom = RAIN.canvasHeight;
    const flicker = this.options.reducedMotion ? 0 : this.timeMs * 0.007;
    // Tall flames when the fire is big, small licks when it is just starting.
    const height = 16 + this.shownLevel * 0.28;

    // The body of the fire is see-through, like the water, so the house shows behind it.
    ctx.fillStyle = 'rgba(214, 64, 16, 0.72)';
    ctx.fillRect(0, top, RAIN.width, bottom - top);

    // Flames: three layers of tongues standing on the body, the smallest and brightest in front.
    const layer = (colour: string, scale: number, phase: number): void => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(0, top + 4);
      for (let x = 0; x <= RAIN.width; x += 14) {
        const wobble = 0.5 + 0.5 * Math.sin(x * 0.05 + flicker + phase + Math.sin(x * 0.013) * 2);
        const tongue = (x % 56 < 28 ? 1 : 0.55) * wobble;
        ctx.lineTo(x, top - height * scale * tongue);
      }
      ctx.lineTo(RAIN.width, top + 4);
      ctx.closePath();
      ctx.fill();
    };
    layer('rgba(220, 60, 15, 0.92)', 1, 0);
    layer('rgba(255, 140, 20, 0.92)', 0.75, 1.7);
    layer('rgba(255, 220, 90, 0.95)', 0.4, 3.1);
  }

  private drawDrop(ctx: CanvasRenderingContext2D, drop: Drop, y: number): void {
    const p = this.palette;
    const x = drop.x;
    const isPill = drop.width > RAIN.pillMinWidth || drop.text.length > 1;
    if (isPill) pillPath(ctx, x, y, drop.width);
    else dropPath(ctx, x, y);
    ctx.fillStyle = p.dropFill;
    ctx.fill();
    ctx.lineWidth = drop.locked ? 6 : 3;
    ctx.strokeStyle = drop.locked ? p.dropLockedEdge : p.dropEdge;
    ctx.stroke();

    // A little shine.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // On a long word the shine sits on its left end, clear of the letters.
    const shineX = isPill ? x - drop.width / 2 + RAIN.radius : x - 12;
    ctx.arc(shineX, y + 2, RAIN.radius * 0.62, Math.PI * 0.95, Math.PI * 1.35);
    ctx.stroke();

    ctx.font = `800 40px ${FONT_FAMILY}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    // Typed letters turn green; the rest stay dark. Measured so the word stays centred.
    const done = drop.text.slice(0, drop.typedCount);
    const rest = drop.text.slice(drop.typedCount);
    const doneW = ctx.measureText(done).width;
    const total = doneW + ctx.measureText(rest).width;
    const startX = x - total / 2;
    const textY = y + (isPill ? 2 : 6);
    ctx.fillStyle = p.textDone;
    ctx.fillText(done, startX, textY);
    ctx.fillStyle = p.textTodo;
    ctx.fillText(rest, startX + doneW, textY);
  }

  private drawOverlay(ctx: CanvasRenderingContext2D, snap: GameSnapshot): void {
    if (snap.phase === 'countdown' && snap.countdownN > 0) {
      const into = 1 - (snap.countdownMs - (snap.countdownN - 1) * 1000) / 1000;
      const grow = this.options.reducedMotion ? 1 : 1 + 0.25 * (1 - into);
      this.centreText(ctx, String(snap.countdownN), 170 * grow, 1);
    } else if (snap.phase === 'playing' && snap.activeMs < GO_SHOW_MS) {
      this.centreText(ctx, this.options.goLabel, 130, 1 - snap.activeMs / GO_SHOW_MS);
    }
    if (this.surgeMsLeft > 0) {
      const shown = this.surgeMsLeft / SURGE_SHOW_MS;
      // Hold at full strength, then fade out over the last third.
      const beat = this.options.reducedMotion ? 1 : 1 + 0.08 * Math.sin(this.timeMs * 0.02);
      this.centreText(ctx, this.options.surgeLabel, 110 * beat, Math.min(1, shown * 3), '#d9480f');
    }
  }

  private centreText(
    ctx: CanvasRenderingContext2D,
    text: string,
    size: number,
    alpha: number,
    colour = '#1b66cc',
  ): void {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = `800 ${Math.round(size)}px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineJoin = 'round';
    ctx.strokeText(text, RAIN.width / 2, 130);
    ctx.fillStyle = colour;
    ctx.fillText(text, RAIN.width / 2, 130);
    ctx.restore();
  }
}

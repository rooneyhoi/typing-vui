/**
 * Splash droplets. A fixed pool (ARCHITECTURE.md section 13: at most 60), reused forever, so the
 * frame loop never allocates. When the pool is full, new splashes simply make fewer droplets.
 */
export const MAX_PARTICLES = 60;

interface Particle {
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

const GRAVITY = 900; // px per second squared

export class ParticlePool {
  private readonly items: Particle[] = [];
  private cursor = 0;

  constructor() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.items.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 1 });
    }
  }

  get aliveCount(): number {
    let n = 0;
    for (const p of this.items) if (p.alive) n += 1;
    return n;
  }

  /**
   * A fan of droplets from (x, y). `upward` = 1 sends them up and out (a splash on the water);
   * 0 sends them in every direction (a drop that popped). `rand` keeps the effect free of
   * Math.random: it only needs to look random, so the app passes a cheap generator.
   */
  burst(x: number, y: number, count: number, upward: number, rand: () => number): void {
    let made = 0;
    for (let step = 0; step < MAX_PARTICLES && made < count; step++) {
      const p = this.items[(this.cursor + step) % MAX_PARTICLES] as Particle;
      if (p.alive) continue;
      const angle = upward > 0 ? -Math.PI * (0.15 + 0.7 * rand()) : Math.PI * 2 * rand();
      const speed = 120 + 220 * rand();
      p.alive = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.maxLife = p.life = 0.45 + 0.35 * rand();
      p.size = 3 + 4 * rand();
      made += 1;
    }
    this.cursor = (this.cursor + made) % MAX_PARTICLES;
  }

  update(dtMs: number): void {
    const dt = dtMs / 1000;
    for (const p of this.items) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D, colour: string): void {
    ctx.fillStyle = colour;
    for (const p of this.items) {
      if (!p.alive) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  clear(): void {
    for (const p of this.items) p.alive = false;
  }
}

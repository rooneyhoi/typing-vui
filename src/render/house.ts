import { RAIN } from '../data/constants';

/**
 * The house the player is protecting. Its face shows how worried it is about the water:
 * happy up to 30%, worried up to 70%, scared above (SPEC.md section 12). Drawn from plain shapes.
 */
export type Mood = 'happy' | 'worried' | 'scared';

export function moodFor(water: number): Mood {
  if (water < 30) return 'happy';
  if (water < 70) return 'worried';
  return 'scared';
}

const CENTRE_X = RAIN.width / 2;
const BODY_W = 300;
const BODY_H = 120;
const ROOF_H = RAIN.houseHeight - BODY_H; // 70

const BODY = '#ffd9a0';
const BODY_EDGE = '#a8641c';
const ROOF = '#d9534f';
const ROOF_EDGE = '#8c2a26';
const GLASS = '#ffffff';
const INK = '#2b1b0e';

/** `time` (ms) drives a tiny trembling when scared; pass reduced = true to keep it still. */
export function drawHouse(
  ctx: CanvasRenderingContext2D,
  mood: Mood,
  time: number,
  reduced: boolean,
): void {
  const ground = RAIN.groundY;
  const left = CENTRE_X - BODY_W / 2;
  const top = ground - BODY_H;
  const shake = mood === 'scared' && !reduced ? Math.sin(time / 45) * 2 : 0;

  ctx.save();
  ctx.translate(shake, 0);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;

  // Chimney first, so the roof overlaps it.
  ctx.fillStyle = '#b5651d';
  ctx.strokeStyle = BODY_EDGE;
  ctx.fillRect(CENTRE_X + 70, top - ROOF_H + 12, 36, 52);
  ctx.strokeRect(CENTRE_X + 70, top - ROOF_H + 12, 36, 52);

  // Walls.
  ctx.fillStyle = BODY;
  ctx.fillRect(left, top, BODY_W, BODY_H);
  ctx.strokeRect(left, top, BODY_W, BODY_H);

  // Roof.
  ctx.fillStyle = ROOF;
  ctx.strokeStyle = ROOF_EDGE;
  ctx.beginPath();
  ctx.moveTo(left - 22, top + 2);
  ctx.lineTo(CENTRE_X, top - ROOF_H);
  ctx.lineTo(left + BODY_W + 22, top + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eyes: two round windows.
  const eyeY = top + 36;
  for (const dx of [-62, 62]) {
    const x = CENTRE_X + dx;
    ctx.fillStyle = GLASS;
    ctx.strokeStyle = BODY_EDGE;
    ctx.beginPath();
    ctx.arc(x, eyeY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // The pupil looks up at the sky when happy and down at the water otherwise.
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x, eyeY + (mood === 'happy' ? -4 : 5), mood === 'scared' ? 6 : 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyebrows slant up in the middle when worried or scared.
  if (mood !== 'happy') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const x = CENTRE_X + side * 62;
      ctx.beginPath();
      ctx.moveTo(x - side * 22, eyeY - 38);
      ctx.lineTo(x + side * 22, eyeY - 30 - (mood === 'scared' ? 6 : 0));
      ctx.stroke();
    }
  }

  // Mouth.
  const mouthY = top + 88;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'happy') {
    ctx.arc(CENTRE_X, mouthY - 10, 26, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (mood === 'worried') {
    ctx.moveTo(CENTRE_X - 24, mouthY + 4);
    ctx.quadraticCurveTo(CENTRE_X - 12, mouthY - 6, CENTRE_X, mouthY + 4);
    ctx.quadraticCurveTo(CENTRE_X + 12, mouthY + 14, CENTRE_X + 24, mouthY + 4);
    ctx.stroke();
  } else {
    ctx.ellipse(CENTRE_X, mouthY + 2, 15, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // A drop of sweat on the forehead when not happy.
  if (mood !== 'happy') {
    ctx.fillStyle = '#7cc7f5';
    ctx.strokeStyle = '#1b66cc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CENTRE_X + 118, top + 10);
    ctx.quadraticCurveTo(CENTRE_X + 132, top + 32, CENTRE_X + 118, top + 36);
    ctx.quadraticCurveTo(CENTRE_X + 104, top + 32, CENTRE_X + 118, top + 10);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

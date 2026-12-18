/**
 * Live2D-inspired 2.5D layered character rig renderer.
 * Features:
 *  - 2.5D head-turn parallax (yaw / pitch / roll) with far-eye foreshortening & chin shadow
 *  - Multi-layer painterly anime/editorial shading (soft warm ink, gradients, hair angel-ring sheen)
 *  - Spring-physics delayed hair & bangs sway
 *  - 6-shape audio-driven Live2D vowel visemes (C, A, I, U, E, O)
 *  - Curved lash-bend blinks, subtle eye gaze saccades, breathing & animated gesture hands
 *  - 4 gender-accurate characters: lea, samir, examiner_f (Prüferin), examiner_m (Prüfer)
 */

const PROFILES = {
  lea: {
    gender: 'f',
    ink: '#3a2723',
    skinTop: '#fde2ce',
    skinMid: '#f6cbb0',
    skinShadow: '#dfa483',
    blush: 'rgba(235, 118, 108, 0.30)',
    hairDark: '#4e2c20',
    hairBase: '#724231',
    hairLight: '#9e6248',
    hairRim: '#d9a47e',
    irisTop: '#5e3d24',
    irisBot: '#c48f48',
    lipColor: '#cf746e',
    outfitMain: '#cf6b3d',
    outfitDark: '#9c4824',
    outfitInner: '#fdf6ea',
    outfitAccent: '#ebc06b',
    glasses: false,
    hairStyle: 'ponytail',
    earrings: true,
    tie: false,
    stubble: false,
  },
  samir: {
    gender: 'm',
    ink: '#242022',
    skinTop: '#ecc19c',
    skinMid: '#dfad84',
    skinShadow: '#bc845d',
    blush: 'rgba(205, 112, 92, 0.14)',
    hairDark: '#19171a',
    hairBase: '#2a272c',
    hairLight: '#49454e',
    hairRim: '#757482',
    irisTop: '#1f1b1a',
    irisBot: '#59473c',
    lipColor: '#b37563',
    outfitMain: '#28665e',
    outfitDark: '#194540',
    outfitInner: '#f7f5ef',
    outfitAccent: '#e2b65a',
    glasses: false,
    hairStyle: 'wavy_short',
    earrings: false,
    tie: false,
    stubble: true,
  },
  examiner_f: {
    gender: 'f',
    ink: '#2e2528',
    skinTop: '#fbe0cc',
    skinMid: '#f2c7ac',
    skinShadow: '#d89e7f',
    blush: 'rgba(224, 120, 112, 0.24)',
    hairDark: '#472826',
    hairBase: '#6b3b36',
    hairLight: '#96594e',
    hairRim: '#cfa088',
    irisTop: '#2f453b',
    irisBot: '#6fa088',
    lipColor: '#be6468',
    outfitMain: '#2f4d57',
    outfitDark: '#1d343c',
    outfitInner: '#faf6ef',
    outfitAccent: '#d9b578',
    glasses: true,
    hairStyle: 'bob',
    earrings: true,
    tie: false,
    stubble: false,
  },
  examiner_m: {
    gender: 'm',
    ink: '#232830',
    skinTop: '#f5d4bc',
    skinMid: '#e8be9f',
    skinShadow: '#c79373',
    blush: 'rgba(205, 112, 102, 0.12)',
    hairDark: '#464d57',
    hairBase: '#69727e',
    hairLight: '#98a1ad',
    hairRim: '#c9d2dc',
    irisTop: '#233447',
    irisBot: '#5b81a3',
    lipColor: '#b57b6e',
    outfitMain: '#26384d',
    outfitDark: '#162333',
    outfitInner: '#f7f9fc',
    outfitAccent: '#993440',
    glasses: true,
    hairStyle: 'sidepart',
    earrings: false,
    tie: true,
    stubble: false,
  },
};

function blinkAmount(t, seed) {
  const period = 3.5 + (seed % 3) * 0.65;
  const phase = (t + seed * 1.17) % period;
  if (phase > period - 0.17) {
    const u = (phase - (period - 0.17)) / 0.17;
    return Math.sin(u * Math.PI);
  }
  const dbl = (t + seed * 2.4) % 13.4;
  if (dbl > 13.22) {
    return Math.sin(((dbl - 13.22) / 0.18) * Math.PI);
  }
  return 0;
}

function drawLayeredEye(ctx, { x, y, scaleX, blink, gazeX, gazeY, p, isFemale }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleX, 1);

  const w = isFemale ? 18 : 16;
  const maxH = isFemale ? 16 : 13;

  if (blink > 0.72) {
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = isFemale ? 4.2 : 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-w, 2);
    ctx.quadraticCurveTo(0, 10, w, 2);
    ctx.stroke();
    if (isFemale) {
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(w - 2, 3);
      ctx.lineTo(w + 5, 0);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const h = Math.max(2.5, maxH * (1 - blink * 0.82));

  ctx.strokeStyle = p.skinShadow;
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w * 0.85, -h - 4);
  ctx.quadraticCurveTo(0, -h - 8, w * 0.85, -h - 3);
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-w, 1);
  ctx.quadraticCurveTo(0, -h * 1.15, w, 1);
  ctx.quadraticCurveTo(0, h * 0.95, -w, 1);
  ctx.closePath();
  ctx.fillStyle = '#fffdf9';
  ctx.fill();
  ctx.clip();

  const sclGrad = ctx.createLinearGradient(0, -h, 0, h * 0.4);
  sclGrad.addColorStop(0, 'rgba(130, 118, 138, 0.25)');
  sclGrad.addColorStop(1, 'rgba(130, 118, 138, 0)');
  ctx.fillStyle = sclGrad;
  ctx.fillRect(-w - 2, -h - 2, (w + 2) * 2, h * 1.4);

  const ix = gazeX * 5.2;
  const iy = gazeY * 3.0 + 0.5;
  const ir = isFemale ? 10.5 : 8.8;
  const irisGrad = ctx.createLinearGradient(ix, iy - ir, ix, iy + ir);
  irisGrad.addColorStop(0, p.irisTop);
  irisGrad.addColorStop(0.65, p.irisBot);
  irisGrad.addColorStop(1, '#f4d9a6');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.ellipse(ix, iy, ir, ir * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = p.irisTop;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#191418';
  ctx.beginPath();
  ctx.ellipse(ix, iy, ir * 0.46, ir * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 245, 220, 0.38)';
  ctx.beginPath();
  ctx.ellipse(ix, iy + ir * 0.52, ir * 0.55, ir * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ix + 3.8, iy - 4.0, isFemale ? 3.3 : 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ix - 3.6, iy + 3.2, isFemale ? 1.7 : 1.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  ctx.strokeStyle = p.ink;
  ctx.lineWidth = isFemale ? 4.4 : 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w - 1, 1);
  ctx.quadraticCurveTo(0, -h * 1.18, w + 1, 1);
  ctx.stroke();

  if (isFemale) {
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w + 5, -3.5);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(58, 39, 35, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-w * 0.65, h * 0.72);
  ctx.quadraticCurveTo(0, h * 0.92, w * 0.65, h * 0.72);
  ctx.stroke();

  ctx.restore();
}

function drawVisemeMouth(ctx, { x, y, open, viseme, p, isFemale }) {
  ctx.save();
  ctx.translate(x, y);

  if (open < 0.07 || viseme === 'C') {
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, -0.5);
    ctx.quadraticCurveTo(0, 7.5, 16, -0.5);
    ctx.stroke();
    ctx.strokeStyle = p.lipColor;
    ctx.globalAlpha = isFemale ? 0.55 : 0.25;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-9, 6.2);
    ctx.quadraticCurveTo(0, 9.5, 9, 6.2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  let rx = 14, ry = 8;
  switch (viseme) {
    case 'A': rx = 15 + open * 5; ry = 8 + open * 12; break;
    case 'E': rx = 19 + open * 5; ry = 5 + open * 7; break;
    case 'I': rx = 19 + open * 4; ry = 3.5 + open * 4.5; break;
    case 'O': rx = 10 + open * 4; ry = 8 + open * 10; break;
    case 'U': rx = 7.5 + open * 3; ry = 6 + open * 6.5; break;
    default:  rx = 14 + open * 4; ry = 6 + open * 9; break;
  }

  ctx.beginPath();
  if (viseme === 'O' || viseme === 'U') {
    ctx.ellipse(0, ry * 0.2, rx, ry, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(-rx, -1);
    ctx.quadraticCurveTo(0, -ry * 0.45, rx, -1);
    ctx.quadraticCurveTo(rx * 0.72, ry * 1.15, 0, ry * 1.2);
    ctx.quadraticCurveTo(-rx * 0.72, ry * 1.15, -rx, -1);
    ctx.closePath();
  }

  const cavGrad = ctx.createLinearGradient(0, -ry, 0, ry * 1.2);
  cavGrad.addColorStop(0, '#5a1e26');
  cavGrad.addColorStop(1, '#8c343e');
  ctx.fillStyle = cavGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  if (ry > 5.5 && viseme !== 'U') {
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.roundRect(-rx * 0.85, -ry * 0.55, rx * 1.7, ry * 0.62, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#d96c75';
  ctx.beginPath();
  ctx.ellipse(0, ry * 1.05, rx * 0.7, ry * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  if (isFemale) {
    ctx.strokeStyle = p.lipColor;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.6, ry * 1.22);
    ctx.quadraticCurveTo(0, ry * 1.48, rx * 0.6, ry * 1.22);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawCharacter(ctx, {
  role = 'lea',
  cx = 320,
  cy = 440,
  scale = 1.0,
  facing = 1,
  t = 0,
  speaking = false,
  mouthOpen = 0,
  viseme = 'C',
  dimmed = false,
}) {
  const p = PROFILES[role] || PROFILES.lea;
  const isFemale = p.gender === 'f';
  const seed = role === 'lea' ? 1 : role === 'samir' ? 2 : role === 'examiner_f' ? 3 : 4;

  const breath = Math.sin(t * 2.0 + seed) * 2.6;
  const yawBase = facing * 0.16;
  const yawAnim = speaking
    ? Math.sin(t * 2.1 + seed) * 0.09 * (0.45 + mouthOpen)
    : Math.sin(t * 0.85 + seed) * 0.04;
  const yaw = yawBase + yawAnim;
  const pitch = speaking
    ? Math.sin(t * 4.4 + seed) * 0.055 * (0.3 + mouthOpen)
    : Math.sin(t * 1.1 + seed) * 0.025;
  const roll = speaking
    ? Math.sin(t * 2.6 + seed * 1.7) * 0.045 * (0.35 + mouthOpen)
    : Math.sin(t * 0.9 + seed) * 0.018;

  const tLag = t - 0.14;
  const hairSway = Math.sin(tLag * 2.4 + seed) * (speaking ? 6.5 : 2.8) + roll * 38;
  const blink = blinkAmount(t, seed);

  const gazeX = facing * 0.35 + Math.sin(t * 0.9 + seed * 2) * 0.18;
  const gazeY = Math.cos(t * 0.7 + seed) * 0.12 - pitch * 1.4;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  if (dimmed) ctx.globalAlpha = 0.88;

  ctx.save();
  ctx.translate(0, breath);

  ctx.fillStyle = 'rgba(20, 22, 28, 0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 178, 148, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  const shW = isFemale ? 116 : 134;
  const outGrad = ctx.createLinearGradient(-shW, 56, shW, 195);
  outGrad.addColorStop(0, p.outfitMain);
  outGrad.addColorStop(0.75, p.outfitMain);
  outGrad.addColorStop(1, p.outfitDark);
  ctx.fillStyle = outGrad;
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-shW - 14, 195);
  ctx.quadraticCurveTo(-shW - 10, 88, -shW * 0.64, 62);
  ctx.lineTo(shW * 0.64, 62);
  ctx.quadraticCurveTo(shW + 10, 88, shW + 14, 195);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.outfitInner;
  ctx.beginPath();
  ctx.moveTo(-36 + yaw * 14, 58);
  ctx.lineTo(yaw * 14, 134);
  ctx.lineTo(36 + yaw * 14, 58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (p.tie) {
    ctx.fillStyle = p.outfitAccent;
    ctx.beginPath();
    ctx.moveTo(-9 + yaw * 14, 72);
    ctx.lineTo(9 + yaw * 14, 72);
    ctx.lineTo(13 + yaw * 14, 165);
    ctx.lineTo(yaw * 14, 184);
    ctx.lineTo(-13 + yaw * 14, 165);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = p.outfitDark;
  ctx.beginPath();
  ctx.moveTo(-38 + yaw * 14, 58);
  ctx.lineTo(-56 + yaw * 14, 88);
  ctx.lineTo(-16 + yaw * 14, 136);
  ctx.lineTo(-30 + yaw * 14, 70);
  ctx.closePath();
  ctx.moveTo(38 + yaw * 14, 58);
  ctx.lineTo(56 + yaw * 14, 88);
  ctx.lineTo(16 + yaw * 14, 136);
  ctx.lineTo(30 + yaw * 14, 70);
  ctx.closePath();
  ctx.fill();

  const neckW = isFemale ? 20 : 25;
  ctx.fillStyle = p.skinMid;
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.roundRect(-neckW + yaw * 6, 10, neckW * 2, 62, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.skinShadow;
  ctx.beginPath();
  ctx.ellipse(yaw * 8, 28 + pitch * 26, neckW * 0.92, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(yaw * 18, -54 + pitch * 22);
  ctx.rotate(roll);

  // Back hair layer
  ctx.save();
  ctx.translate(-yaw * 22 + hairSway * 0.45, -pitch * 10);
  const backHairGrad = ctx.createLinearGradient(0, -100, 0, 90);
  backHairGrad.addColorStop(0, p.hairBase);
  backHairGrad.addColorStop(1, p.hairDark);
  ctx.fillStyle = backHairGrad;
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 3.2;

  if (p.hairStyle === 'ponytail') {
    const px = -facing * 64;
    ctx.beginPath();
    ctx.moveTo(px, -60);
    ctx.bezierCurveTo(px - facing * 48 + hairSway, -42, px - facing * 56 + hairSway * 1.4, 38, px - facing * 22 + hairSway * 1.6, 86);
    ctx.bezierCurveTo(px + facing * 14 + hairSway, 52, px + facing * 18, -10, px + facing * 10, -54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.outfitAccent;
    ctx.beginPath();
    ctx.ellipse(px + facing * 10, -54, 12, 16, -0.35 * facing, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (p.hairStyle === 'bob') {
    ctx.beginPath();
    ctx.moveTo(-84, -22);
    ctx.bezierCurveTo(-96, 26, -86 + hairSway * 0.4, 72, -52 + hairSway * 0.4, 82);
    ctx.lineTo(52 + hairSway * 0.4, 82);
    ctx.bezierCurveTo(86 + hairSway * 0.4, 72, 96, 26, 84, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Ears
  for (const side of [-1, 1]) {
    const ex = side * 72 - yaw * 14;
    const earScale = 1 - side * yaw * 0.45;
    ctx.save();
    ctx.translate(ex, 6);
    ctx.scale(Math.max(0.55, earScale), 1);
    ctx.fillStyle = p.skinMid;
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 18, side * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (p.earrings) {
      ctx.fillStyle = p.outfitAccent;
      ctx.beginPath();
      ctx.arc(0, 17, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Face contour
  const faceGrad = ctx.createLinearGradient(0, -90, 0, 86);
  faceGrad.addColorStop(0, p.skinTop);
  faceGrad.addColorStop(0.65, p.skinMid);
  faceGrad.addColorStop(1, p.skinShadow);
  ctx.fillStyle = faceGrad;
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 3.2;

  const chinX = yaw * 18;
  const jawY = isFemale ? 84 : 88;
  ctx.beginPath();
  ctx.moveTo(-72, -16);
  ctx.bezierCurveTo(-74, -84, 74, -84, 72, -16);
  ctx.bezierCurveTo(72, 42, 44 + chinX * 0.6, jawY - 8, chinX, jawY);
  ctx.bezierCurveTo(-44 + chinX * 0.6, jawY - 8, -72, 42, -72, -16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = p.skinShadow;
  ctx.globalAlpha = 0.26;
  ctx.beginPath();
  ctx.ellipse(-52 * facing, 20, 42, 84, 0, 0, Math.PI * 2);
  ctx.fill();
  if (p.stubble) {
    ctx.fillStyle = 'rgba(34, 26, 24, 0.11)';
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.ellipse(chinX, 58, 56, 38, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const featX = yaw * 46;
  const featY = pitch * 28;
  for (const side of [-1, 1]) {
    const bx = featX + side * 38;
    const by = featY + 18;
    const bg = ctx.createRadialGradient(bx, by, 2, bx, by, 18);
    bg.addColorStop(0, p.blush);
    bg.addColorStop(1, 'rgba(235, 118, 108, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(bx, by, 19, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const eyeY = featY - 8;
  const leftScaleX = Math.max(0.76, 1 + yaw * 0.45);
  const rightScaleX = Math.max(0.76, 1 - yaw * 0.45);
  drawLayeredEye(ctx, { x: featX - 30, y: eyeY, scaleX: leftScaleX, blink, gazeX, gazeY, p, isFemale });
  drawLayeredEye(ctx, { x: featX + 30, y: eyeY, scaleX: rightScaleX, blink, gazeX, gazeY, p, isFemale });

  if (p.glasses) {
    ctx.save();
    ctx.strokeStyle = role === 'examiner_f' ? '#5c3c2e' : '#2c3540';
    ctx.lineWidth = 3.0;
    for (const [gx, gs] of [[featX - 30, leftScaleX], [featX + 30, rightScaleX]]) {
      const gw = 22 * gs;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.roundRect(gx - gw, eyeY - 17, gw * 2, 32, 9);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(featX - 8, eyeY - 3);
    ctx.lineTo(featX + 8, eyeY - 3);
    ctx.stroke();
    ctx.restore();
  }

  const browLift = speaking ? mouthOpen * 5.0 : 0;
  ctx.strokeStyle = p.hairDark;
  ctx.lineWidth = isFemale ? 3.4 : 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(featX - 44, eyeY - 24 - browLift);
  ctx.quadraticCurveTo(featX - 30, eyeY - 30 - browLift, featX - 16, eyeY - 25 - browLift);
  ctx.moveTo(featX + 16, eyeY - 25 - browLift);
  ctx.quadraticCurveTo(featX + 30, eyeY - 30 - browLift, featX + 44, eyeY - 24 - browLift);
  ctx.stroke();

  const nx = featX * 1.12;
  ctx.fillStyle = p.skinShadow;
  ctx.beginPath();
  ctx.ellipse(nx - facing * 2, featY + 14, 4.5, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(nx, featY + 2);
  ctx.quadraticCurveTo(nx + facing * 6, featY + 12, nx + facing * 1, featY + 16);
  ctx.stroke();

  drawVisemeMouth(ctx, {
    x: featX * 1.05,
    y: featY + 40,
    open: speaking ? mouthOpen : 0,
    viseme: speaking ? viseme : 'C',
    p,
    isFemale,
  });

  // Front hair & bangs
  ctx.save();
  ctx.translate(yaw * 10 + hairSway * 0.25, 0);

  ctx.fillStyle = 'rgba(85, 50, 42, 0.14)';
  ctx.beginPath();
  ctx.ellipse(0, -44, 66, 22, 0, 0, Math.PI);
  ctx.fill();

  const hairGrad = ctx.createLinearGradient(0, -106, 0, 12);
  hairGrad.addColorStop(0, p.hairLight);
  hairGrad.addColorStop(0.5, p.hairBase);
  hairGrad.addColorStop(1, p.hairDark);
  ctx.fillStyle = hairGrad;
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 3.2;

  ctx.beginPath();
  if (p.hairStyle === 'ponytail' || p.hairStyle === 'bob') {
    ctx.moveTo(-78, 12);
    ctx.bezierCurveTo(-88, -62, -46, -104, 0, -104);
    ctx.bezierCurveTo(48, -104, 88, -62, 78, 12);
    ctx.quadraticCurveTo(72, -16, 56, -42);
    ctx.quadraticCurveTo(38, -22, 22, -46);
    ctx.quadraticCurveTo(4, -20, -14, -44);
    ctx.quadraticCurveTo(-34, -20, -54, -42);
    ctx.quadraticCurveTo(-72, -16, -78, 12);
  } else if (p.hairStyle === 'wavy_short') {
    ctx.moveTo(-75, -10);
    ctx.bezierCurveTo(-84, -74, -44, -108, 4, -108);
    ctx.bezierCurveTo(52, -108, 86, -72, 75, -10);
    ctx.quadraticCurveTo(58, -44, 36, -54);
    ctx.quadraticCurveTo(18, -32, 0, -54);
    ctx.quadraticCurveTo(-22, -32, -40, -54);
    ctx.quadraticCurveTo(-60, -42, -75, -10);
  } else {
    ctx.moveTo(-75, -12);
    ctx.bezierCurveTo(-80, -78, -36, -104, 4, -104);
    ctx.bezierCurveTo(50, -104, 82, -74, 75, -12);
    ctx.quadraticCurveTo(52, -52, 16, -58);
    ctx.quadraticCurveTo(-18, -56, -34, -42);
    ctx.quadraticCurveTo(-56, -50, -75, -12);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = p.hairRim;
  ctx.globalAlpha = 0.62;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(yaw * 22, -36, 48, Math.PI * 1.16, Math.PI * 1.44);
  ctx.stroke();
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(yaw * 22, -36, 48, Math.PI * 1.54, Math.PI * 1.72);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.restore();
  ctx.restore();

  if (speaking) {
    const lift = Math.max(0, Math.sin(t * 2.8 + seed) * 0.5 + 0.5) * (0.35 + mouthOpen * 0.65);
    const hx = facing * (64 + Math.sin(t * 3.1 + seed) * 9);
    const hy = 134 - lift * 34;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(facing * (-0.18 + Math.sin(t * 4.2 + seed) * 0.14));
    ctx.fillStyle = p.skinMid;
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-facing * 14, -4, 7, 13, facing * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}

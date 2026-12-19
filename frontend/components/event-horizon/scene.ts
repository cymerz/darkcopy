interface Scene {
  width: number; height: number; compact: boolean; quality: number;
  x: number; y: number; state: string; time: number; age: number; progress: number;
}

const tau = Math.PI * 2;
const particles = Array.from({ length: 740 }, () => ({
  phase: Math.random(), radius: Math.random() ** 2, depth: Math.random() - .5,
  trail: Math.random() ** 5,
}));

// Draw in lens coordinates: the event horizon has a radius of 213 units.
export function drawOrbit(g: CanvasRenderingContext2D, [sky, halo, disk]: HTMLImageElement[], scene: Scene) {
  const { width: w, height: h, x, y, compact, state, age, quality, time: t, progress } = scene;
  const portrait = w / h <= 1.25;
  const r = compact ? h * .34 : portrait ? Math.min(w * .28, h * .145) : Math.min(w * .161, h * .255);
  const cx = compact ? w * .71 : w * (portrait ? .59 : .757);
  const cy = compact ? h * .5 : h * (portrait ? .29 : .465);
  const transfer = state === 'uploading' && Number.isFinite(progress) ? Math.max(0, Math.min(progress, 1)) : 0;
  const pulse = state === 'success' && age < .65 ? Math.sin(Math.PI * age / .65) : 0;
  const pull = state === 'dragging' || state === 'expired';
  const heat = state === 'finalizing' ? .8 + .16 * Math.sin(t * 6) : pull ? .7 : transfer;
  const skyHeight = Math.max(h, w * .52) + 24;
  g.drawImage(sky, -12 + x * 14, (h - skyHeight) / 2 + y * 14, w + 24, skyHeight);
  g.save();
  g.translate(cx + x * r * .22, cy + y * r * .18);
  g.rotate(-.35 + .055 * Math.sin(t * .33) + x * .08);
  g.scale(r / 213, r / 213);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = state === 'error' ? .36 : .82 + .16 * heat;
  g.save();
  g.rotate(t * .12);
  g.drawImage(halo, -750, -750, 1500, 1500);
  g.restore();
  g.save();
  g.scale(1 + .05 * Math.sin(t * .58), 1 + .12 * Math.sin(t * .7) + y * .23);
  g.drawImage(disk, -1600, -350, 3200, 700);
  if (heat || pulse || quality > .75) {
    g.globalAlpha = .12 + heat * .75 + pulse * .6;
    g.rotate(.03 * Math.cos(t));
    g.drawImage(disk, -1670, -350, 3340, 700);
  }
  g.restore();

  // The lens bends and accelerates tracks near its inner edge.
  const count = particles.length * quality * (compact ? .48 : portrait ? .68 : 1);
  for (let i = 0; i < count; i++) {
    const { phase, radius, depth, trail } = particles[i];
    const radiusNow = pull ? (radius + 1 - (age * .65 % 1)) % 1 : radius;
    const orbit = 225 + radiusNow * 1070;
    const a = phase * tau + t * (.15 + 110000 / (orbit * orbit));
    const sin = Math.sin(a), cos = Math.cos(a);
    const u = orbit * cos;
    const v = orbit * sin * .19 + depth * (42 + trail * 210);
    const lens = 1 + 24500 / (u * u + v * v + 15000);
    const stretch = (1 - radiusNow) * (.002 + trail * .042);
    g.globalAlpha = (.5 + .32 * Math.sin(phase * 45 + t * 2)) * (1 - radiusNow);
    g.strokeStyle = depth > .3 ? '#b6b1ff' : '#ffcd9c';
    g.lineWidth = 1.5 + trail * 2;
    g.beginPath();
    g.moveTo(u, v * lens);
    g.lineTo(u - orbit * sin * stretch, v * lens + orbit * cos * stretch * .2);
    g.stroke();
  }
  if (pull) {
    for (let i = 0; i < 145; i++) {
      const p = particles[i];
      const f = (p.phase + age * .78) % 1;
      const distance = 195 + 820 * (1 - f) ** 2;
      const a = p.radius * tau + f * 2.8;
      g.fillStyle = '#ffd9ad';
      g.globalAlpha = Math.sin(Math.PI * f);
      g.fillRect(Math.cos(a) * distance, Math.sin(a) * distance, 6, 6);
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  const core = g.createRadialGradient(0, 0, 0, 0, 0, 239);
  core.addColorStop(0, '#020104');
  core.addColorStop(.83, '#060207');
  core.addColorStop(.875, '#380e12');
  core.addColorStop(.895, '#fffbe2');
  core.addColorStop(.91, '#ffb882');
  core.addColorStop(1, '#ff693000');
  g.fillStyle = core;
  g.fillRect(-239, -239, 478, 478);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 8; i++) {
    const angle = t * (.38 + i * .042) + i * 2.4;
    g.beginPath();
    g.arc(0, 0, 217 + i * 3, angle, angle + .8);
    g.strokeStyle = '#ffe1b998';
    g.lineWidth = 1.8;
    g.stroke();
  }
  if (pulse) {
    g.globalAlpha = pulse;
    g.strokeStyle = '#fff1c7';
    g.lineWidth = 11 * pulse;
    g.beginPath();
    g.arc(0, 0, 224 + age * 900, 0, tau);
    g.stroke();
  }
  g.restore();
}

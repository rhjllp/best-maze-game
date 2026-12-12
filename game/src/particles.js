// particles.js — lantern embers that drift up from the flame, pickup
// bursts, and the golden shower when a run is finished.

export function makeParticles() {
  return [];
}

export function spawnEmber(particles, x, y, rng) {
  particles.push({
    x, y,
    vx: (rng() - 0.5) * 0.25,
    vy: -0.35 - rng() * 0.4,
    life: 0,
    maxLife: 0.9 + rng() * 0.9,
    size: 0.018 + rng() * 0.03,
    hue: 38 + rng() * 14,
    gravity: -0.12,
  });
}

export function burst(particles, x, y, count, rng, hue) {
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = 0.8 + rng() * 2.2;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.6,
      life: 0,
      maxLife: 0.55 + rng() * 0.75,
      size: 0.025 + rng() * 0.045,
      hue: hue + (rng() - 0.5) * 24,
      gravity: 2.6,
    });
  }
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

export function drawParticles(ctx, particles, toPx, cellPx) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    const fade = 1 - p.life / p.maxLife;
    const { px, py } = toPx(p.x, p.y);
    ctx.beginPath();
    ctx.fillStyle = `hsla(${p.hue}, 95%, 68%, ${0.75 * fade})`;
    ctx.arc(px, py, Math.max(1, p.size * cellPx), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

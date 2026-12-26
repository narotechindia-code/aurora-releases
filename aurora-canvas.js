// Real-time volumetric Aurora Borealis wave & sparkling particle renderer.
// Smooth continuous bezier ribbon curtains + flowing ionized particle streams (zero vertical stripe lines).
(function () {
  const canvas = document.getElementById("aurora-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let mouseX = 0.5;
  let mouseY = 0.35;
  let targetMouseX = 0.5;
  let targetMouseY = 0.35;
  let scrollY = 0;
  let scrollRatio = 0;

  const stars = [];
  for (let i = 0; i < 210; i++) {
    const depth = Math.random();
    stars.push({
      x: Math.random(),
      y: Math.random() * 0.92,
      r: depth > 0.88 ? 1.4 + Math.random() * 1.4 : 0.4 + Math.random() * 1.0,
      depth,
      alpha: 0.25 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      speed: 0.5 + Math.random() * 1.5,
    });
  }

  // Smooth flowing Aurora wave curtains (organic multi-harmonic splines)
  const WAVES = [
    { y: 0.28, amp: 0.085, freq: 1.45, speed: 0.22, thickness: 0.22, color: [16, 255, 178], alpha: 0.16, depth: 0.45, phase: 0.2 },
    { y: 0.34, amp: 0.105, freq: 1.15, speed: -0.17, thickness: 0.26, color: [0, 224, 255], alpha: 0.14, depth: 0.72, phase: 1.9 },
    { y: 0.24, amp: 0.075, freq: 1.95, speed: 0.27, thickness: 0.17, color: [145, 78, 255], alpha: 0.13, depth: 0.95, phase: 3.4 },
    { y: 0.41, amp: 0.09, freq: 0.95, speed: 0.14, thickness: 0.2, color: [236, 72, 153], alpha: 0.075, depth: 0.6, phase: 4.7 },
    { y: 0.31, amp: 0.068, freq: 2.3, speed: -0.24, thickness: 0.12, color: [72, 255, 205], alpha: 0.18, depth: 1.0, phase: 2.6 },
  ];

  // Hundreds of sparkling ionized particles flowing along the wave crests
  const particles = [];
  const PARTICLE_COUNT = 260;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const waveIdx = i % WAVES.length;
    particles.push({
      u: Math.random(),
      waveIdx,
      speedU: (0.00025 + Math.random() * 0.00055) * (i % 2 === 0 ? 1 : -1),
      ySpread: (Math.random() - 0.52) * 0.16,
      r: 0.7 + Math.random() * 2.1,
      alpha: 0.25 + Math.random() * 0.65,
      twinkle: Math.random() * Math.PI * 2,
    });
  }

  // Soft foreground bokeh dust motes for cinema lens depth-of-field
  const bokeh = [];
  for (let i = 0; i < 34; i++) {
    const z = 0.4 + Math.random() * 0.6;
    bokeh.push({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00014 * (1 + z),
      vy: -0.00009 - Math.random() * 0.0002 * z,
      r: 4 + Math.random() * 11 * z,
      z,
      color: i % 3 === 0 ? "16,255,178" : i % 3 === 1 ? "0,224,255" : "168,85,247",
      alpha: 0.032 + Math.random() * 0.045,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pointermove", function (e) {
    targetMouseX = e.clientX / Math.max(1, width);
    targetMouseY = e.clientY / Math.max(1, height);
  }, { passive: true });
  window.addEventListener("scroll", function () {
    scrollY = window.scrollY;
    const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollRatio = Math.min(1, Math.max(0, scrollY / maxS));
  }, { passive: true });

  function getWaveY(u, w, t, px, py) {
    const s = w.speed * t + w.phase;
    const h1 = Math.sin(u * Math.PI * 2 * w.freq + s + px * 0.45);
    const h2 = Math.sin(u * Math.PI * 2 * (w.freq * 1.67) - s * 1.15 + w.phase) * 0.42;
    const h3 = Math.cos(u * Math.PI * 2 * (w.freq * 0.58) + s * 0.65) * 0.3;
    const base = (w.y - scrollRatio * 0.1 * w.depth + py * 0.05) * height;
    return base + (h1 + h2 + h3) * w.amp * height;
  }

  let t = 0;
  function frame() {
    mouseX += (targetMouseX - mouseX) * 0.032;
    mouseY += (targetMouseY - mouseY) * 0.032;
    const px = (mouseX - 0.5) * 2;
    const py = (mouseY - 0.5) * 2;

    // 1. Arctic deep night backdrop
    ctx.globalCompositeOperation = "source-over";
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, "#02050d");
    bg.addColorStop(0.45, "#040d1b");
    bg.addColorStop(0.85, "#02060f");
    bg.addColorStop(1, "#010308");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // 2. Soft mouse-responsive ambient lens halo
    const lens = ctx.createRadialGradient(
      width * (0.5 + px * 0.12),
      height * (0.3 + py * 0.08),
      width * 0.02,
      width * (0.5 + px * 0.1),
      height * 0.35,
      width * 0.68
    );
    lens.addColorStop(0, "rgba(16, 245, 178, 0.13)");
    lens.addColorStop(0.42, "rgba(0, 185, 255, 0.08)");
    lens.addColorStop(1, "rgba(2, 5, 12, 0)");
    ctx.fillStyle = lens;
    ctx.fillRect(0, 0, width, height);

    // 3. Multi-depth twinkling stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = 0.58 + 0.42 * Math.sin(t * s.speed + s.phase);
      const sx = ((s.x * width - px * s.depth * 18) % width + width) % width;
      const sy = s.y * height - py * s.depth * 12 - scrollRatio * s.depth * 60;
      if (sy < -6 || sy > height + 6) continue;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(222, 242, 255, ${(s.alpha * tw).toFixed(3)})`;
      ctx.fill();
    }

    // 4. Smooth continuous volumetric Aurora wave ribbons (no vertical bars!)
    ctx.globalCompositeOperation = "lighter";
    const segments = width < 700 ? 44 : 76;
    for (let idx = 0; idx < WAVES.length; idx++) {
      const w = WAVES[idx];
      const pts = [];
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        const x = -40 + u * (width + 80);
        const y = getWaveY(u, w, t, px * w.depth, py * w.depth);
        pts.push([x, y]);
      }

      // Draw 3 softly stacked translucent bands per curtain for luminous silk depth
      const bandSpecs = [
        { up: w.thickness * 1.15 * height, down: w.thickness * 0.25 * height, a: w.alpha * 0.42 },
        { up: w.thickness * 0.58 * height, down: w.thickness * 0.12 * height, a: w.alpha * 0.65 },
        { up: w.thickness * 0.18 * height, down: 6, a: w.alpha * 0.95 },
      ];

      for (const b of bandSpecs) {
        const minY = Math.min(...pts.map((p) => p[1])) - b.up;
        const maxY = Math.max(...pts.map((p) => p[1])) + b.down;
        const grad = ctx.createLinearGradient(0, minY, 0, maxY);
        grad.addColorStop(0, `rgba(${w.color[0]}, ${w.color[1]}, ${w.color[2]}, 0)`);
        grad.addColorStop(0.58, `rgba(${w.color[0]}, ${w.color[1]}, ${w.color[2]}, ${(b.a * 0.55).toFixed(4)})`);
        grad.addColorStop(0.86, `rgba(${w.color[0]}, ${w.color[1]}, ${w.color[2]}, ${b.a.toFixed(4)})`);
        grad.addColorStop(1, `rgba(${w.color[0]}, ${w.color[1]}, ${w.color[2]}, 0)`);

        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1] - b.up);
        for (let i = 1; i < pts.length; i++) {
          const prev = pts[i - 1];
          const cur = pts[i];
          const mx = (prev[0] + cur[0]) * 0.5;
          const my = (prev[1] + cur[1]) * 0.5 - b.up * (0.85 + 0.15 * Math.sin(i * 0.35 + t));
          ctx.quadraticCurveTo(prev[0], prev[1] - b.up * (0.85 + 0.15 * Math.sin((i - 1) * 0.35 + t)), mx, my);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last[0], last[1] + b.down);
        for (let i = pts.length - 2; i >= 0; i--) {
          const cur = pts[i];
          const next = pts[i + 1];
          const mx = (cur[0] + next[0]) * 0.5;
          const my = (cur[1] + next[1]) * 0.5 + b.down;
          ctx.quadraticCurveTo(next[0], next[1] + b.down, mx, my);
        }
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      }

      // Luminous razor-thin glowing crest edge line
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        const mx = (pts[i - 1][0] + pts[i][0]) * 0.5;
        const my = (pts[i - 1][1] + pts[i][1]) * 0.5;
        ctx.quadraticCurveTo(pts[i - 1][0], pts[i - 1][1], mx, my);
      }
      ctx.strokeStyle = `rgba(${w.color[0]}, ${w.color[1]}, ${w.color[2]}, ${(w.alpha * 1.45).toFixed(3)})`;
      ctx.lineWidth = idx === 4 ? 1.8 : 1.1;
      ctx.stroke();
    }

    // 5. Flowing shimmering particle dots gliding along the Aurora wave crests
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!prefersReduced) {
        p.u += p.speedU;
        if (p.u > 1.05) p.u = -0.05;
        if (p.u < -0.05) p.u = 1.05;
      }
      const w = WAVES[p.waveIdx];
      const x = p.u * width;
      const wy = getWaveY(p.u, w, t, px * w.depth, py * w.depth);
      const y = wy + p.ySpread * height + Math.sin(t * 1.7 + p.twinkle) * 10;
      const glow = 0.45 + 0.55 * Math.sin(t * 2.2 + p.twinkle);
      const edgeFade = Math.sin(Math.min(1, Math.max(0, p.u)) * Math.PI);
      const a = p.alpha * glow * edgeFade;
      if (a < 0.04) continue;

      const rg = ctx.createRadialGradient(x, y, 0, x, y, p.r * 3.1);
      rg.addColorStop(0, `rgba(235, 255, 250, ${a.toFixed(3)})`);
      rg.addColorStop(0.35, `rgba(${w.color[0]}, ${w.color[1]}, ${w.color[2]}, ${(a * 0.65).toFixed(3)})`);
      rg.addColorStop(1, `rgba(${w.color[0]}, ${w.color[1]}, ${w.color[2]}, 0)`);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(x, y, p.r * 3.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Foreground cinema bokeh depth-of-field motes
    for (let i = 0; i < bokeh.length; i++) {
      const b = bokeh[i];
      if (!prefersReduced) {
        b.x += b.vx;
        b.y += b.vy;
        if (b.y < -0.1) { b.y = 1.1; b.x = Math.random(); }
        if (b.x < -0.1) b.x = 1.1;
        if (b.x > 1.1) b.x = -0.1;
      }
      const bx = b.x * width + px * b.z * 34;
      const by = b.y * height + py * b.z * 22;
      const bp = 0.72 + 0.28 * Math.sin(t * 1.1 + b.phase);
      const rg = ctx.createRadialGradient(bx, by, 0, bx, by, b.r * 2.2);
      rg.addColorStop(0, `rgba(${b.color}, ${(b.alpha * bp).toFixed(3)})`);
      rg.addColorStop(1, `rgba(${b.color}, 0)`);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(bx, by, b.r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle deep bottom vignette for strong foreground legibility
    ctx.globalCompositeOperation = "source-over";
    const vig = ctx.createLinearGradient(0, 0, 0, height);
    vig.addColorStop(0, "rgba(2, 5, 12, 0.22)");
    vig.addColorStop(0.55, "rgba(2, 5, 12, 0.14)");
    vig.addColorStop(1, "rgba(1, 3, 8, 0.88)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    if (!prefersReduced) {
      t += 0.016;
      window.requestAnimationFrame(frame);
    }
  }

  resize();
  frame();
})();

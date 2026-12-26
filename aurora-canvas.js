// Real-time volumetric Aurora Borealis particle-wave renderer.
// Pure local canvas engine: zero external libraries, zero network calls, 60fps smooth with DPR scaling.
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
  let scrollRatio = 0;

  // Starfield across 3 depth-of-field planes
  const stars = [];
  const STAR_COUNT = 190;
  function initStars() {
    stars.length = 0;
    for (let i = 0; i < STAR_COUNT; i++) {
      const depth = Math.random(); // 0 = far tiny sharp, 1 = closer soft bokeh
      stars.push({
        x: Math.random(),
        y: Math.random() * 0.88,
        r: depth > 0.86 ? 1.5 + Math.random() * 1.4 : 0.45 + Math.random() * 1.05,
        depth,
        alpha: 0.25 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 1.4,
      });
    }
  }

  // Flowing ionized aurora curtain particle ribbons
  const RIBBONS = [
    { baseY: 0.26, amp: 0.085, freq: 2.1, speed: 0.22, height: 0.34, count: 180, hueA: [14, 255, 178], hueB: [0, 212, 255], alpha: 0.16, depth: 0.4 },
    { baseY: 0.34, amp: 0.105, freq: 1.65, speed: -0.17, height: 0.38, count: 210, hueA: [0, 229, 255], hueB: [120, 92, 255], alpha: 0.14, depth: 0.72 },
    { baseY: 0.22, amp: 0.07, freq: 2.85, speed: 0.28, height: 0.28, count: 150, hueA: [16, 255, 165], hueB: [192, 84, 255], alpha: 0.12, depth: 0.92 },
    { baseY: 0.42, amp: 0.095, freq: 1.35, speed: 0.13, height: 0.32, count: 140, hueA: [138, 76, 255], hueB: [236, 72, 153], alpha: 0.1, depth: 0.55 },
  ];

  // Ambient drifting bokeh / aurora dust motes for real depth-of-field
  const motes = [];
  const MOTE_COUNT = 70;
  function initMotes() {
    motes.length = 0;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const z = 0.25 + Math.random() * 0.75;
      motes.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.00018 * (1 + z),
        vy: -0.00012 - Math.random() * 0.00028 * z,
        r: z > 0.78 ? 2.2 + Math.random() * 3.8 : 0.9 + Math.random() * 1.9,
        z,
        alpha: z > 0.78 ? 0.09 + Math.random() * 0.14 : 0.18 + Math.random() * 0.35,
        color:
          i % 3 === 0 ? "16, 255, 178" : i % 3 === 1 ? "0, 229, 255" : "172, 108, 255",
        phase: Math.random() * Math.PI * 2,
      });
    }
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
  window.addEventListener(
    "pointermove",
    function (e) {
      targetMouseX = e.clientX / Math.max(1, width);
      targetMouseY = e.clientY / Math.max(1, height);
    },
    { passive: true }
  );
  window.addEventListener(
    "scroll",
    function () {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollRatio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    },
    { passive: true }
  );

  function mix(a, b, t) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t),
    ];
  }

  function waveY(u, ribbon, t, parallaxX, parallaxY) {
    const f = ribbon.freq;
    const s = ribbon.speed * t;
    const h1 = Math.sin(u * Math.PI * f + s + parallaxX * 0.9);
    const h2 = Math.sin(u * Math.PI * (f * 2.13) - s * 1.45 + 1.4) * 0.45;
    const h3 = Math.cos(u * Math.PI * (f * 0.68) + s * 0.72 + 2.7) * 0.35;
    const verticalOffset = (ribbon.baseY - scrollRatio * 0.08 * ribbon.depth + parallaxY * 0.06) * height;
    return verticalOffset + (h1 + h2 + h3) * ribbon.amp * height;
  }

  let t = 0;
  function renderFrame() {
    const isLight = document.documentElement.getAttribute("data-theme") !== "dark";
    mouseX += (targetMouseX - mouseX) * 0.035;
    mouseY += (targetMouseY - mouseY) * 0.035;
    const px = (mouseX - 0.5) * 2;
    const py = (mouseY - 0.5) * 2;

    // Deep atmospheric arctic sky (daylight alabaster in light theme, night obsidian in dark)
    ctx.clearRect(0, 0, width, height);
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    if (isLight) {
      bg.addColorStop(0, "#eef7fb");
      bg.addColorStop(0.45, "#f4f9fc");
      bg.addColorStop(0.82, "#f7f5ff");
      bg.addColorStop(1, "#ffffff");
    } else {
      bg.addColorStop(0, "#02050c");
      bg.addColorStop(0.38, "#040c18");
      bg.addColorStop(0.75, "#030711");
      bg.addColorStop(1, "#010308");
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle horizon ambient glow behind curtains
    const amb = ctx.createRadialGradient(
      width * (0.5 + px * 0.06),
      height * (0.28 + py * 0.04),
      width * 0.04,
      width * 0.5,
      height * 0.36,
      width * 0.75
    );
    if (isLight) {
      amb.addColorStop(0, "rgba(0, 200, 148, 0.16)");
      amb.addColorStop(0.45, "rgba(0, 174, 239, 0.12)");
      amb.addColorStop(1, "rgba(255, 255, 255, 0)");
    } else {
      amb.addColorStop(0, "rgba(16, 230, 172, 0.14)");
      amb.addColorStop(0.45, "rgba(18, 86, 170, 0.09)");
      amb.addColorStop(1, "rgba(2, 4, 10, 0)");
    }
    ctx.fillStyle = amb;
    ctx.fillRect(0, 0, width, height);

    // 1. Twinkling parallax starfield (subtle crystalline glints in light mode)
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = 0.62 + 0.38 * Math.sin(t * s.speed + s.phase);
      const sx = ((s.x * width + px * s.depth * -14) % width + width) % width;
      const sy = s.y * height + py * s.depth * -10 - scrollRatio * s.depth * 45;
      if (sy < -10 || sy > height + 10) continue;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fillStyle = isLight
        ? `rgba(14, 116, 144, ${(s.alpha * twinkle * 0.28).toFixed(3)})`
        : `rgba(220, 240, 255, ${(s.alpha * twinkle).toFixed(3)})`;
      ctx.fill();
    }

    // 2. Real-time undulating Aurora Borealis particle curtains
    ctx.globalCompositeOperation = isLight ? "source-over" : "lighter";
    const lightBoost = isLight ? 0.82 : 1.0;
    for (let rIdx = 0; rIdx < RIBBONS.length; rIdx++) {
      const rib = RIBBONS[rIdx];
      const curtainH = rib.height * height;
      const stepCount = width < 700 ? Math.floor(rib.count * 0.55) : rib.count;

      for (let i = 0; i < stepCount; i++) {
        const u = i / (stepCount - 1);
        const x = -width * 0.06 + u * width * 1.12;
        const yBase = waveY(u, rib, t, px * rib.depth, py * rib.depth);

        // Organic shimmer fold modulation so curtains pinch and flare naturally
        const fold = 0.5 + 0.5 * Math.sin(u * 14 + t * 0.7 + rIdx * 2.1);
        const flare = 0.45 + 0.55 * Math.cos(u * 7.5 - t * 0.48 + rIdx * 1.3);
        const colH = curtainH * (0.55 + fold * 0.75);
        const rawRgb = mix(rib.hueA, rib.hueB, 0.5 + 0.5 * Math.sin(u * 5.2 + t * 0.35 + rIdx));
        const rgb = isLight
          ? [Math.round(rawRgb[0] * 0.72), Math.round(rawRgb[1] * 0.74), Math.round(rawRgb[2] * 0.82)]
          : rawRgb;
        const colAlpha = rib.alpha * flare * Math.sin(u * Math.PI) * lightBoost;

        if (colAlpha < 0.008) continue;

        // Vertical ionized light ray curtain
        const grad = ctx.createLinearGradient(x, yBase - colH * 0.85, x, yBase + colH * 0.25);
        grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
        grad.addColorStop(0.55, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(colAlpha * 0.34).toFixed(4)})`);
        grad.addColorStop(0.84, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(colAlpha * 0.82).toFixed(4)})`);
        grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);

        const rayW = Math.max(4, (width / stepCount) * 2.9);
        ctx.fillStyle = grad;
        ctx.fillRect(x - rayW * 0.5, yBase - colH * 0.85, rayW, colH * 1.1);

        // Shimmering particle dots riding the glowing lower edge of the curtain
        if (i % 2 === 0) {
          const dotOffset = Math.sin(t * 2.1 + i * 0.7 + rIdx) * 14;
          const dotSize = 0.85 + fold * 1.35 * rib.depth;
          ctx.beginPath();
          ctx.arc(x, yBase + dotOffset, dotSize, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.min(0.68, colAlpha * 2.9).toFixed(3)})`;
          ctx.fill();
        }
        // Higher rare wispy sparkle particles floating upward
        if (i % 7 === 0) {
          const lift = ((t * 18 + i * 29) % (colH * 0.75));
          const sparkleA = colAlpha * 1.45 * (1 - lift / (colH * 0.75));
          ctx.beginPath();
          ctx.arc(x + Math.sin(t + i) * 6, yBase - lift, 0.9 + (i % 3) * 0.35, 0, Math.PI * 2);
          ctx.fillStyle = isLight
            ? `rgba(14, 165, 233, ${Math.min(0.45, sparkleA).toFixed(3)})`
            : `rgba(210, 255, 245, ${Math.min(0.55, sparkleA).toFixed(3)})`;
          ctx.fill();
        }
      }
    }

    // 3. Foreground depth-of-field drifting bokeh motes
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      if (!prefersReduced) {
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -0.05) { m.y = 1.05; m.x = Math.random(); }
        if (m.x < -0.05) m.x = 1.05;
        if (m.x > 1.05) m.x = -0.05;
      }
      const mx = m.x * width + px * m.z * 26;
      const my = m.y * height + py * m.z * 18;
      const pulse = 0.7 + 0.3 * Math.sin(t * 1.2 + m.phase);
      const rg = ctx.createRadialGradient(mx, my, 0, mx, my, m.r * 2.6);
      rg.addColorStop(0, `rgba(${m.color}, ${(m.alpha * pulse * (isLight ? 0.6 : 1)).toFixed(3)})`);
      rg.addColorStop(1, `rgba(${m.color}, 0)`);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(mx, my, m.r * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = "source-over";

    // Subtle atmospheric vignette matching active theme
    const vig = ctx.createLinearGradient(0, 0, 0, height);
    if (isLight) {
      vig.addColorStop(0, "rgba(244, 249, 252, 0.14)");
      vig.addColorStop(0.55, "rgba(244, 249, 252, 0.08)");
      vig.addColorStop(1, "rgba(255, 255, 255, 0.78)");
    } else {
      vig.addColorStop(0, "rgba(2, 5, 12, 0.28)");
      vig.addColorStop(0.5, "rgba(2, 5, 12, 0.16)");
      vig.addColorStop(1, "rgba(2, 4, 10, 0.86)");
    }
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    if (!prefersReduced) {
      t += 0.016;
      window.requestAnimationFrame(renderFrame);
    }
  }

  initStars();
  initMotes();
  resize();
  renderFrame();
})();

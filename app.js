// Minimal isolated interaction script: right-click suppression, cinematic scroll choreography,
// scroll-gated + checkbox Canary download dialog, and live public release metadata.
document.addEventListener("contextmenu", function (e) {
  e.preventDefault();
});

(function () {
  // -1. Theme management (default: Light Arctic Daylight, toggleable to Aurora Night)
  const themeBtn = document.getElementById("theme-toggle");
  function applyTheme(next) {
    const t = next === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", t);
    try {
      window.localStorage.setItem("aurora_web_theme", t);
    } catch {
      // ignore
    }
    if (themeBtn) {
      themeBtn.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
      themeBtn.setAttribute("title", t === "dark" ? "Light theme" : "Dark theme");
    }
  }
  const initialTheme = (() => {
    try {
      return window.localStorage.getItem("aurora_web_theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  })();
  applyTheme(initialTheme);
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
      applyTheme(cur === "dark" ? "light" : "dark");
    });
  }

  // 0. Smooth Fluid Dual Hexagon Trace Preloader (never flashes suddenly)
  const hexLoader = document.getElementById("hex-loader");
  if (hexLoader) {
    const startMs = Date.now();
    const minDisplayMs = 1150;
    const maxDisplayMs = 2400;
    let dismissed = false;

    function dismissLoader() {
      if (dismissed) return;
      dismissed = true;
      hexLoader.classList.add("is-done");
      hexLoader.setAttribute("aria-hidden", "true");
      document.body.classList.remove("is-loading");
      window.setTimeout(function () {
        if (hexLoader.parentNode) hexLoader.parentNode.removeChild(hexLoader);
      }, 820);
    }

    function scheduleDismiss() {
      const wait = Math.max(0, minDisplayMs - (Date.now() - startMs));
      window.setTimeout(dismissLoader, wait);
    }

    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    const pageReady =
      document.readyState === "complete"
        ? Promise.resolve()
        : new Promise(function (resolve) { window.addEventListener("load", resolve, { once: true }); });

    Promise.all([fontsReady, pageReady]).then(scheduleDismiss);
    window.setTimeout(dismissLoader, maxDisplayMs);
  }

  // 1. Hollywood-Grade Scroll Choreography (zoom-in entries, zoom-out exits, 3D perspective tilts, sticky scenes)
  const progressBar = document.getElementById("scroll-progress");
  const heroInner = document.querySelector(".hero-cinematic");
  const manifestoScene = document.querySelector(".manifesto-scene");
  const manifestoInner = document.querySelector('[data-cinema="manifesto"]');
  const chapterEls = Array.from(document.querySelectorAll('[data-cinema="chapter"]'));
  const finaleScene = document.querySelector('[data-cinema="finale"]');
  const finaleInner = finaleScene ? finaleScene.querySelector(".finale-inner") : null;
  const finalePortal = finaleScene ? finaleScene.querySelector(".finale-portal") : null;
  const sceneDots = Array.from(document.querySelectorAll(".scene-dot"));
  const reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
  }

  let rafPending = false;
  function applyCinemaFrame() {
    rafPending = false;
    const vh = window.innerHeight || 1;
    const sy = window.scrollY;
    const maxS = Math.max(1, document.documentElement.scrollHeight - vh);
    const totalRatio = clamp01(sy / maxS);

    if (progressBar) {
      progressBar.style.transform = "scaleX(" + totalRatio.toFixed(4) + ")";
    }

    if (reducedMotion) return;

    // Scene 0: Hero zooms OUT smoothly with perspective push & lens blur on exit
    if (heroInner) {
      const hp = clamp01(sy / (vh * 0.92));
      const scale = 1 - hp * 0.22;
      const ty = hp * -95;
      const rx = hp * 11;
      const op = clamp01(1 - hp * 1.18);
      const bl = hp > 0.05 ? hp * 11 : 0;
      heroInner.style.transform =
        "translate3d(0," + ty.toFixed(1) + "px,0) scale(" + scale.toFixed(3) + ") rotateX(" + rx.toFixed(2) + "deg)";
      heroInner.style.opacity = op.toFixed(3);
      heroInner.style.filter = bl > 0.2 ? "blur(" + bl.toFixed(1) + "px)" : "none";
    }

    // Scene 1: Sticky Manifesto zooms IN sharply, holds crisp, then zooms OUT past camera
    if (manifestoScene && manifestoInner) {
      const r = manifestoScene.getBoundingClientRect();
      const span = Math.max(1, r.height - vh);
      const p = clamp01(-r.top / span); // 0 when stuck at top, 1 leaving
      const enter = smoothstep(0.0, 0.36, p);
      const exit = smoothstep(0.66, 1.0, p);
      const scale = 0.74 + enter * 0.28 + exit * 0.26;
      const op = enter * (1 - exit);
      const blur = (1 - enter) * 12 + exit * 10;
      const track = (1 - enter) * 0.08 - exit * 0.02;
      manifestoInner.style.transform = "scale(" + scale.toFixed(3) + ")";
      manifestoInner.style.opacity = op.toFixed(3);
      manifestoInner.style.filter = blur > 0.25 ? "blur(" + blur.toFixed(1) + "px)" : "none";
      manifestoInner.style.letterSpacing = track.toFixed(3) + "em";
    }

    // Scene 2: Chapters perform alternating 3D perspective zoom-in, tilt, and zoom-out exit
    chapterEls.forEach(function (ch) {
      const r = ch.getBoundingClientRect();
      // p = 0 when entering bottom of viewport, 0.5 centered, 1 exiting top
      const p = clamp01((vh - r.top) / (vh + r.height));
      const enter = smoothstep(0.05, 0.42, p);
      const exit = smoothstep(0.68, 0.98, p);
      const vis = enter * (1 - exit * 0.85);
      const dir = ch.getAttribute("data-dir") || "left";
      const copy = ch.querySelector(".chapter-copy");
      const visual = ch.querySelector(".chapter-visual");
      const idxEl = ch.querySelector(".chapter-index");
      const blurVal = (1 - enter) * 9 + exit * 6;

      if (copy) {
        const slideX =
          dir === "left"
            ? (1 - enter) * -60 + exit * -26
            : dir === "right"
              ? (1 - enter) * 60 + exit * 26
              : 0;
        const slideY = dir === "zoom" ? (1 - enter) * 55 - exit * 40 : (1 - enter) * 26 - exit * 26;
        const sc = 0.92 + enter * 0.08 - exit * 0.05;
        copy.style.transform =
          "translate3d(" + slideX.toFixed(1) + "px," + slideY.toFixed(1) + "px,0) scale(" + sc.toFixed(3) + ")";
        copy.style.opacity = vis.toFixed(3);
        copy.style.filter = blurVal > 0.25 ? "blur(" + blurVal.toFixed(1) + "px)" : "none";
      }

      if (visual) {
        const ry =
          dir === "left"
            ? (1 - enter) * -22 + exit * 10
            : dir === "right"
              ? (1 - enter) * 22 - exit * 10
              : 0;
        const rx = dir === "zoom" ? (1 - enter) * 18 - exit * 10 : (1 - enter) * 6 - exit * 6;
        const sc = 0.78 + enter * 0.22 - exit * 0.09;
        const ty = (1 - enter) * 64 - exit * 48;
        visual.style.transform =
          "perspective(1200px) translate3d(0," + ty.toFixed(1) + "px,0) rotateY(" + ry.toFixed(2) + "deg) rotateX(" + rx.toFixed(2) + "deg) scale(" + sc.toFixed(3) + ")";
        visual.style.opacity = vis.toFixed(3);
        visual.style.filter = blurVal > 0.25 ? "blur(" + (blurVal * 0.85).toFixed(1) + "px)" : "none";
      }

      if (idxEl) {
        idxEl.style.opacity = (vis * 0.95).toFixed(3);
        idxEl.style.transform = "translate3d(0," + ((1 - enter) * 32 - exit * 24).toFixed(1) + "px,0)";
      }
    });

    // Scene 3: Finale performs a zoom-OUT arrival with expanding luminous portal halo
    if (finaleScene && finaleInner) {
      const r = finaleScene.getBoundingClientRect();
      const fp = clamp01((vh - r.top) / (vh * 1.15));
      const enter = smoothstep(0.08, 0.7, fp);
      const scale = 1.2 - enter * 0.2;
      const blur = (1 - enter) * 10;
      finaleInner.style.transform = "scale(" + scale.toFixed(3) + ") translate3d(0," + ((1 - enter) * 36).toFixed(1) + "px,0)";
      finaleInner.style.opacity = enter.toFixed(3);
      finaleInner.style.filter = blur > 0.25 ? "blur(" + blur.toFixed(1) + "px)" : "none";
      if (finalePortal) {
        finalePortal.style.transform = "scale(" + (0.65 + enter * 0.45).toFixed(3) + ")";
        finalePortal.style.opacity = (0.35 + enter * 0.65).toFixed(3);
      }
    }

    // Highlight active dot in right-edge Scene Navigator Rail
    if (sceneDots.length > 0) {
      let bestId = "top";
      let bestDist = Infinity;
      sceneDots.forEach(function (dot) {
        const id = dot.getAttribute("data-scene-target");
        const el = id ? document.getElementById(id) : null;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const dist = Math.abs(rect.top + Math.min(rect.height, vh) * 0.35 - vh * 0.45);
        if (dist < bestDist) {
          bestDist = dist;
          bestId = id;
        }
      });
      sceneDots.forEach(function (dot) {
        dot.classList.toggle("is-active", dot.getAttribute("data-scene-target") === bestId);
      });
    }
  }

  function scheduleCinema() {
    if (!rafPending) {
      rafPending = true;
      window.requestAnimationFrame(applyCinemaFrame);
    }
  }

  window.addEventListener("scroll", scheduleCinema, { passive: true });
  window.addEventListener("resize", scheduleCinema, { passive: true });
  applyCinemaFrame();

  // Keep .reveal working cleanly on releases.html & non-scene elements
  const revealItems = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reducedMotion) {
    const io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );
    revealItems.forEach(function (el) { io.observe(el); });
  } else {
    revealItems.forEach(function (el) { el.classList.add("is-visible"); });
  }

  // 2. Scroll-Gated + Checkbox Canary Download Warning Dialog
  const modal = document.getElementById("beta-modal");
  const termsBox = document.getElementById("beta-terms-box");
  const termsProgress = document.getElementById("beta-terms-progress");
  const scrollHint = document.getElementById("beta-scroll-hint");
  const agreeCheck = document.getElementById("beta-agree-check");
  const agreeLabel = document.getElementById("beta-agree-label");
  const confirmLink = document.getElementById("beta-confirm-download");
  const closeBtn = document.getElementById("beta-close");
  const cancelBtn = document.getElementById("beta-cancel");
  let lastTrigger = null;
  let scrolledToEnd = false;

  function syncDownloadGate() {
    if (!agreeCheck || !confirmLink) return;
    agreeCheck.disabled = !scrolledToEnd;
    if (agreeLabel) {
      agreeLabel.classList.toggle("is-unlocked", scrolledToEnd);
    }
    const unlocked = scrolledToEnd && agreeCheck.checked;
    confirmLink.hidden = !unlocked;
    confirmLink.setAttribute("aria-hidden", unlocked ? "false" : "true");
    if (scrollHint) {
      if (unlocked) {
        scrollHint.textContent = "Ready — click Download Canary below.";
        scrollHint.classList.add("is-ready");
      } else if (scrolledToEnd) {
        scrollHint.textContent = "Check the confirmation box to unlock the download button.";
        scrollHint.classList.remove("is-ready");
      } else {
        scrollHint.textContent = "Scroll to the bottom of the notice to continue.";
        scrollHint.classList.remove("is-ready");
      }
    }
  }

  function evaluateTermsScroll() {
    if (!termsBox) return;
    const maxScroll = Math.max(1, termsBox.scrollHeight - termsBox.clientHeight);
    const pct = Math.min(1, Math.max(0, termsBox.scrollTop / maxScroll));
    if (termsProgress) {
      termsProgress.style.transform = "scaleX(" + pct.toFixed(3) + ")";
    }
    if (termsBox.scrollTop + termsBox.clientHeight >= termsBox.scrollHeight - 10) {
      scrolledToEnd = true;
    }
    syncDownloadGate();
  }

  function openModal(trigger, targetUrl) {
    if (!modal || !confirmLink) return;
    lastTrigger = trigger || null;
    if (targetUrl) confirmLink.setAttribute("href", targetUrl);
    scrolledToEnd = false;
    if (agreeCheck) agreeCheck.checked = false;
    if (termsBox) termsBox.scrollTop = 0;
    if (termsProgress) termsProgress.style.transform = "scaleX(0)";
    modal.setAttribute("data-open", "true");
    modal.setAttribute("aria-hidden", "false");
    window.setTimeout(evaluateTermsScroll, 40);
    if (closeBtn) closeBtn.focus();
  }

  function closeModal() {
    if (!modal) return;
    modal.setAttribute("data-open", "false");
    modal.setAttribute("aria-hidden", "true");
    if (lastTrigger && typeof lastTrigger.focus === "function") {
      lastTrigger.focus();
    }
  }

  if (termsBox) termsBox.addEventListener("scroll", evaluateTermsScroll, { passive: true });
  if (agreeCheck) agreeCheck.addEventListener("change", syncDownloadGate);

  document.addEventListener("click", function (ev) {
    const el = ev.target && ev.target.closest ? ev.target.closest("[data-beta-download]") : null;
    if (!el) return;
    ev.preventDefault();
    const url = el.getAttribute("data-download-url") || el.getAttribute("href") || "";
    openModal(el, url);
  });

  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (cancelBtn) cancelBtn.addEventListener("click", closeModal);
  if (confirmLink) {
    confirmLink.addEventListener("click", function () {
      window.setTimeout(closeModal, 350);
    });
  }
  if (modal) {
    modal.addEventListener("click", function (ev) {
      if (ev.target === modal) closeModal();
    });
  }
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && modal && modal.getAttribute("data-open") === "true") {
      closeModal();
    }
  });

  // 4. Fisheye Lens Trace Cursor UI (expands into circular optical glass lens while scrolling)
  const lensDot = document.getElementById("lens-dot");
  const lensRing = document.getElementById("lens-ring");
  const finePointer =
    window.matchMedia && window.matchMedia("(pointer: fine)").matches;

  if (lensDot && lensRing && finePointer && !reducedMotion) {
    let tx = window.innerWidth * 0.5;
    let ty = window.innerHeight * 0.5;
    let rx = tx;
    let ry = ty;
    let visible = false;
    let scrollIdleTimer = null;
    let fisheyeActive = false;
    let lastSy = window.scrollY;
    let scrollVel = 0;

    function tickLens() {
      rx += (tx - rx) * 0.16;
      ry += (ty - ry) * 0.16;
      scrollVel *= 0.88;
      const stretch = fisheyeActive ? Math.min(0.24, Math.abs(scrollVel) * 0.004) : 0;
      const sx = (1 - stretch * 0.35).toFixed(3);
      const sy = (1 + stretch).toFixed(3);
      lensDot.style.transform = "translate3d(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px,0)";
      lensRing.style.transform =
        "translate3d(" + rx.toFixed(1) + "px," + ry.toFixed(1) + "px,0) scale(" + sx + "," + sy + ")";
      window.requestAnimationFrame(tickLens);
    }

    window.addEventListener("pointermove", function (e) {
      tx = e.clientX;
      ty = e.clientY;
      if (!visible) {
        visible = true;
        lensDot.classList.add("is-visible");
        lensRing.classList.add("is-visible");
      }
      const interactive = e.target && e.target.closest ? e.target.closest("a, button, summary, label, input") : null;
      lensRing.classList.toggle("is-hover", !!interactive && !fisheyeActive);
    }, { passive: true });

    document.addEventListener("mouseleave", function () {
      visible = false;
      lensDot.classList.remove("is-visible");
      lensRing.classList.remove("is-visible");
    });

    window.addEventListener("scroll", function () {
      const cur = window.scrollY;
      scrollVel = cur - lastSy;
      lastSy = cur;
      if (!visible) {
        visible = true;
        lensDot.classList.add("is-visible");
        lensRing.classList.add("is-visible");
      }
      fisheyeActive = true;
      lensRing.classList.remove("is-hover");
      lensRing.classList.add("is-fisheye");
      if (scrollIdleTimer) window.clearTimeout(scrollIdleTimer);
      scrollIdleTimer = window.setTimeout(function () {
        fisheyeActive = false;
        lensRing.classList.remove("is-fisheye");
      }, 320);
    }, { passive: true });

    window.requestAnimationFrame(tickLens);
  }

  // 3. Dynamic public release URL & MB size updater
  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "";
    if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    return Math.round(bytes / 1024) + " KB";
  }

  function escapeText(str) {
    const d = document.createElement("div");
    d.textContent = String(str || "");
    return d.innerHTML;
  }

  fetch("https://api.github.com/repos/narotechindia-code/aurora-releases/releases", {
    headers: { Accept: "application/vnd.github+json" },
  })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (releases) {
      if (!Array.isArray(releases) || releases.length === 0) return;
      const latest = releases[0];
      const assets = Array.isArray(latest.assets) ? latest.assets : [];
      const setup = assets.find(function (a) { return /setup.*\.exe$/i.test(a.name); }) || assets[0];
      if (setup && setup.browser_download_url) {
        document.querySelectorAll("[data-beta-download]").forEach(function (el) {
          el.setAttribute("href", setup.browser_download_url);
          el.setAttribute("data-download-url", setup.browser_download_url);
        });
        if (confirmLink) confirmLink.setAttribute("href", setup.browser_download_url);
        const sizeLabel = formatBytes(setup.size);
        if (sizeLabel) {
          document.querySelectorAll('[data-size="windows-setup"]').forEach(function (s) {
            s.textContent = sizeLabel;
          });
        }
      }

      const list = document.querySelector(".release-list");
      if (list) {
        list.innerHTML = releases.map(function (rel, idx) {
          const tag = escapeText(rel.tag_name || rel.name || "Beta & Canary");
          const aList = Array.isArray(rel.assets) ? rel.assets : [];
          const asset = aList.find(function (a) { return /setup.*\.exe$/i.test(a.name); }) || aList[0];
          const dlUrl = asset ? escapeText(asset.browser_download_url) : "";
          const sizeTxt = asset ? formatBytes(asset.size) : "";
          const dateTxt = rel.published_at
            ? new Date(rel.published_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
            : "";
          return (
            '<article class="release-card">' +
            '<div class="release-head"><div><h2>' + tag + '</h2>' +
            (dateTxt ? '<p class="size-chip">' + escapeText(dateTxt) + '</p>' : '') +
            '</div><span class="release-badge">' + (idx === 0 ? 'Beta &amp; Canary Build' : 'Archive') + '</span></div>' +
            '<p>' + escapeText((rel.body || "Beta & Canary Build for Aurora desktop workbench.").slice(0, 260)) + '</p>' +
            (dlUrl ? '<div class="hero-actions" style="justify-content:flex-start;margin-top:20px"><a class="btn btn-primary" data-beta-download data-download-url="' + dlUrl + '" href="' + dlUrl + '">' +
              '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0l-5-5m5 5l5-5M5 20h14"/></svg>' +
              '<span>Download Canary' + (sizeTxt ? ' (' + escapeText(sizeTxt) + ')' : '') + '</span></a></div>' : '') +
            '</article>'
          );
        }).join("");
      }
    })
    .catch(function () {});
})();

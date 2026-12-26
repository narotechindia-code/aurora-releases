// Minimal isolated interaction script: right-click suppression, cinematic scroll choreography,
// scroll-gated + checkbox Canary download dialog, and live public release metadata.
document.addEventListener("contextmenu", function (e) {
  e.preventDefault();
});

(function () {
  // 1. Cinematic Scroll Choreography (progress rail, hero parallax/depth-of-field, smooth reveals)
  const progressBar = document.getElementById("scroll-progress");
  const heroInner = document.querySelector(".hero-cinematic");
  const reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function onScrollChoreography() {
    const sy = window.scrollY;
    const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, sy / maxS));
    if (progressBar) {
      progressBar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
    }
    if (heroInner && !reducedMotion) {
      const heroProgress = Math.min(1, Math.max(0, sy / (window.innerHeight * 0.85)));
      heroInner.style.transform =
        "translate3d(0, " + (heroProgress * -58).toFixed(1) + "px, 0) scale(" + (1 - heroProgress * 0.08).toFixed(3) + ")";
      heroInner.style.opacity = (1 - heroProgress * 1.1).toFixed(3);
      heroInner.style.filter = heroProgress > 0.04 ? "blur(" + (heroProgress * 6).toFixed(1) + "px)" : "none";
    }
  }
  window.addEventListener("scroll", onScrollChoreography, { passive: true });
  onScrollChoreography();

  // Cross-browser smooth scroll reveal via IntersectionObserver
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
      { threshold: 0.14, rootMargin: "0px 0px -40px 0px" }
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

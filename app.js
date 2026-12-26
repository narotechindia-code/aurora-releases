// Minimal isolated script: right-click suppression, Beta warning dialog, and live release metadata.
document.addEventListener("contextmenu", function (e) {
  e.preventDefault();
});

(function () {
  const modal = document.getElementById("beta-modal");
  const confirmLink = document.getElementById("beta-confirm-download");
  const closeBtn = document.getElementById("beta-close");
  const cancelBtn = document.getElementById("beta-cancel");
  let lastTrigger = null;

  function openModal(trigger, targetUrl) {
    if (!modal || !confirmLink) return;
    lastTrigger = trigger || null;
    if (targetUrl) confirmLink.setAttribute("href", targetUrl);
    modal.setAttribute("data-open", "true");
    modal.setAttribute("aria-hidden", "false");
    confirmLink.focus();
  }

  function closeModal() {
    if (!modal) return;
    modal.setAttribute("data-open", "false");
    modal.setAttribute("aria-hidden", "true");
    if (lastTrigger && typeof lastTrigger.focus === "function") {
      lastTrigger.focus();
    }
  }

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

  // Pull latest public release URL & file size dynamically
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
          const tag = escapeText(rel.tag_name || rel.name || "Beta");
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
            '</div><span class="release-badge">' + (idx === 0 ? 'Latest Beta' : 'Archive') + '</span></div>' +
            '<p>' + escapeText((rel.body || "Beta release for Aurora desktop workbench.").slice(0, 260)) + '</p>' +
            (dlUrl ? '<div class="hero-actions" style="justify-content:flex-start;margin-top:16px"><a class="btn btn-primary" data-beta-download data-download-url="' + dlUrl + '" href="' + dlUrl + '">Download Windows Installer' + (sizeTxt ? ' (' + escapeText(sizeTxt) + ')' : '') + '</a></div>' : '') +
            '</article>'
          );
        }).join("");
      }
    })
    .catch(function () {});
})();

(function () {
  const section = document.querySelector(".recorded-workspace");
  if (!section) return;
  const previewName = "polymai-workspace-preview";
  const embeddedPreview = window.self !== window.top &&
    (window.name === previewName || new URLSearchParams(location.search).get("preview") === "workspace");
  if (embeddedPreview) {
    section.hidden = true;
    return;
  }
  const panel = section.querySelector(".recorded-composition");
  const cards = Array.from(section.querySelectorAll(".tour-card"));
  const overview = section.querySelector(".tour-base");
  const media = overview.closest(".workspace-media");
  if (media) {
    const preview = document.createElement("div");
    preview.className = "workspace-preview";
    preview.inert = true;
    const frame = document.createElement("iframe");
    frame.name = previewName;
    frame.title = "Live Polymai.com website";
    frame.loading = "lazy";
    frame.referrerPolicy = "no-referrer";
    frame.src = "https://polymai.com/?preview=workspace&v=embedded-permissions";
    preview.append(frame);
    media.append(preview);

    // Fit the desktop website inside the editor pane.
    const resize = new ResizeObserver(() => {
      const width = preview.clientWidth;
      if (!width) return;
      const viewport = Math.max(width, 1024);
      const scale = width / viewport;
      frame.style.width = viewport + "px";
      frame.style.height = Math.ceil(preview.clientHeight / scale) + "px";
      frame.style.transform = "scale(" + scale + ")";
    });
    resize.observe(preview);
  }
  const markers = cards.map((card, index) => {
    const marker = document.createElement("span");
    marker.className = "tour-marker";
    marker.id = card.id;
    card.removeAttribute("id");
    marker.setAttribute("aria-hidden", "true");
    marker.style.setProperty("--step-number", index + 1);
    section.append(marker);
    return marker;
  });
  section.style.setProperty("--step-count", cards.length);
  const mobile = window.matchMedia("(max-width: 700px)");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce), (max-height: 425px)");
  const ids = markers.map(marker => marker.id);
  let previous;
  let scheduled = false;
  function showSteps() {
    scheduled = false;
    if (!section.classList.contains("tour-ready")) return;
    const pinTop = parseFloat(getComputedStyle(panel).top);
    const count = markers.filter(marker => marker.getBoundingClientRect().top <= pinTop + 2).length;
    if (mobile.matches) {
      const travel = markers[0].getBoundingClientRect().top - section.getBoundingClientRect().top;
      const distance = pinTop - section.getBoundingClientRect().top;
      const progress = Math.max(0, Math.min(1, (distance + panel.offsetHeight * .42) / (panel.offsetHeight * .42 + travel * .75)));
      panel.style.setProperty("--window-entry", progress.toFixed(3));
    }
    if (count === previous) return;
    previous = count;
    cards.forEach((card, index) => {
      const shown = index < count && index >= count - (mobile.matches ? 2 : 3);
      card.classList.toggle("tour-current", index === count - 1);
      if (!shown && card.contains(document.activeElement)) overview.focus({ preventScroll: true });
      card.inert = !shown;
      card.classList.toggle("in-scene", shown);
    });
  }
  function onScroll() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(showSteps);
  }
  function setLayout() {
    const staticLayout = mobile.matches && calm.matches;
    section.classList.toggle("tour-ready", !staticLayout);
    section.classList.toggle("tour-static", staticLayout);
    cards.forEach((card, i) => {
      if (staticLayout) {
        markers[i].removeAttribute("id");
        card.id = ids[i];
        card.inert = false;
      } else {
        card.removeAttribute("id");
        markers[i].id = ids[i];
      }
    });
    previous = undefined;
    showSteps();
  }
  mobile.addEventListener("change", setLayout);
  calm.addEventListener("change", setLayout);
  setLayout();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  window.addEventListener("pageshow", onScroll);
})();

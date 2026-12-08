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
    frame.src = "https://polymai.com/?preview=workspace";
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
  section.classList.add("tour-ready");

  const visibleCardLimit = 3;
  let previous;
  let scheduled = false;
  function showSteps() {
    scheduled = false;
    const pinTop = parseFloat(getComputedStyle(panel).top);
    const count = markers.filter(marker => marker.getBoundingClientRect().top <= pinTop + 2).length;
    if (count === previous) return;
    previous = count;
    cards.forEach((card, index) => {
      const shown = index < count && index >= count - visibleCardLimit;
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
  showSteps();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  window.addEventListener("pageshow", onScroll);
})();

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
  const track = section.querySelector(".tour-cards");
  const mobile = window.matchMedia("(max-width: 700px)");
  const ids = markers.map(marker => marker.id);
  const pager = document.createElement("div");
  pager.className = "tour-pager";
  function arrow(text, label, delta) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.setAttribute("aria-label", label);
    button.addEventListener("click", () => {
      const index = Math.max(0, Math.min(cards.length - 1, active + delta));
      showCard(index);
    });
    return button;
  }
  const back = arrow("←", "Previous screenshot", -1);
  const next = arrow("→", "Next screenshot", 1);
  const counter = document.createElement("span");
  counter.setAttribute("role", "status");
  pager.append(back, counter, next);
  track.before(pager);
  let active = 0;
  function showCard(index) {
    active = Math.max(0, Math.min(cards.length - 1, index));
    cards.forEach((card, i) => { card.hidden = i !== active; });
    back.disabled = active === 0;
    next.disabled = active === cards.length - 1;
    counter.textContent = (active + 1) + " / " + cards.length;
  }
  let touchStart;
  let swiped = false;
  track.addEventListener("pointerdown", event => {
    swiped = false;
    touchStart = mobile.matches && event.isPrimary && event.pointerType !== "mouse"
      ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
  });
  track.addEventListener("pointercancel", () => { touchStart = null; });
  track.addEventListener("pointerup", event => {
    if (!touchStart || event.pointerId !== touchStart.id) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy) * 1.5) return;
    swiped = true;
    showCard(active + (dx < 0 ? 1 : -1));
  });
  track.addEventListener("click", event => {
    if (swiped && event.detail) {
      event.preventDefault();
      event.stopPropagation();
      swiped = false;
    }
  }, true);
  function jumpToHash() {
    const index = ids.indexOf(location.hash.slice(1));
    if (mobile.matches && index >= 0) {
      showCard(index);
      cards[index].scrollIntoView({ block: "start", behavior: "instant" });
    }
  }
  window.addEventListener("hashchange", jumpToHash);

  const visibleCardLimit = 3;
  let previous;
  let scheduled = false;
  function showSteps() {
    scheduled = false;
    if (mobile.matches) return;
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
  function setLayout() {
    section.classList.toggle("tour-ready", !mobile.matches);
    section.classList.toggle("tour-paged", mobile.matches);
    cards.forEach((card, i) => {
      if (mobile.matches) {
        markers[i].removeAttribute("id");
        card.id = ids[i];
        card.inert = false;
      } else {
        card.removeAttribute("id");
        card.hidden = false;
        markers[i].id = ids[i];
      }
    });
    if (mobile.matches) {
      showCard(active);
      jumpToHash();
    } else {
      touchStart = null;
      previous = undefined;
      showSteps();
    }
  }
  mobile.addEventListener("change", setLayout);
  setLayout();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  window.addEventListener("pageshow", onScroll);
})();

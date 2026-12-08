(function () {
  const app = window.Polymai || {};
  function initBuildFlow() {
    const story = document.querySelector(".workflow-story");
    if (!story) return;
    const spread = story.querySelector(".workflow-spread");
    const board = story.querySelector("[data-project-layers]");
    const caption = story.querySelector(".cycle-caption");
    const steps = Array.from(story.querySelectorAll(".cycle-step"));
    const headings = steps.map(step => step.querySelector("summary"));
    const layers = steps.map((step, index) => {
      const layer = board.querySelector(`[data-step="${step.dataset.step}"]`);
      layer.setAttribute("role", "button");
      layer.setAttribute("aria-label", headings[index].textContent.trim());
      layer.addEventListener("click", () => choose(index));
      layer.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          choose(index);
        }
      });
      return layer;
    });

    const scenes = layers.map(layer => Array.from(layer.querySelectorAll("[data-wave]"), node => ({
      node, wave: Number(node.dataset.wave) / 28
    })));
    const parts = layers.map(layer => layer.querySelector(".iso-parts"));
    const landingCover = story.querySelector("#flow-landing-cover use");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = window.matchMedia("(max-width: 700px)");
    const svg = board.closest("svg");
    const desktopViewBox = svg.getAttribute("viewBox");
    const progress = document.createElement("div");
    progress.className = "cycle-progress";
    progress.setAttribute("role", "group");
    progress.setAttribute("aria-label", "Build steps");
    const count = document.createElement("span");
    progress.append(count);
    const markers = headings.map((heading, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", "Step " + (i + 1) + ": " + heading.textContent.trim());
      button.addEventListener("click", () => choose(i));
      progress.append(button);
      return button;
    });
    steps[0].before(progress);
    story.style.setProperty("--flow-steps", steps.length);
    const arrivalEnd = 0.54;
    function draw(index, fraction, entry) {
      // Travel horizontally at hover height, then descend with the plate centred.
      const waitingForEntry = index === 0 && entry === 0;
      board.style.visibility = waitingForEntry ? "hidden" : "visible";
      const slide = Math.min(1, entry / (mobile.matches ? 0.65 : 0.55));
      const dropStart = mobile.matches ? 0.65 : 0.60;
      const drop = Math.max(0, (entry - dropStart) / (1 - dropStart));
      const landed = drop * drop * (3 - 2 * drop);
      // Keep the previous scene intact during the slide. As the lid lowers, its
      // rear contour progressively occludes tall panels that would project behind it.
      landingCover.setAttribute("y", String(-31 - 200 * (1 - landed)));
      const level = index === 0 ? 0 : index - 1 + landed;
      const hoverHeight = mobile.matches ? 24 : 62;
      const travelLeft = mobile.matches ? 1 - slide * slide * (3 - 2 * slide) : (1 - slide) ** 2;
      layers.slice(0, index + 1).forEach((layer, i) => {
        const incoming = i === index && !waitingForEntry;
        const remaining = incoming ? travelLeft : 0;
        const x = -(mobile.matches ? 145 : 520) * remaining;
        // On phones, approach from farther away and grow around the plate centre (260, 108).
        const scale = mobile.matches ? 1 - 0.5 * remaining : 1;
        layer.style.opacity = mobile.matches && incoming ? Math.min(1, entry / 0.09) : 1;
        const y = 157 + level * 14 - i * 31 - (incoming ? hoverHeight * (1 - landed) : 0);
        const tx = x + (1 - scale) * 260;
        const ty = y + (1 - scale) * 108;
        layer.setAttribute("transform", `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale})`);
      });
      const assembly = Math.max(0, (fraction - arrivalEnd) / (1 - arrivalEnd));
      scenes[index].forEach(({ node, wave }) => {
        const time = Math.max(0, Math.min(1, (assembly - wave * 0.48) / 0.48));
        const raised = wave < 0.15 ? 0 : (1 - time * time * (3 - 2 * time));
        const lift = (36 + wave * 82) * (mobile.matches ? 0.35 : 1);
        node.setAttribute("transform", `translate(0 ${(-raised * lift).toFixed(2)})`);
      });
    }
    let current = -1;
    let pending = false;
    let playback = 0;
    let playbackScrollY = 0;
    function select(index, fraction = 1, entry = Math.min(1, fraction / arrivalEnd)) {
      draw(index, fraction, entry);
      if (current === index) return;
      current = index;
      steps.forEach((step, i) => {
        // A fast scroll or direct selection can skip the last frame of an earlier scene.
        // Leave those parts on their plate; later SVG layers cover them as they arrive.
        if (i < index) scenes[i].forEach(({ node }) => node.removeAttribute("transform"));
        if (i === index - 1) parts[i].setAttribute("clip-path", "url(#flow-landing-cover)");
        else if (i < index) parts[i].setAttribute("clip-path", "url(#flow-covered-parts)");
        else parts[i].removeAttribute("clip-path");
        step.open = i === index;
        markers[i].setAttribute("aria-pressed", String(i === index));
        layers[i].classList.toggle("is-active", i === index);
        layers[i].setAttribute("aria-pressed", String(i === index));
        layers[i].setAttribute("display", i <= index ? "inline" : "none");
        layers[i].setAttribute("tabindex", i <= index ? "0" : "-1");
      });
      caption.querySelector("strong").textContent = steps[index].querySelector("small strong").textContent;
      count.textContent = "Step " + (index + 1) + " of " + steps.length;
      story.dataset.activeFlow = steps[index].dataset.step;
    }
    function geometry() {
      const bounds = story.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(spread).top);
      return { distance: top - bounds.top, start: window.scrollY + bounds.top - top,
        stride: (story.clientHeight - spread.offsetHeight) / steps.length };
    }
    function readScroll() {
      pending = false;
      if (playback && Math.abs(window.scrollY - playbackScrollY) < 2) return;
      cancelAnimationFrame(playback);
      playback = 0;
      if (!story.classList.contains("is-pinned")) {
        draw(current, 1, 1);
        return;
      }
      const { distance, stride } = geometry();
      if (stride <= 0) return;
      const position = Math.max(0, Math.min(steps.length, distance / stride));
      const index = Math.min(steps.length - 1, Math.floor(position));
      const elapsed = position - index;
      const fraction = mobile.matches ? Math.min(1, elapsed / 0.8) : elapsed;
      // Slide the first plate in as the section comes into view, so a direct anchor shows it docked.
      const approach = Math.max(0, Math.min(1, 1 + distance / (spread.offsetHeight * 0.55)));
      select(index, fraction, index === 0 ? approach : Math.min(1, fraction / arrivalEnd));
    }
    function queueScroll() {
      if (!pending) {
        pending = true;
        requestAnimationFrame(readScroll);
      }
    }
    function choose(index) {
      const animate = index !== current && !reducedMotion.matches;
      cancelAnimationFrame(playback);
      playback = 0;
      select(index);
      if (story.classList.contains("is-pinned")) {
        const { start, stride } = geometry();
        window.scrollTo({ top: start + (index + 0.98) * stride, behavior: "instant" });
      }
      if (animate) {
        playbackScrollY = window.scrollY;
        const start = performance.now();
        function frame(now) {
          const fraction = Math.min(1, (now - start) / 1100);
          draw(index, fraction, Math.min(1, fraction / arrivalEnd));
          playback = fraction < 1 ? requestAnimationFrame(frame) : 0;
        }
        draw(index, 0, 0);
        playback = requestAnimationFrame(frame);
      }
    }
    headings.forEach((heading, index) => {
      heading.addEventListener("click", event => {
        event.preventDefault();
        choose(index);
      });
      heading.addEventListener("keydown", event => {
        const next = { ArrowDown: (index + 1) % steps.length,
          ArrowUp: (index + steps.length - 1) % steps.length, Home: 0, End: steps.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        headings[next].focus({ preventScroll: true });
        choose(next);
      });
    });
    function fit() {
      if (reducedMotion.matches) {
        cancelAnimationFrame(playback);
        playback = 0;
      }
      svg.setAttribute("viewBox", mobile.matches ? "0 16 520 451" : desktopViewBox);
      const header = document.querySelector("[data-nav-header]");
      const available = window.innerHeight - (header?.offsetHeight || 0);
      story.classList.toggle("is-pinned", spread.offsetHeight <= available + 1 &&
        !reducedMotion.matches);
      if (story.classList.contains("is-pinned")) queueScroll();
      else if (!playback) draw(current, 1, 1);
    }
    select(0);
    story.classList.add("is-ready");
    fit();
    if ("ResizeObserver" in window) new ResizeObserver(fit).observe(spread);
    window.addEventListener("scroll", queueScroll, { passive: true });
    window.addEventListener("resize", fit);
    window.addEventListener("pageshow", fit);
    mobile.addEventListener("change", fit);
    reducedMotion.addEventListener("change", fit);
  }
  app.buildFlow = { initBuildFlow };
  window.Polymai = app;
})();


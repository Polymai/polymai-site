(() => {
  const poster = document.querySelector(".m365-film-poster");
  if (!poster) return;
  const player = poster.nextElementSibling;
  const externalLabel = poster.getAttribute("aria-label");
  const allowsMedia = () => window.Polymai?.cookies?.allows("media");

  function sync() {
    const inline = allowsMedia();
    poster.querySelector(".m365-duration span").hidden = !!inline;
    poster.setAttribute("aria-label", inline ? "Play nine apps built with Polymai (4 minutes 11 seconds)" : externalLabel);
    if (!inline && !player.hidden) {
      player.removeAttribute("src");
      player.hidden = true;
      poster.hidden = false;
    }
  }

  poster.addEventListener("click", event => {
    if (!allowsMedia() || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    player.src = "https://www.youtube-nocookie.com/embed/kWgwoCgJDVQ?autoplay=1&playsinline=1";
    poster.hidden = true;
    player.hidden = false;
    player.focus({preventScroll: true});
  });
  window.addEventListener("polymai-cookie-change", sync);
  sync();
})();

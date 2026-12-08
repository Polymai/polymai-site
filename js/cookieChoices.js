(() => {
  const app = window.Polymai;
  const key = app.config.storageKey("cookie-choices-v1");
  const day = 86400000;
  const embedded = window.self !== window.top;
  let choice = read();
  let banner, dialog, media, gallery;
  let expiryTimer;

  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (value && typeof value.media === "boolean" && typeof value.gallery === "boolean" &&
          Number.isFinite(value.until) && value.until > Date.now()) return value;
    } catch { /* Optional storage stays off when browser storage is unavailable. */ }
    return null;
  }
  function allows(purpose) {
    return !embedded && choice?.until > Date.now() && choice[purpose] === true;
  }
  function clearGallery() {
    try {
      for (const name of ["gallery-filters", "gallery-index:v2", "gallery-refresh-trigger:v1"]) {
        localStorage.removeItem(app.config.storageKey(name));
      }
    } catch { /* Storage may be disabled. */ }
  }
  function update() {
    const video = document.querySelector("iframe[data-video-src]");
    if (video) {
      const allow = allows("media");
      if (allow && !video.hasAttribute("src")) video.src = video.dataset.videoSrc;
      if (!allow) video.removeAttribute("src");
      video.hidden = !allow;
      document.querySelector("[data-video-choice]").hidden = allow;
    }
    if (banner) banner.hidden = !!choice || dialog.open;
    clearTimeout(expiryTimer);
    if (choice) expiryTimer = setTimeout(sync, Math.min(day, Math.max(1, choice.until - Date.now())));
    window.dispatchEvent(new Event("polymai-cookie-change"));
  }
  function save(externalMedia, galleryStorage) {
    choice = {media: externalMedia, gallery: galleryStorage, until: Date.now() + 180 * day};
    try { localStorage.setItem(key, JSON.stringify(choice)); } catch { /* Keep this page's choice in memory. */ }
    if (!galleryStorage) clearGallery();
    if (dialog.open) dialog.close();
    update();
  }
  function sync() {
    choice = read();
    if (!embedded && !allows("gallery")) clearGallery();
    update();
  }
  function openSettings() {
    if (!dialog || dialog.open) return;
    media.checked = allows("media");
    gallery.checked = allows("gallery");
    banner.hidden = true;
    dialog.showModal();
  }
  function init() {
    if (embedded) { update(); return; }
    if (!allows("gallery")) clearGallery();
    document.body.insertAdjacentHTML("beforeend", `
      <section hidden class="cookie-banner" aria-labelledby="cookie-title">
        <div><h2 id="cookie-title">Cookies and privacy</h2>
        <p>Choose whether to remember your gallery settings and load videos and app previews from other sites.</p></div>
        <div class="cookie-actions"><button type="button" data-choice="necessary">Necessary only</button>
        <button type="button" data-choice="all">Allow all</button>
        <button type="button" class="cookie-customize" data-cookie-settings>Customize</button></div>
      </section>
      <dialog class="cookie-dialog" aria-labelledby="cookie-settings-title">
        <h2 id="cookie-settings-title">Cookie settings</h2>
        <p>We use necessary storage for sign-in, your chosen theme and this privacy choice. We remember your choice for 180 days. You can change it in the footer.</p>
        <label><input type="checkbox" name="external-media"><span><strong>External media</strong>YouTube and the sites hosting demo apps receive your IP address when loaded and may store identifiers according to their own policies. You can also open a demo directly.</span></label>
        <label><input type="checkbox" name="gallery-storage"><span><strong>Gallery preferences and cache</strong>Save your last search and filters, the app list and its refresh time on this device. Turning this off clears those saved items.</span></label>
        <p class="cookie-storage-note">Withdrawing permission stops future embeds. To clear data already stored by another site, use your browser’s site-data settings.</p>
        <div class="cookie-actions"><button type="button" data-choice="save">Save choices</button>
        <button type="button" data-choice="close">Cancel</button></div>
      </dialog>`);
    banner = document.querySelector(".cookie-banner");
    dialog = document.querySelector(".cookie-dialog");
    media = dialog.querySelector('[name="external-media"]');
    gallery = dialog.querySelector('[name="gallery-storage"]');
    const footer = document.querySelector(".footer-links");
    footer?.insertAdjacentHTML("beforeend", `
      <button type="button" class="cookie-footer" data-cookie-settings aria-label="Cookie settings" title="Cookie settings" aria-haspopup="dialog">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
          <path d="M21.5 11.6a5.1 5.1 0 0 1-5.8-4.5 4.7 4.7 0 0 1-4.6-4.5A9.5 9.5 0 1 0 21.5 11.6Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
          <g fill="currentColor"><circle cx="7.5" cy="10" r="1.2"/><circle cx="10.5" cy="16.5" r="1.3"/><circle cx="14" cy="12.5" r="1"/></g>
        </svg>
      </button>`);
    document.addEventListener("click", event => {
      if (event.target.closest("[data-cookie-settings]")) { openSettings(); return; }
      const action = event.target.closest("[data-choice]")?.dataset.choice;
      if (action === "necessary") save(false, false);
      if (action === "all") save(true, true);
      if (action === "save") save(media.checked, gallery.checked);
      if (action === "close") dialog.close();
    });
    dialog.addEventListener("close", () => { banner.hidden = !!choice; });
    update();
  }
  app.cookies = {allows};
  window.addEventListener("storage", event => { if (!event.key || event.key === key) sync(); });
  window.addEventListener("pageshow", event => { if (event.persisted) sync(); });
  document.addEventListener("DOMContentLoaded", init, {once:true});
})();

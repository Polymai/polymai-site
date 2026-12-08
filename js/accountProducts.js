(function () {
  const productLinks = Array.from(document.querySelectorAll(".account-product-tabs a"));
  const menu = document.getElementById("accountMenu");
  const trigger = menu.querySelector("summary");
  const messages = menu.querySelector('a[href="#messages"]');
  const links = [...productLinks, messages];
  const storageKey = "polymai.account.product";

  function show(id) {
    for (const link of links) {
      const panel = document.getElementById(link.hash.slice(1));
      const active = panel.id === id;
      panel.hidden = !active;
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    menu.classList.toggle("is-current", id === "messages");
    try { sessionStorage.setItem(storageKey, id); } catch { /* Optional preference. */ }
  }

  function restore() {
    const target = document.getElementById(location.hash.slice(1));
    const section = target?.closest(".account-grid-section");
    let saved;
    try { saved = sessionStorage.getItem(storageKey); } catch { /* Optional preference. */ }
    const checkout = new URLSearchParams(location.search).has("checkout");
    const id = section?.id || (checkout ? "vs-code" : history.state?.accountProduct || saved);
    const active = links.some(link => link.hash === "#" + id) ? id : "teams-downloads";
    show(active);
    menu.open = false;
    history.replaceState({ ...history.state, accountProduct: active }, "");
  }

  for (const link of links) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      const id = link.hash.slice(1);
      if (!link.hasAttribute("aria-current") || location.hash !== link.hash) {
        history.pushState({ ...history.state, accountProduct: id }, "", link.hash);
      }
      show(id);
      menu.open = false;
      if (link === messages) document.getElementById(id).focus({ preventScroll: true });
    });
  }

  productLinks.forEach((link, index) => {
    link.addEventListener("keydown", event => {
      const last = productLinks.length - 1;
      const targets = { ArrowLeft: (index + last) % productLinks.length, ArrowRight: (index + 1) % productLinks.length, Home: 0, End: last };
      if (!Object.hasOwn(targets, event.key)) return;
      event.preventDefault();
      const next = productLinks[targets[event.key]];
      next.focus();
      next.click();
    });
  });

  menu.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      event.preventDefault();
      menu.open = false;
      trigger.focus();
    }
  });
  menu.addEventListener("click", event => {
    if (event.target.closest("button")) {
      menu.open = false;
      trigger.focus();
    }
  });
  function closeOutside(event) {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  }
  document.addEventListener("click", closeOutside);
  document.addEventListener("focusin", closeOutside);
  restore();
  window.addEventListener("popstate", restore);
  window.addEventListener("hashchange", restore);
})();

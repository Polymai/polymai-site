(function () {
  const tabs = Array.from(document.querySelectorAll(".account-product-tabs [role=tab]"));
  const storageKey = "polymai.account.product";

  function show(product) {
    tabs.forEach((tab) => {
      const panel = document.getElementById(tab.getAttribute("aria-controls"));
      const selected = panel.id === product;
      panel.hidden = !selected;
      tab.tabIndex = selected ? 0 : -1;
      tab.setAttribute("aria-selected", String(selected));
    });
    try { sessionStorage.setItem(storageKey, product); } catch { /* Optional preference. */ }
  }

  function restore() {
    const fragment = location.hash.slice(1);
    let saved;
    try { saved = sessionStorage.getItem(storageKey); } catch { /* Storage may be disabled. */ }
    const checkout = new URLSearchParams(location.search).has("checkout");
    const linkedPanel = document.getElementById(fragment)?.closest('[role="tabpanel"]');
    const product = linkedPanel?.id || (checkout ? "vs-code" : history.state?.accountProduct || saved);
    const active = tabs.some(tab => tab.getAttribute("aria-controls") === product) ? product : "teams-downloads";
    show(active);
    history.replaceState({ ...history.state, accountProduct: active }, "");
  }

  function select(tab) {
    const product = tab.getAttribute("aria-controls");
    if (tab.getAttribute("aria-selected") === "true") return;
    history.pushState({ ...history.state, accountProduct: product }, "", "#" + product);
    show(product);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", (event) => {
      const targets = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      };
      if (!Object.hasOwn(targets, event.key)) return;
      event.preventDefault();
      const next = tabs[targets[event.key]];
      next.focus();
      select(next);
    });
  });
  restore();
  window.addEventListener("popstate", restore);
  window.addEventListener("hashchange", restore);
})();

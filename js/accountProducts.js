(function () {
  const host = document.querySelector("[data-account-navigation]");
  const page = document.body.dataset.accountPage;
  const legacyPages = {
    "#vs-code": "account-vscode.html",
    "#messages": "sent-messages.html",
    "#my-apps": "account-apps.html",
    "#connection-tokens": "account-keys.html",
    "#plan-usage": "account-plan.html",
    "#billingPanel": "account-plan.html#billingPanel"
  };
  function redirectOldLink() {
    if (page !== "account.html") return false;
    const target = Object.hasOwn(legacyPages, location.hash) ? legacyPages[location.hash] :
      (new URLSearchParams(location.search).has("checkout") ? "account-plan.html" : "");
    if (!target) return false;
    const url = new URL(target, location.href);
    url.search = location.search;
    location.replace(url.href);
    return true;
  }
  if (redirectOldLink()) return;
  window.addEventListener("hashchange", redirectOldLink);
  host.innerHTML = `<div class="account-product-switch">
        <nav class="account-product-tabs" aria-label="Products">
          <a id="tab-m365" href="account.html"><svg class="account-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/></svg>Microsoft 365</a>
          <a id="tab-vscode" href="account-vscode.html"><svg class="account-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m7 7-5 5 5 5m10-10 5 5-5 5m-4-14-2 18"/></svg>VS Code extension</a>
        </nav>
        <details class="account-menu" id="accountMenu">
          <summary aria-label="Account menu" title="Account menu">
            <span class="account-menu-mark" aria-hidden="true"></span>
            <span class="account-menu-label">Menu</span>
          </summary>
          <div class="account-menu-popover">
            <div class="account-menu-identity">
              <strong id="accountEmail"></strong>
              <span id="workspaceName"></span>
              <span>Workspace members &middot; <span id="memberCount"></span></span>
            </div>
            <nav aria-label="Account pages">
              <a href="account.html">Microsoft 365</a>
              <a href="account-vscode.html">VS Code extension</a>
              <a href="sent-messages.html">Messages</a>
              <a href="account-apps.html">My apps</a>
              <a href="account-keys.html">VS Code connection keys</a>
              <a href="account-plan.html">Plan and usage</a>
            </nav>
            <button type="button" id="refreshAccountButton">Refresh account</button>
            <button type="button" id="signOutButton">Sign out</button>
          </div>
        </details>
      </div>`;
  const menu = document.getElementById("accountMenu");
  const trigger = menu.querySelector("summary");
  const productLinks = Array.from(host.querySelectorAll(".account-product-tabs a"));
  for (const link of host.querySelectorAll("a[href]")) {
    if (link.getAttribute("href") === page) link.setAttribute("aria-current", "page");
  }
  menu.classList.toggle("is-current", !productLinks.some(link => link.hasAttribute("aria-current")));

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
  window.addEventListener("pageshow", event => {
    if (event.persisted) menu.open = false;
  });
})();

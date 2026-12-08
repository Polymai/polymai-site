(function () {
  const root = window.Polymai || {};
  let lastSummary = null;
  let loadingDepth = 0;
  const appsPerPage = 20;
  let registeredApps = [];
  let appRequest = 0;

  function qs(id) {
    return document.getElementById(id);
  }

  function setText(id, value) {
    const el = qs(id);
    if (el) el.textContent = String(value ?? "");
  }

  function setStatus(message, state) {
    const status = qs("accountStatus");
    if (!status) return;
    const textEl = status.querySelector(".account-status-text") || status;
    textEl.textContent = message || "";
    status.classList.toggle("is-success", state === "success");
    status.classList.toggle("is-error", state === "error");
    status.classList.toggle("is-warning", state === "warning");
  }

  function setButtonsDisabled(disabled) {
    document.querySelectorAll("#billingPortalButton, #refreshInvoicesButton, #refreshAccountButton, #signOutButton, #refreshPluginTokensButton, #createPluginTokenButton, #copyPluginTokenButton, [data-token-revoke]").forEach((button) => {
      button.disabled = !!disabled;
      button.setAttribute("aria-busy", disabled ? "true" : "false");
    });
  }

  function showLoader(title, detail) {
    loadingDepth += 1;
    const overlay = qs("accountLoadingOverlay");
    if (!overlay) return;
    setText("accountLoadingTitle", title || "Loading account");
    setText("accountLoadingDetail", detail || "Syncing your package, new-app allowance, recent apps, and extension access.");
    overlay.hidden = false;
    overlay.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("account-is-loading");
    setButtonsDisabled(true);
  }

  function hideLoader(force) {
    loadingDepth = force ? 0 : Math.max(0, loadingDepth - 1);
    if (loadingDepth > 0) return;
    const overlay = qs("accountLoadingOverlay");
    if (overlay) {
      overlay.hidden = true;
      overlay.setAttribute("aria-hidden", "true");
    }
    document.documentElement.classList.remove("account-is-loading");
    setButtonsDisabled(false);
  }

  function formatDate(value) {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "-";
    return new Intl.DateTimeFormat("en", { year: "numeric", month: "short", day: "2-digit" }).format(date);
  }

  function formatMoney(cents, currency) {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: String(currency || "eur").toUpperCase(),
    }).format(Number(cents || 0) / 100);
  }

  function planName(slug) {
    const value = String(slug || "free").toLowerCase();
    if (value === "pro") return "Pro";
    if (value === "studio") return "Studio";
    return "Free";
  }

  function renderApps(apps) {
    const list = qs("appsList");
    if (!list) return;
    if (!apps || !apps.length) {
      list.innerHTML = '<div class="account-empty">No apps are registered to this account yet.</div>';
      return;
    }
    list.innerHTML = apps.map((app) => {
      const title = app.display_name || app.app_key || "Untitled app";
      const key = app.app_key || "";
      return `
        <article class="account-row">
          <div>
            <strong>${escapeHtml(title)}</strong>
            <span>${escapeHtml(key)}</span>
          </div>
          <div>
            <span class="account-pill">${escapeHtml(app.status || "created")}</span>
            <span>${formatDate(app.created_at)}</span>
          </div>
        </article>
      `;
    }).join("");
  }

  async function loadApps(reset = false) {
    const accountId = lastSummary?.account?.id;
    if (!accountId) return;
    const request = ++appRequest;
    const button = qs("loadMoreApps");
    button.disabled = true;
    if (reset) {
      registeredApps = [];
      qs("appsList").textContent = "";
      setText("totalApps", "—");
      button.hidden = true;
    }
    setText("appsStatus", "Loading apps…");
    try {
      const last = registeredApps.at(-1);
      let query = root.auth.getClient().schema("polymai").from("apps")
        .select("id, app_key, display_name, status, created_at", last ? {} : { count: "exact" })
        .eq("account_id", accountId)
        .order("created_at", { ascending: false }).order("id", { ascending: false })
        .limit(appsPerPage + 1);
      if (last) {
        query = query.or(`created_at.lt.${last.created_at},and(created_at.eq.${last.created_at},id.lt.${last.id})`);
      }
      const { data, count, error } = await query;
      if (request !== appRequest) return;
      if (error || !Array.isArray(data)) throw new Error("app_list_unavailable");
      registeredApps.push(...data.slice(0, appsPerPage));
      renderApps(registeredApps);
      if (count != null) setText("totalApps", count);
      button.hidden = data.length <= appsPerPage;
      button.textContent = "Show more apps";
      setText("appsStatus", registeredApps.length ? `${registeredApps.length} ${registeredApps.length === 1 ? "app" : "apps"} shown` : "");
      return true;
    } catch {
      if (request !== appRequest) return;
      setText("appsStatus", "Could not load your registered apps. Try again.");
      button.textContent = "Retry";
      button.hidden = false;
      return false;
    } finally {
      if (request === appRequest) button.disabled = false;
    }
  }

  function renderInvoices(invoices) {
    const list = qs("invoiceList");
    if (!list) return;
    if (!invoices || !invoices.length) {
      list.innerHTML = '<div class="account-empty">No receipts are available for this account yet.</div>';
      return;
    }
    list.innerHTML = invoices.map((invoice) => {
      const amount = formatMoney(invoice.amount_paid_cents || invoice.amount_due_cents, invoice.currency);
      const pdf = invoice.invoice_pdf ? `<a href="${escapeAttr(invoice.invoice_pdf)}" target="_blank" rel="noreferrer">PDF</a>` : "";
      const hosted = invoice.hosted_invoice_url ? `<a href="${escapeAttr(invoice.hosted_invoice_url)}" target="_blank" rel="noreferrer">Open</a>` : "";
      return `
        <article class="account-row">
          <div>
            <strong>${amount}</strong>
            <span>${formatDate(invoice.issued_at || invoice.created_at)}</span>
          </div>
          <div>
            <span class="account-pill">${escapeHtml(invoice.status || "unknown")}</span>
            <span class="account-links">${hosted}${pdf}</span>
          </div>
        </article>
      `;
    }).join("");
  }

  function renderPluginTokens(tokens) {
    const list = qs("pluginTokensList");
    if (!list) return;
    const rows = Array.isArray(tokens) ? tokens : [];
    if (!rows.length) {
      list.innerHTML = '<div class="account-empty">No connection tokens yet. Create one to register new apps here.</div>';
      return;
    }
    const sorted = rows.slice().sort((a, b) => (a.revoked_at ? 1 : 0) - (b.revoked_at ? 1 : 0));
    list.innerHTML = sorted.map((token) => {
      const revoked = !!token.revoked_at;
      const bound = !!token.bound_at;
      const status = revoked ? "revoked" : bound ? "bound" : "unbound";
      const statusLabel = revoked ? "Revoked" : bound ? "Connected" : "Ready to connect";
      const mask = token.token_prefix ? `${token.token_prefix}…${token.token_last4 || ""}` : "—";
      const usage = token.last_used_at ? `Last used ${formatDate(token.last_used_at)}` : "Not used yet";
      const revokeButton = revoked
        ? ""
        : `<button class="button button-secondary" type="button" data-token-revoke="${escapeAttr(token.id || "")}">Revoke</button>`;
      return `
        <article class="account-row account-token-row${revoked ? " is-revoked" : ""}">
          <div>
            <strong>${escapeHtml(token.name || "VS Code extension")}</strong>
            <span class="account-token-mask">${escapeHtml(mask)}</span>
            <span>${escapeHtml(usage)}</span>
          </div>
          <div>
            <span class="account-pill account-pill--${status}">${escapeHtml(statusLabel)}</span>
            ${revokeButton}
          </div>
        </article>
      `;
    }).join("");
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/`/g, "&#096;");
  }

  function renderSummary(summary) {
    lastSummary = summary;
    const entitlement = summary.entitlement || {};
    const stats = summary.stats || {};
    const account = summary.account || {};
    const user = summary.user || {};
    const used = Number(entitlement.apps_used || 0);
    const limit = Number(entitlement.apps_limit || 0);
    const pct = limit > 0 ? Math.max(0, Math.min(100, Math.round((used / limit) * 100))) : 0;
    const currentPlan = String(entitlement.plan_slug || "free").toLowerCase();
    const paidAccount = currentPlan === "pro" || currentPlan === "studio";
    const invoices = Array.isArray(stats.invoices) ? stats.invoices : [];
    const hasBillingHistory = paidAccount || invoices.length > 0;

    const email = user.email || "";
    const workspaceLabel = account.name && account.name !== email ? account.name : "Personal workspace";
    setText("accountEmail", email || "-");
    setText("appsAccountEmail", email || "this account");
    setText("workspaceName", workspaceLabel);
    setText("planName", planName(currentPlan));
    setText("subscriptionStatus", entitlement.subscription_status || "free");
    setText(
      "planAvailabilityNote",
      paidAccount
        ? `${planName(currentPlan)} remains active for this account. New paid purchases are not currently available.`
        : "Free is the only package you can start today. Pro and Studio are planned, with no published price or launch date."
    );
    setText("quotaUsed", used);
    setText("quotaLimit", limit);
    setText("quotaRemaining", Number(entitlement.apps_remaining || 0));
    setText("totalApps", stats.totalApps ?? "—");
    setText("periodEnd", formatDate(entitlement.period_end));
    setText("memberCount", Array.isArray(stats.members) ? stats.members.length : 1);

    const progress = qs("quotaProgress");
    if (progress) progress.style.width = pct + "%";
    const portal = qs("billingPortalButton");
    const billingPanel = qs("billingPanel");
    if (portal) portal.hidden = !hasBillingHistory;
    if (billingPanel) billingPanel.hidden = !hasBillingHistory;
    renderInvoices(invoices);
  }

  async function loadSummary(message) {
    setStatus(message || "Loading account...", "warning");
    showLoader(
      message || "Loading account",
      "Syncing your package, new-app allowance, recent apps, and extension access."
    );
    try {
      const summary = await root.auth.callAction("account.summary", {}, { timeoutMs: 18000 });
      renderSummary(summary);
      const appsLoaded = !qs("appsList") || await loadApps(true);
      if (appsLoaded) setStatus("Account is up to date.", "success");
      else setStatus("Account loaded. Check My apps to retry loading your list.", "warning");
    } catch (error) {
      if (/sign in/i.test(String(error && error.message || error))) {
        root.auth.requireSignIn();
        return;
      }
      setStatus(error instanceof Error ? error.message : "Could not load the account yet.", "error");
    } finally {
      hideLoader();
    }
  }

  async function loadPluginTokens(message) {
    if (message) setStatus(message, "warning");
    const list = qs("pluginTokensList");
    if (list) list.innerHTML = '<div class="account-empty">Loading extension tokens...</div>';
    try {
      const result = await root.auth.callAction("plugin-token.list", {}, { timeoutMs: 12000 });
      renderPluginTokens(result.tokens || []);
      if (message) setStatus("Extension tokens refreshed.", "success");
    } catch (error) {
      if (/sign in/i.test(String(error && error.message || error))) {
        root.auth.requireSignIn();
        return;
      }
      if (list) list.innerHTML = '<div class="account-empty">Could not load extension tokens yet.</div>';
      setStatus(error instanceof Error ? error.message : "Could not load extension tokens yet.", "error");
    }
  }

  async function createPluginToken() {
    const nameInput = qs("pluginTokenName");
    const createButton = qs("createPluginTokenButton");
    const name = nameInput ? String(nameInput.value || "").trim() : "";
    setStatus("Creating extension connection token...", "warning");
    showLoader("Creating connection token", "Preparing a token for one VS Code installation.");
    try {
      if (createButton) createButton.disabled = true;
      const result = await root.auth.callAction("plugin-token.create", { name }, { timeoutMs: 12000 });
      const panel = qs("createdPluginTokenPanel");
      const tokenInput = qs("createdPluginToken");
      if (tokenInput) tokenInput.value = result.token || "";
      if (panel) panel.hidden = false;
      setStatus("Connection token created. Copy it into the VS Code extension.", "success");
      await loadPluginTokens("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not create an extension token yet.", "error");
    } finally {
      if (createButton) createButton.disabled = false;
      hideLoader();
    }
  }

  async function revokePluginToken(id) {
    const tokenId = String(id || "").trim();
    if (!tokenId) return;
    setStatus("Revoking extension connection token...", "warning");
    showLoader("Revoking connection token", "Disconnecting this token from future account reporting.");
    try {
      await root.auth.callAction("plugin-token.revoke", { id: tokenId }, { timeoutMs: 12000 });
      setStatus("Extension connection token revoked.", "success");
      await loadPluginTokens("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not revoke the extension token yet.", "error");
    } finally {
      hideLoader();
    }
  }

  async function copyCreatedPluginToken() {
    const input = qs("createdPluginToken");
    const token = input ? String(input.value || "") : "";
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setStatus("Connection token copied.", "success");
    } catch {
      if (input) {
        input.focus();
        input.select();
      }
      setStatus("Select and copy the connection token.", "warning");
    }
  }

  async function openBillingPortal() {
    setStatus("Opening billing...", "warning");
    showLoader("Opening billing", "Preparing your secure billing portal session.");
    let redirecting = false;
    try {
      const result = await root.auth.callAction("billing.portal", {}, { timeoutMs: 18000 });
      if (result.url) {
        setText("accountLoadingTitle", "Redirecting to billing");
        setText("accountLoadingDetail", "Keep this tab open while the billing portal loads.");
        redirecting = true;
        window.location.href = result.url;
        return;
      }
      setStatus("Billing portal did not return a redirect URL.", "error");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not open billing yet.", "error");
    } finally {
      if (!redirecting) hideLoader();
    }
  }

  async function refreshInvoices() {
    setStatus("Refreshing receipts...", "warning");
    showLoader("Refreshing receipts", "Syncing paid invoices and package status.");
    try {
      const result = await root.auth.callAction("billing.invoices", {}, { timeoutMs: 20000 });
      renderInvoices(result.invoices || []);
      setStatus(result.synced ? "Receipts and package status synced." : "Receipt list refreshed.", "success");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not refresh receipts yet.", "error");
    } finally {
      hideLoader();
    }
  }

  async function initAccount() {
    if (!qs("accountMenu")) return;
    try {
      const session = await root.auth.getSession();
      if (!session) {
        root.auth.requireSignIn();
        return;
      }
      root.auth.getClient().auth.onAuthStateChange((_event, current) => {
        if (current?.user?.id !== session.user.id) {
          document.getElementById("main").replaceChildren();
          root.auth.requireSignIn();
        }
      });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Auth is not ready yet.", "error");
      return;
    }

    if (document.body.dataset.accountPage === "account.html" && root.auth.resumeAccountPage()) return;
    root.releaseDownloads?.init();
    qs("loadMoreApps")?.addEventListener("click", async () => {
      const loaded = await loadApps();
      if (loaded && qs("accountStatus").classList.contains("is-warning")) {
        setStatus("Registered apps refreshed.", "success");
      }
    });
    const portal = qs("billingPortalButton");
    if (portal) portal.addEventListener("click", openBillingPortal);
    const refresh = qs("refreshInvoicesButton");
    if (refresh) refresh.addEventListener("click", refreshInvoices);
    const reload = qs("refreshAccountButton");
    if (reload) reload.addEventListener("click", () => window.location.reload());
    const refreshTokens = qs("refreshPluginTokensButton");
    if (refreshTokens) refreshTokens.addEventListener("click", () => loadPluginTokens("Refreshing extension tokens..."));
    const createToken = qs("createPluginTokenButton");
    if (createToken) createToken.addEventListener("click", createPluginToken);
    const copyToken = qs("copyPluginTokenButton");
    if (copyToken) copyToken.addEventListener("click", copyCreatedPluginToken);
    const tokenList = qs("pluginTokensList");
    if (tokenList) {
      tokenList.addEventListener("click", (event) => {
        const button = event.target && event.target.closest ? event.target.closest("[data-token-revoke]") : null;
        if (button) revokePluginToken(button.getAttribute("data-token-revoke"));
      });
    }
    const signOut = qs("signOutButton");
    if (signOut) {
      signOut.addEventListener("click", async () => {
        await root.auth.signOut();
        window.location.href = root.auth.pageUrl("login.html");
      });
    }

    const params = new URLSearchParams(window.location.search);
    await loadSummary(params.get("checkout") === "success" ? "Checkout completed. Syncing account..." : "");
    if (qs("pluginTokensList")) await loadPluginTokens("");
  }

  document.addEventListener("DOMContentLoaded", initAccount);
})();

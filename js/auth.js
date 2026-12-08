(function () {
  const root = window.Polymai || {};
  const config = root.config || {};
  let client = null;

  function getClient() {
    if (client) return client;
    if (!window.supabase || !window.supabase.createClient) {
      throw new Error("Supabase Auth library is not loaded.");
    }
    const supabaseConfig = config.supabase || {};
    if (!supabaseConfig.url || !supabaseConfig.anonKey) {
      throw new Error("Supabase Auth is not configured yet.");
    }
    client = window.supabase.createClient(supabaseConfig.url, supabaseConfig.anonKey, {
      auth: {
        storageKey: supabaseConfig.authStorageKey || config.storageKey?.("auth"),
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    return client;
  }

  function isLocalPreview() {
    try {
      return /^(127\.0\.0\.1|localhost)$/i.test(window.location.hostname || "");
    } catch {
      return false;
    }
  }

  function pageUrl(path) {
    const supabaseConfig = config.supabase || {};
    const baseUrl = isLocalPreview()
      ? window.location.href
      : supabaseConfig.siteUrl || window.location.href;
    return new URL(path, baseUrl).toString();
  }

  async function getSession({ allowGuest = false } = {}) {
    if (allowGuest && !window.supabase) {
      const key = config.supabase?.authStorageKey || config.storageKey("auth");
      if (!localStorage.getItem(key)) return null;
    }
    const auth = getClient();
    const { data, error } = await auth.auth.getSession();
    if (error) throw error;
    return data.session || null;
  }

  async function getAccessToken() {
    const session = await getSession();
    return session && session.access_token ? session.access_token : "";
  }

  const accountDestinations = ["account.html", "account-vscode.html", "account-apps.html", "account-keys.html", "account-plan.html", "sent-messages.html"];
  const returnKey = "polymai.account.signInReturn";

  function accountDestination(value) {
    if (!value) return "";
    let url;
    try { url = new URL(value, location.href); } catch { return ""; }
    const filename = url.pathname.split("/").pop();
    if (url.origin !== location.origin || !accountDestinations.includes(filename)) return "";
    const destination = new URL(filename, location.href);
    if (filename === "sent-messages.html") {
      for (const key of ["topic", "compose"]) {
        if (url.searchParams.has(key)) destination.searchParams.set(key, url.searchParams.get(key));
      }
    }
    if (/^#[\w-]+$/.test(url.hash)) destination.hash = url.hash;
    return filename + destination.search + destination.hash;
  }

  function requireSignIn() {
    const login = new URL(pageUrl("login.html"));
    const next = accountDestination(location.href);
    if (next) login.searchParams.set("next", next);
    location.replace(login.href);
  }

  function resumeAccountPage() {
    try {
      const pending = JSON.parse(localStorage.getItem(returnKey));
      localStorage.removeItem(returnKey);
      if (!pending || Date.now() > pending.expires) return false;
      const next = accountDestination(pending.page);
      if (!next || next === "account.html") return false;
      location.replace(pageUrl(next));
      return true;
    } catch { return false; }
  }

  async function signInWithEmail(email) {
    const auth = getClient();
    const { error } = await auth.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: pageUrl("account.html"),
        shouldCreateUser: true,
      },
    });
    if (error) throw error;
    const next = accountDestination(new URLSearchParams(location.search).get("next"));
    try {
      if (next) localStorage.setItem(returnKey, JSON.stringify({ page: next, expires: Date.now() + 3600000 }));
      else localStorage.removeItem(returnKey);
    } catch { /* The email link still opens the account. */ }
  }

  async function signOut() {
    const auth = getClient();
    await auth.auth.signOut();
  }

  async function callAction(action, payload, options) {
    const token = await getAccessToken();
    if (!token) throw new Error("Sign in to continue.");
    return root.api.callAction(action, payload || {}, Object.assign({}, options || {}, {
      headers: Object.assign({}, options?.headers || {}, {
        Authorization: "Bearer " + token,
      }),
    }));
  }

  root.auth = {
    accountDestination,
    requireSignIn,
    resumeAccountPage,
    callAction,
    getAccessToken,
    getClient,
    getSession,
    pageUrl,
    signInWithEmail,
    signOut,
  };

  window.Polymai = root;
})();

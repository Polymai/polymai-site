(function () {
  const root = window.Polymai;
  const qs = id => document.getElementById(id);
  const setText = (id, value) => { qs(id).textContent = value; };

  function element(tag, value) {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    return node;
  }

  const isPending = msg => msg.delivery === "sending" || msg.delivery === "queued";

  function messageBubble(msg) {
    const bubble = element("article");
    const support = msg.sender === "polymai";
    bubble.className = "case-bubble " + (support ? "from-support" : "from-customer");
    const meta = element("div");
    meta.className = "case-bubble-meta";
    const time = element("time", new Date(msg.created_at).toLocaleString(undefined, {dateStyle:"medium", timeStyle:"short"}));
    time.dateTime = msg.created_at;
    meta.append(element("strong", support ? "Polymai" : "You"), time);
    if (msg.source === "email") meta.append(element("span", "via email"));
    bubble.append(meta, element("p", msg.body));
    if (msg.replyAddress) bubble.append(element("small", "Reply address: " + msg.replyAddress));
    if (isPending(msg)) bubble.append(element("small", "Saved · Email notification pending"));
    if (msg.delivery === "sent") bubble.append(element("small", "Email notification sent to Polymai"));
    if (msg.delivery === "unconfirmed") bubble.append(element("small", "Saved to this case. Email delivery could not be confirmed."));
    return bubble;
  }

  function attachThread(entry, item, accountEmail) {
    const caseId = item.id;
    const thread = element("div");
    thread.className = "case-thread";
    const list = element("div");
    list.className = "case-replies";
    const opening = messageBubble({ sender: "customer", body: item.message, created_at: item.created_at,
      replyAddress: item.reply_email?.toLowerCase() !== accountEmail?.toLowerCase() ? item.reply_email : "" });
    const status = element("p");
    status.setAttribute("role", "status");
    const refresh = element("button", "Refresh replies");
    const older = element("button", "Show earlier replies");
    const form = element("form");
    const label = element("label", "Your reply");
    const input = element("textarea");
    const submit = element("button", "Send reply");
    input.required = true;
    input.maxLength = 3000;
    input.rows = 3;
    label.append(input);
    submit.type = "submit";
    refresh.type = older.type = "button";
    refresh.className = older.className = "button button-secondary";
    submit.className = "button button-primary";
    form.append(label, submit);
    form.hidden = older.hidden = true;
    thread.append(opening, older, list, status, form, refresh);
    entry.append(thread);
    const history = new Map();
    let loaded = false;
    let pending = null;
    let busy = false;
    let deliveryTimer;
    let checkingDelivery = false;


    function scheduleDeliveryCheck() {
      clearTimeout(deliveryTimer);
      if (entry.isConnected && entry.open && !checkingDelivery && Array.from(history.values()).some(isPending)) {
        deliveryTimer = setTimeout(checkDelivery, 10000);
      }
    }

    async function checkDelivery() {
      const queued = Array.from(history.values()).filter(isPending);
      if (!entry.open || !entry.isConnected || !queued.length) return;
      if (busy || document.hidden) { scheduleDeliveryCheck(); return; }
      checkingDelivery = true;
      try {
        const before = Math.max(...queued.map(msg => msg.seq)) + 1;
        const page = await call("read", {before});
        let changed = false;
        for (const msg of page.messages) {
          const saved = history.get(msg.seq);
          if (saved && isPending(saved) && !isPending(msg)) {
            saved.delivery = msg.delivery;
            changed = true;
          }
        }
        if (changed) render();
      } catch {
        // Keep the last confirmed state and retry while the thread is open.
      } finally {
        checkingDelivery = false;
        scheduleDeliveryCheck();
      }
    }

    async function call(action, payload) {
      const token = await root.auth.getAccessToken();
      if (!token) throw new Error("sign-in-required");
      return root.api.callFunction("app684-case-threads", Object.assign({action, caseId}, payload), {
        headers: { Authorization: "Bearer " + token }
      });
    }
    function render() {
      list.replaceChildren();
      const items = Array.from(history.values()).sort((a,b) => Date.parse(a.created_at)-Date.parse(b.created_at) || a.seq-b.seq);
      for (const msg of items) list.append(messageBubble(msg));
    }
    async function fetchPage(before) {
      const page = await call("read", {before});
      page.messages.forEach(msg => history.set(msg.seq, msg));
      older.hidden = !page.hasMore;
      form.hidden = !page.emailLinked;
      render();
      status.textContent = page.emailLinked
        ? (history.size ? "" : "Replies will appear here.")
        : "Continue this case by email. The reply address differs from your verified account email.";
      loaded = true;
      scheduleDeliveryCheck();
    }
    async function load(append) {
      if (busy) return;
      busy = refresh.disabled = older.disabled = true;
      try {
        const before = append && history.size ? Math.min(...history.keys()) : undefined;
        if (!append) history.clear();
        await fetchPage(before);
      } catch {
        status.textContent = "Could not load replies. Select Refresh replies to try again.";
      } finally { busy = refresh.disabled = older.disabled = false; }
    }
    refresh.addEventListener("click", () => load(false));
    older.addEventListener("click", () => load(true));
    entry.addEventListener("toggle", () => {
      if (entry.open && !loaded) load(false);
      else scheduleDeliveryCheck();
    });
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const body = input.value.trim();
      if (!body || submit.disabled || busy) return;
      if (!pending || pending.body !== body) pending = {body, requestId:crypto.randomUUID()};
      busy = submit.disabled = refresh.disabled = older.disabled = input.readOnly = true;
      try {
        await call("reply", pending);
        pending = null;
        input.value = "";
        try {
          await fetchPage();
          status.textContent = "Reply saved.";
        } catch { status.textContent = "Reply saved. Refresh replies to see it."; }
      } catch (error) {
        status.textContent = error.status === 429 ? "Please wait a few minutes before sending another reply."
          : "Could not confirm your reply. Try sending it again.";
      } finally { busy = submit.disabled = refresh.disabled = older.disabled = input.readOnly = false; }
    });
  }

  async function init() {
    const status = qs("contactHistoryStatus");
    let session;
    try {
      session = await root.auth.getSession();
    } catch {
      status.textContent = "Your session could not be checked. Refresh to try again.";
      return;
    }
    const signIn = () => {
      qs("contactHistory").replaceChildren();
      root.auth.requireSignIn();
    };
    if (!session) { signIn(); return; }
    const historyList = qs("contactHistory");
    const panel = qs("messages");
    const more = qs("moreContactHistory");
    let revision = 0;
    let retryFirstPage = false;
    async function loadMessages(reset = false) {
      const request = ++revision;
      more.disabled = true;
      try {
        const result = await root.auth.callAction("contact.history", { offset: reset ? 0 : historyList.childElementCount });
        if (request !== revision) return;
        if (reset) historyList.replaceChildren();
        retryFirstPage = false;
        for (const item of result.messages) {
          const entry = document.createElement("details");
          const title = document.createElement("summary");
          const date = document.createElement("time");
          date.dateTime = item.created_at;
          date.textContent = new Date(item.created_at).toLocaleDateString(undefined, { dateStyle: "medium" });
          const subject = document.createElement("span");
          subject.className = "case-subject";
          subject.textContent = item.topic;
          const excerpt = document.createElement("span");
          excerpt.className = "case-excerpt";
          excerpt.textContent = item.message;
          title.append(subject, date, excerpt);
          entry.append(title);
          attachThread(entry, item, session.user.email);
          historyList.append(entry);
        }
        setText("contactHistoryStatus", historyList.childElementCount ? "" : "You haven’t sent any cases yet.");
        more.hidden = !result.hasMore;
        more.textContent = "Show more";
      } catch {
        if (request !== revision) return;
        retryFirstPage = reset;
        setText("contactHistoryStatus", "Your cases could not be loaded.");
        more.textContent = "Try again";
        more.hidden = false;
      } finally { if (request === revision) more.disabled = false; }
    }
    more.addEventListener("click", () => loadMessages(retryFirstPage));
    panel.addEventListener("case-sent", () => loadMessages(true));
    await loadMessages(true);
  }
  init();
})();

(function () {
  const root = window.Polymai;
  const qs = id => document.getElementById(id);
  const setText = (id, value) => { qs(id).textContent = value; };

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
      location.replace("login.html");
    };
    if (!session) { signIn(); return; }
    root.auth.getClient().auth.onAuthStateChange((_event, current) => {
      if (current?.user?.id !== session.user.id) signIn();
    });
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
          const body = document.createElement("p");
          body.textContent = item.message;
          const sender = document.createElement("small");
          sender.textContent = "From " + item.reply_email;
          entry.append(title, sender, body);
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
    if (panel.hidden) {
      const observer = new MutationObserver(() => {
        if (panel.hidden) return;
        observer.disconnect();
        loadMessages(true);
      });
      observer.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
    } else await loadMessages(true);
  }
  init();
})();

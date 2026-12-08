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
    const more = qs("moreContactHistory");
    async function loadMessages() {
      more.disabled = true;
      try {
        const result = await root.auth.callAction("contact.history", { offset: historyList.childElementCount });
        for (const item of result.messages) {
          const entry = document.createElement("details");
          const title = document.createElement("summary");
          const date = document.createElement("time");
          date.dateTime = item.created_at;
          date.textContent = new Date(item.created_at).toLocaleDateString(undefined, { dateStyle: "medium" });
          title.append(item.topic, " ", date);
          const body = document.createElement("p");
          body.textContent = item.message;
          const sender = document.createElement("small");
          sender.textContent = "From " + item.reply_email;
          entry.append(title, sender, body);
          historyList.append(entry);
        }
        setText("contactHistoryStatus", historyList.childElementCount ? "" : "Messages you send while signed in will appear here.");
        more.hidden = !result.hasMore;
        more.textContent = "Show more";
      } catch {
        setText("contactHistoryStatus", "Your messages could not be loaded.");
        more.textContent = "Try again";
        more.hidden = false;
      } finally { more.disabled = false; }
    }
    more.addEventListener("click", loadMessages);
    await loadMessages();
  }
  init();
})();

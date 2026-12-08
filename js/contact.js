(function () {
  const form = document.getElementById("contactForm");
  const accountPanel = form.closest("#messages");
  form.insertAdjacentHTML("afterbegin", `<label class="field"><span>What brings you here?</span>
  <select name="topic" required>
    <option value="" disabled selected>Choose a topic</option>
    <option value="m365-demo">Microsoft 365 live demo</option>
    <option value="vs-code">VS Code extension question</option>
    <option value="investment">Investment enquiry</option>
  </select>
</label>
<label class="field"><span>Your email</span>
  <input name="email" type="email" autocomplete="email" maxlength="160" required>
</label>
<label class="field"><span>Your message</span>
  <textarea name="message" rows="5" maxlength="3000" required aria-describedby="topicHint"></textarea>
  <small class="field-hint" id="topicHint">What would you like to discuss?</small>
</label>
<label class="honeypot" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
<label class="field"><span id="contactCheck">Quick check</span>
  <input name="answer" inputmode="numeric" pattern="[0-9]{1,2}" maxlength="2" autocomplete="off" required>
</label>
<label class="contact-copy"><input type="checkbox" name="sendCopy"> Email me a copy</label>
<p class="field-hint"><span id="contactPrivacy">We use your email to reply to this enquiry.</span> <a class="contact-link" href="legal.html#privacy">Privacy notice</a></p>
<button type="submit" class="button button-primary" disabled>Send message</button>`);
  const { topic, email, message, answer, website, sendCopy } = form.elements;
  const button = form.querySelector("button");
  const status = document.getElementById("contactStatus");
  function showSendError(error, enquiry) {
    const problems = {
      "invalid-contact": "Check the topic, email address and message, then try again.",
      "invalid-captcha": "Check the answer to the quick check and try again.",
      "not-authenticated": "Your session expired. Sign in again to save this message to your account.",
      "unknown-action": "The contact form is temporarily unavailable.",
      "setup-required": "Email sending is not configured for this form yet.",
      "email-unavailable": "We couldn’t confirm delivery. Your message is still here."
    };
    const detail = Object.hasOwn(problems, error.code) ? problems[error.code] :
      (error.status === 429 ? "Too many requests. Please try again later." :
        "We could not confirm submission. Check your connection and try again.");
    const fallback = document.createElement("a");
    const subject = "Polymai: " + topic.selectedOptions[0].textContent;
    fallback.href = "mailto:info@polymai.com?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(enquiry.message);
    fallback.textContent = "Open this message in your email app";
    fallback.className = "contact-link";
    status.classList.add("is-error");
    status.replaceChildren(detail + " ", fallback);
  }

  const hints = {
    "m365-demo": "Tell us what you would like to see, your time zone and times that suit you.",
    "vs-code": "What would you like to know about building with the extension?",
    investment: "Tell us a little about your interest in Polymai."
  };
  const initialTopic = new URLSearchParams(location.search).get("topic");
  if (Object.hasOwn(hints, initialTopic)) topic.value = initialTopic;
  const composer = document.getElementById("caseComposer");
  const newCase = document.getElementById("newCase");
  function showComposer(open) {
    composer.hidden = !open;
    newCase.setAttribute("aria-expanded", String(open));
    newCase.textContent = open ? "Close form" : "New case";
  }
  if (accountPanel) {
    showComposer(new URLSearchParams(location.search).has("compose") || !!topic.value);
    newCase.addEventListener("click", () => {
      showComposer(composer.hidden);
      if (!composer.hidden) topic.focus();
    });
  }
  function showHint() {
    document.getElementById("topicHint").textContent = hints[topic.value] || "What would you like to discuss?";
  }
  topic.addEventListener("change", showHint);
  showHint();

  const addend = 3 + Math.floor(Math.random() * 4) * 2;
  const sum = 4 + addend;
  document.getElementById("contactCheck").textContent = "Quick check: 4 + " + addend + " = ?";
  let displayedUserId = null;
  const sessionReady = window.Polymai.auth.getSession({ allowGuest: true }).then(session => {
    if (session?.user) {
      if (!accountPanel && !message.value) {
        const url = new URL("sent-messages.html", location.href);
        url.searchParams.set("compose", "1");
        if (topic.value) url.searchParams.set("topic", topic.value);
        location.replace(url.href);
        return;
      }
      displayedUserId = session.user.id;
      if (!email.value) email.value = session.user.email || "";
      if (accountPanel && email.value && email.validity.valid) {
        const label = email.closest("label");
        const disclosure = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = "Reply address";
        disclosure.className = "case-reply-address";
        label.replaceWith(disclosure);
        disclosure.append(summary, label);
        email.addEventListener("invalid", () => { disclosure.open = true; });
      }
      button.textContent = accountPanel ? "Send case" : "Send message";
    }
  }).catch(() => {}).finally(() => { button.disabled = false; });
  let previousPayload;
  let requestId;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    if (answer.value.trim() !== String(sum)) {
      answer.setCustomValidity("Check your answer.");
      answer.reportValidity();
      answer.setCustomValidity("");
      return;
    }
    const enquiry = { topic: topic.value, email: email.value.trim(), message: message.value.trim(), sendCopy: sendCopy.checked };
    if (!enquiry.message) {
      message.setCustomValidity("Enter your message.");
      message.reportValidity();
      message.setCustomValidity("");
      return;
    }
    const contents = JSON.stringify(enquiry);
    if (contents !== previousPayload) {
      requestId = crypto.randomUUID();
      previousPayload = contents;
    }
    const payload = { ...enquiry, requestId, challenge: "sum-" + sum, answer: answer.value, website: website.value };
    for (const field of form.elements) field.disabled = true;
    status.classList.remove("is-error", "is-success");
    status.textContent = "Sending your message...";
    try {
      await sessionReady;
      const session = await window.Polymai.auth.getSession({ allowGuest: true });
      if ((accountPanel && !session?.user) || (displayedUserId && session?.user?.id !== displayedUserId)) {
        throw Object.assign(new Error(), { code: "not-authenticated" });
      }
      const result = await window.Polymai.api.callAction(session ? "contact.send-account" : "contact.send", payload, {
        timeoutMs: 90000,
        headers: session ? { Authorization: "Bearer " + session.access_token } : {}
      });
      if (result.ok !== true) throw new Error("Unconfirmed submission");
      message.value = "";
      answer.value = "";
      previousPayload = undefined;
      status.classList.add("is-success");
      const linked = result.saved && session?.user?.email_confirmed_at &&
        session.user.email.toLowerCase() === enquiry.email.toLowerCase();
      status.textContent = linked ? "Case sent. Open it in Messages to read or reply."
        : "Message sent. We will reply to " + enquiry.email + ".";
      if (enquiry.sendCopy) status.append(result.copySent ? " A copy was sent to your email." : " We could not confirm your email copy.");
      if (result.saved && accountPanel) {
        showComposer(false);
        newCase.focus({ preventScroll: true });
        form.reset();
        email.value = session.user.email || "";
        showHint();
        accountPanel.dispatchEvent(new Event("case-sent"));
      } else if (result.saved) {
        const history = document.createElement("a");
        history.href = "sent-messages.html";
        history.className = "contact-link";
        history.textContent = "View in your account";
        status.append(" ", history);
      } else if (session) {
        status.append(" We could not confirm that it was saved to your account.");
      }
    } catch (error) {
      showSendError(error, enquiry);
    } finally {
      for (const field of form.elements) field.disabled = false;
    }
  });
})();

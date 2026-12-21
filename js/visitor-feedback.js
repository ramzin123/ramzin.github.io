(() => {
  const form = document.querySelector("#visitor-feedback-form");
  if (!form) return;
  const apiBase = document.querySelector('meta[name="feedback-api"]')?.content.trim().replace(/\/$/, "") || "";
  const siteKey = document.querySelector('meta[name="turnstile-site-key"]')?.content.trim() || "";
  const button = form.querySelector("#feedback-submit");
  const status = document.querySelector("#feedback-status");
  const challenge = document.querySelector("#turnstile-container");
  const board = document.querySelector("#approved-notices");
  let token = "";
  let widgetId = null;

  const setStatus = (message, kind = "") => {
    status.textContent = message;
    status.classList.toggle("is-error", kind === "error");
    status.classList.toggle("is-success", kind === "success");
  };

  function loadBoard() {
    if (!board) return;
    fetch(apiBase ? `${apiBase}/notices` : "/api/public/notices", { headers: { Accept: "application/json" } })
      .then((response) => { if (!response.ok) throw new Error("Board unavailable"); return response.json(); })
      .then((data) => {
        const rows = Array.isArray(data) ? data : Array.isArray(data.notices) ? data.notices : [];
        board.replaceChildren();
        if (!rows.length) {
          const empty = document.createElement("p");
          empty.className = "board-empty";
          empty.textContent = "No approved visitor notes yet.";
          board.append(empty);
          return;
        }
        rows.slice(0, 30).forEach((item) => {
          if (typeof item.name !== "string" || typeof item.message !== "string") return;
          const card = document.createElement("article");
          card.className = "notice-post";
          const name = document.createElement("h3"); name.textContent = item.name;
          const message = document.createElement("p"); message.textContent = item.message;
          card.append(name, message);
          if (item.publishedAt) {
            const date = document.createElement("time");
            const parsed = new Date(item.publishedAt);
            if (!Number.isNaN(parsed.valueOf())) { date.dateTime = parsed.toISOString(); date.textContent = parsed.toLocaleDateString(); card.append(date); }
          }
          board.append(card);
        });
      })
      .catch(() => {
        const message = document.createElement("p");
        message.className = "board-empty";
        message.textContent = "Approved notes will appear here when the private board service is connected.";
        board.replaceChildren(message);
      });
  }

  let cmsAvailable = false;
  fetch("/api/public/status").then(r=>{cmsAvailable=r.ok;button.disabled=!cmsAvailable; if(cmsAvailable)setStatus("Your email stays private. Feedback is held for owner review.");}).catch(()=>{});
  function ready() { button.disabled = !(cmsAvailable || (apiBase && siteKey && token)); }

  function setupTurnstile() {
    if (cmsAvailable) return;
    if (!apiBase || !siteKey || !challenge) {
      setStatus("Submissions are not connected on this preview. They will stay disabled until the private form backend is configured.");
      button.disabled = true;
      return;
    }
    setStatus("Your email is private. Comments appear only after review and only if you allow publication.");
    const render = () => {
      if (!window.turnstile || widgetId !== null) return;
      widgetId = window.turnstile.render(challenge, {
        sitekey: siteKey,
        callback: (value) => { token = value; ready(); },
        "expired-callback": () => { token = ""; ready(); },
        "error-callback": () => { token = ""; ready(); },
      });
    };
    if (window.turnstile) { render(); return; }
    window.onTurnstileLoaded = render;
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoaded&render=explicit";
    script.async = true;
    script.defer = true;
    script.onerror = () => setStatus("The anti-spam check could not load. Please try again later.", "error");
    document.head.append(script);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!(cmsAvailable || (apiBase && token))) return;
    const fields = new FormData(form);
    const payload = {
      name: String(fields.get("name") || "").trim(),
      email: String(fields.get("email") || "").trim(),
      message: String(fields.get("message") || "").trim(),
      publishConsent: fields.get("publishConsent") === "yes",
      consent: fields.get("publishConsent") === "yes",
      category: String(fields.get("category") || "Suggestions"),
      subject: String(fields.get("subject") || "Portfolio feedback").trim(),
      website: String(fields.get("website") || ""),
      turnstileToken: token,
    };
    if (!payload.name || !payload.email || !payload.message || payload.name.length > 80 || payload.email.length > 254 || payload.message.length > 1000) {
      setStatus("Please check the required fields and their length limits.", "error");
      return;
    }
    button.disabled = true;
    setStatus("Sending your message for private review…");
    try {
      const response = await fetch(cmsAvailable ? "/api/public/feedback" : `${apiBase}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("Submission failed");
      form.reset();
      token = "";
      if (window.turnstile && widgetId !== null) window.turnstile.reset(widgetId);
      setStatus("Thanks. Your message was sent privately for review. It is not public yet.", "success");
    } catch {
      setStatus("We couldn’t send your message. Please try again later; it has not been posted publicly.", "error");
    } finally {
      ready();
    }
  });

  loadBoard();
  setupTurnstile();
})();

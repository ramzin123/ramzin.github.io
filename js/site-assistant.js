(() => {
  const scriptUrl = document.currentScript?.src || new URL("js/site-assistant.js", document.baseURI).href;
  const siteRoot = new URL("../", scriptUrl);
  const dataUrl = new URL("assets/site-knowledge.json", siteRoot);
  const stopWords = new Set("a an and are as at be can could did do does for from how i in is it me my of on or tell the this to was what when where which who why with would you your about please".split(" "));
  const aliases = new Map([["job", "experience"], ["work", "experience"], ["career", "experience"], ["cv", "resume"], ["cert", "certification"], ["certs", "certification"], ["course", "courses"], ["class", "courses"], ["mail", "email"], ["phone", "contact"], ["whatsapp", "contact"], ["git", "github"], ["repo", "github"]]);

  const root = document.createElement("div");
  root.className = "site-assistant";
  root.innerHTML = `<section id="assistant-panel" class="assistant-panel" aria-label="Portfolio question and answer" hidden><div class="assistant-head"><div><strong>Portfolio Q&amp;A</strong><small>Answers from this website only</small></div><button class="assistant-close" type="button" aria-label="Close assistant">×</button></div><div class="assistant-body"><p class="assistant-intro">Ask about Ramsin’s experience, skills, projects, credentials or technical guides.</p><div class="assistant-suggestions"><button type="button">What is his experience?</button><button type="button">What certifications are listed?</button><button type="button">How can I contact him?</button></div><div class="assistant-messages" aria-live="polite" aria-relevant="additions"></div></div><form class="assistant-form"><label class="visually-hidden" for="assistant-question">Ask a question about this portfolio</label><input id="assistant-question" name="question" autocomplete="off" placeholder="Ask about this portfolio…" maxlength="500" required><button type="submit">Ask</button></form></section><button class="assistant-launch" type="button" aria-label="Ask my portfolio" title="Ask my portfolio" aria-controls="assistant-panel" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5.5h16v11H11l-5.5 3v-3H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><text x="12" y="14.5" text-anchor="middle" fill="currentColor" font-size="9" font-weight="700">?</text></svg></button>`;
  document.body.append(root);
  const revealSentinel = document.createElement("span");
  revealSentinel.className = "actions-reveal-sentinel";
  revealSentinel.setAttribute("aria-hidden", "true");
  root.append(revealSentinel);
  const setActionsVisible = (visible) => document.body.classList.toggle("actions-visible", visible);
  if ("IntersectionObserver" in window) {
    const actionsObserver = new IntersectionObserver(([entry]) => setActionsVisible(entry.isIntersecting), { rootMargin: "0px 0px 24px 0px", threshold: 0.01 });
    actionsObserver.observe(revealSentinel);
  } else {
    const checkPageEnd = () => setActionsVisible(window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 48);
    window.addEventListener("scroll", checkPageEnd, { passive: true });
    window.addEventListener("resize", checkPageEnd);
    checkPageEnd();
  }
  const panel = root.querySelector(".assistant-panel");
  const launch = root.querySelector(".assistant-launch");
  const input = root.querySelector("#assistant-question");
  const messages = root.querySelector(".assistant-messages");
  let knowledgePromise;

  const open = (show) => {
    panel.hidden = !show;
    launch.hidden = show;
    launch.setAttribute("aria-expanded", String(show));
    if (show) input.focus();
  };
  launch.addEventListener("click", () => open(panel.hidden));
  root.querySelector(".assistant-close").addEventListener("click", () => { open(false); if (document.body.classList.contains("actions-visible")) launch.focus(); });

  function tokens(value) {
    return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9+#.\s-]/g, " ").split(/\s+/)
      .map((word) => aliases.get(word) || word)
      .filter((word) => word.length > 1 && !stopWords.has(word));
  }

  function addMessage(question, results) {
    const block = document.createElement("article");
    block.className = "assistant-answer";
    const asked = document.createElement("p");
    asked.className = "assistant-question";
    asked.textContent = question;
    block.append(asked);
    if (!results.length) {
      const fallback = document.createElement("p");
      fallback.textContent = "I couldn’t find that information in the portfolio, so I don’t want to guess. Try asking about experience, skills, projects, certifications, contact details, or one of the technical guides.";
      block.append(fallback);
    } else {
      const note = document.createElement("p");
      note.textContent = "Here’s what the portfolio says:";
      block.append(note);
      const list = document.createElement("ul");
      results.forEach(({ item, excerpt }) => {
        const li = document.createElement("li");
        li.append(document.createTextNode(excerpt + " "));
        const link = document.createElement("a");
        link.href = new URL(item.url.replace(/^\//, ""), siteRoot).href;
        link.textContent = `Read: ${item.page}`;
        li.append(link);
        list.append(li);
      });
      block.append(list);
    }
    messages.append(block);
    const body = root.querySelector(".assistant-body");
    body.scrollTo({ top: body.scrollHeight, behavior: "smooth" });
  }

  function search(question, data) {
    const query = [...new Set(tokens(question))];
    if (!query.length) return [];
    const ranked = data.map((item) => {
      const title = tokens(`${item.page} ${item.section}`);
      const body = tokens(item.text);
      let score = 0;
      query.forEach((term) => {
        if (title.includes(term)) score += 3;
        if (body.includes(term)) score += 1;
        if (term.length > 4 && body.some((word) => word.startsWith(term.slice(0, -1)))) score += 0.5;
      });
      const coverage = query.filter((term) => title.includes(term) || body.includes(term)).length / query.length;
      return { item, score: score * (0.7 + coverage * 0.3), coverage };
    }).filter((entry) => entry.score >= 2.2 && entry.coverage >= 0.34)
      .sort((a, b) => b.score - a.score);
    const picked = [];
    const seen = new Set();
    for (const entry of ranked) {
      const key = `${entry.item.url}|${entry.item.section}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const terms = new Set(query);
      const sentences = entry.item.text.split(/(?<=[.!?])\s+/).filter(Boolean);
      const sentence = sentences.map((text) => ({ text, hits: tokens(text).filter((word) => terms.has(word)).length }))
        .sort((a, b) => b.hits - a.hits)[0]?.text || entry.item.text;
      const excerpt = sentence.length > 460 ? `${sentence.slice(0, 457).trimEnd()}…` : sentence;
      picked.push({ item: entry.item, excerpt });
      if (picked.length === 2) break;
    }
    return picked;
  }

  async function answer(question) {
    const loading = document.createElement("p");
    loading.className = "assistant-loading";
    loading.textContent = "Searching the portfolio…";
    messages.append(loading);
    try {
      knowledgePromise ||= fetch(dataUrl).then((response) => {
        if (!response.ok) throw new Error("Portfolio index unavailable");
        return response.json();
      });
      const data = await knowledgePromise;
      loading.remove();
      addMessage(question, search(question, data));
    } catch {
      loading.remove();
      const error = document.createElement("p");
      error.className = "assistant-loading";
      error.textContent = "I couldn’t load the portfolio information just now. Please refresh the page and try again.";
      messages.append(error);
    }
  }

  root.querySelector(".assistant-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const question = input.value.trim().slice(0, 500);
    if (!question) return;
    input.value = "";
    answer(question);
  });
  root.querySelectorAll(".assistant-suggestions button").forEach((button) => {
    button.addEventListener("click", () => answer(button.textContent));
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) { open(false); if (document.body.classList.contains("actions-visible")) launch.focus(); }
  });
})();

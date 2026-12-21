(() => {
  const list = document.querySelector("#news-list");
  const status = document.querySelector("#news-status");
  if (!list || !status) return;
  const apiBase = document.querySelector('meta[name="site-api-base"]')?.content.trim().replace(/\/$/, "") || "";
  const refresh = document.querySelector("#refresh-news");

  const render = (items) => {
    list.replaceChildren();
    items.forEach((item) => {
      let url;
      try { url = new URL(item.url); } catch { return; }
      if (url.protocol !== "https:") return;
      const card = document.createElement("article"); card.className = "news-card";
      const source = document.createElement("span"); source.className = "news-source"; source.textContent = item.source;
      const title = document.createElement("h3");
      const link = document.createElement("a"); link.href = url.href; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = item.title;
      title.append(link); card.append(source, title);
      if (item.publishedAt) {
        const date = document.createElement("time");
        const parsed = new Date(item.publishedAt);
        if (!Number.isNaN(parsed.valueOf())) { date.dateTime = parsed.toISOString(); date.textContent = parsed.toLocaleString(); card.append(date); }
      }
      list.append(card);
    });
  };

  async function load() {
    if (!apiBase) {
      // GitHub Pages fallback: a scheduled repository workflow refreshes this static feed file.
      // If opened directly from disk, fetch is unavailable; publisher links remain available.

    }
    status.textContent = "Loading publisher feeds…";
    if (refresh) refresh.disabled = true;
    try {
      const cms = await fetch("/api/public/news", { headers: { Accept: "application/json" } });
      if (cms.ok) {
        const managed = await cms.json();
        if (Array.isArray(managed) && managed.length) {
          render(managed.map(x => ({url:x.source_url,source:x.source_name||x.category,title:x.title,publishedAt:x.published_at})));
          status.textContent = `Showing ${managed.length} owner-curated technology updates with original source links.`;
          return;
        }
        if (Array.isArray(managed)) { render([]); status.textContent = "No owner-curated news has been published yet."; return; }
      }
      const endpoint = apiBase ? `${apiBase}/news` : "assets/tech-news.json";
      const response = await fetch(endpoint, { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("Could not load news");
      const data = await response.json();
      const items = Array.isArray(data.items) ? data.items : [];
      render(items);
      const updated = data.updatedAt ? new Date(data.updatedAt) : null;
      const stamp = updated && !Number.isNaN(updated.valueOf()) ? ` Feed refreshed ${updated.toLocaleString()}.` : "";
      status.textContent = items.length ? `Showing ${items.length} recent headlines. Articles open at their original publishers.${stamp}` : "No headlines are available yet. Headlines will appear after the first scheduled refresh; publisher links are available below.";
    } catch {
      status.textContent = "The feeds are temporarily unavailable. Please use the source links below.";
    } finally {
      if (refresh) refresh.disabled = false;
    }
  }
  refresh?.addEventListener("click", load);
  load();
})();

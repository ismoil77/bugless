// Stands in for the bugless server, so the unchanged run page works as one static file (a shared link, an artifact).
// Everything stays in this tab: saves, attachments (as blob URLs) and questions, which get a prepared answer.
(() => {
  const D = window.BUGLESS_DEMO;
  const store = { results: { steps: {} }, files: { ...D.files }, asks: [] };
  // localStorage may be closed in a sandboxed frame: fall back to memory.
  try { localStorage.getItem('x'); } catch {
    const m = new Map();
    Object.defineProperty(window, 'localStorage', { value: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) } });
  }
  const json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } });
  const ANSWERS = {
    why: '**В демо отвечает заготовка.** В настоящем прогоне вопрос уходит в вашу сессию Claude Code: Claude читает шаг, ваш статус, комментарий и скриншоты, смотрит код и объясняет, почему так происходит, со ссылками `файл:строка`.',
    bug: '**Похоже на баг** (это заготовка демо). В настоящем прогоне Claude сравнит ожидаемое с тем, что вы увидели, найдёт место в коде и скажет, баг это или так задумано.',
    fix: '**Принято** (заготовка демо). В настоящем прогоне Claude починит это прямо в сессии, напишет, что поменял, и предложит перепроверку `/bugless again`.',
    idea: '**Идея** (заготовка демо). В настоящем прогоне Claude предложит, как сделать удобнее, с учётом правил и шаблонов проекта.',
    free: '**В демо отвечает заготовка.** В настоящем прогоне здесь будет ответ Claude из вашей сессии, без API-ключей.',
  };
  const route = async (url, method, body) => {
    const p = new URL(url, location.href).pathname.split('/').pop();
    const path = new URL(url, location.href).pathname;
    if (method === 'GET' && p === 'run') return json({ name: 'demo-login' });
    if (method === 'GET' && p === 'steps.json') return json(D.steps);
    if (method === 'GET' && p === 'results.json') return json(store.results);
    if (method === 'GET' && p === 'asks') return json(store.asks);
    if (method === 'PUT' && p === 'results.json') { store.results = JSON.parse(await new Response(body).text()); return new Response(null, { status: 204 }); }
    if (method === 'PUT' && /\/asks\/[^/]+\.json$/.test(path)) {
      const q = JSON.parse(await new Response(body).text());
      const a = { id: p.replace(/\.json$/, ''), ...q, seen: false };
      store.asks.push(a);
      setTimeout(() => { a.seen = true; }, 600);
      setTimeout(() => { a.answer = ANSWERS[q.kind] || ANSWERS.free; }, 2200);
      return new Response(null, { status: 204 });
    }
    if (method === 'PUT' && /\/media\/[^/]+$/.test(path)) { store.files['media/' + p] = URL.createObjectURL(body instanceof Blob ? body : new Blob([body])); return new Response(null, { status: 204 }); }
    if (method === 'GET' && /\/api\/[^/]+$/.test(path)) return new Response('', { status: 404 });
    return new Response('not in the demo', { status: 404 });
  };
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    if (/^(blob:|data:|https?:)/.test(url) && new URL(url, location.href).origin !== location.origin) return realFetch(input, init);
    return route(url, (init.method || 'GET').toUpperCase(), init.body);
  };
  // Uploads use XHR for progress.
  window.XMLHttpRequest = class {
    constructor() { this.upload = {}; this.status = 0; this.responseText = ''; }
    open(method, url) { this.method = method; this.url = url; }
    setRequestHeader() {}
    async send(body) {
      this.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 1 });
      const r = await route(this.url, this.method, body);
      this.status = r.status; this.responseText = await r.text();
      this.onload?.();
    }
  };
  // Images and videos point at media/ and files/: swap in the in-tab copies.
  const fix = (n) => {
    for (const e of n.querySelectorAll ? [n, ...n.querySelectorAll('img[src], video[src], a[href]')] : []) {
      const attr = e.tagName === 'A' ? 'href' : 'src';
      const v = e.getAttribute?.(attr);
      if (v && store.files[v]) e.setAttribute(attr, store.files[v]);
    }
  };
  new MutationObserver((ms) => ms.forEach((m) => { m.addedNodes.forEach(fix); if (m.type === 'attributes') fix(m.target); }))
    .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'href'] });
})();

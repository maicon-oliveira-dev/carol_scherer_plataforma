(() => {
  "use strict";

  const options = { concurrency: 6, timeoutMs: 10000 };
  const retryDelays = [300, 900];
  const retryableStatus = new Set([408, 429, 500, 502, 503, 504]);
  const pending = [];
  const cooldowns = new Map();
  const inFlightRequests = new Map();
  let active = 0;

  function dispatch() {
    while (active < options.concurrency && pending.length) {
      const { task, resolve, reject } = pending.shift();
      active++;
      task().then(resolve, reject).finally(() => {
        active--;
        dispatch();
      });
    }
  }

  function schedule(task) {
    return new Promise((resolve, reject) => {
      pending.push({ task, resolve, reject });
      dispatch();
    });
  }

  function retryAfter(value) {
    if (!value) return 0;
    return /^\d+$/.test(value)
      ? Number(value) * 1000
      : Math.max(0, Date.parse(value) - Date.now()) || 0;
  }

  function failure(type, details) {
    return Object.assign(new Error(type), { type, ...details });
  }

  async function attempt(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);
    try {
      const response = await fetch(url, { cache: "no-cache", signal: controller.signal });
      if (!response.ok) {
        const wait = response.status === 429 ? retryAfter(response.headers.get("Retry-After")) : 0;
        // Libera o corpo de erro sem manter a conexão ocupada.
        response.body?.cancel().catch(() => {});
        throw failure("http", {
          status: response.status,
          transient: retryableStatus.has(response.status),
          wait,
        });
      }
      return await response.json();
    } catch (error) {
      if (error.type) throw error;
      if (controller.signal.aborted) throw failure("timeout", { transient: true });
      if (error instanceof SyntaxError) throw failure("json");
      throw failure("conexao", { transient: true });
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchWithRetry(url) {
    const key = url.href;
    const remaining = (cooldowns.get(key) || 0) - Date.now();
    if (remaining > 0) return { error: failure("http", { status: 429 }), attempts: 0 };
    cooldowns.delete(key);
    for (let count = 1; ; count++) {
      try {
        return { manifest: await schedule(() => attempt(url)), attempts: count };
      } catch (error) {
        if (error.wait) cooldowns.set(key, Date.now() + error.wait);
        const delay = retryDelays[count - 1];
        if (!error.transient || delay === undefined || error.wait > 30000)
          return { error, attempts: count };
        await new Promise((resolve) => {
          setTimeout(resolve, Math.max(error.wait || 0, delay + Math.floor(Math.random() * 101) - 50));
        });
        cooldowns.delete(key);
      }
    }
  }

  function request(url) {
    if (!inFlightRequests.has(url.href)) {
      const result = fetchWithRetry(url).finally(() => inFlightRequests.delete(url.href));
      inFlightRequests.set(url.href, result);
    }
    return inFlightRequests.get(url.href);
  }

  function create({ brand, paths, root, initialRegistry, cloneRegistry, validate, adapt, sort }) {
    const accepted = new Map();
    const failed = new Map();
    let registry = initialRegistry();
    let inFlight;

    async function refresh() {
      const targets = paths.filter((path) => !accepted.has(path));
      const responses = await Promise.all(targets.map((path) => request(new URL(path, root))));
      for (const [index, path] of targets.entries()) {
        const { manifest, attempts } = responses[index];
        let { error } = responses[index];
        const recovering = failed.has(path);
        if (!error) {
          try {
            const candidate = cloneRegistry(registry);
            const batch = validate(manifest, candidate).map((product) => adapt(product, path));
            if (batch.length) registry = candidate;
            accepted.set(path, batch);
            failed.delete(path);
            if (recovering || attempts > 1) console.info("Catálogo: manifesto recuperado", { brand, path, attempts });
          } catch (cause) {
            error = failure("validacao", { reason: cause.message });
          }
        }
        if (error) {
          const incident = { brand, path, type: error.type, status: error.status, attempts, reason: error.reason };
          failed.set(path, incident);
          console.warn("Catálogo: manifesto indisponível", incident);
        }
      }
      // A ordem de apresentação segue a lista comercial, mesmo após recuperar um lote.
      const products = paths.flatMap((path) => accepted.get(path) || []);
      if (sort) products.sort(sort);
      return { products, failures: [...failed.values()] };
    }

    return {
      load() {
        if (!inFlight) inFlight = refresh().finally(() => { inFlight = undefined; });
        return inFlight;
      },
    };
  }

  function brand(definition) {
    const createSession = () => create(definition);
    return Object.assign(async () => (await createSession().load()).products, { createSession });
  }

  window.catalogManifestLoader = { brand };
})();

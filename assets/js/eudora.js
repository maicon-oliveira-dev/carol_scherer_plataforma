(() => {
  "use strict";

  const manifestPaths = [
    "data/eudora-lote-1.v1.json",
    "data/eudora-lote-2.v2.json",
    "data/eudora-lote-3.v2.json",
    "data/eudora-lote-4.v2.json",
    "data/eudora-lote-5.v2.json",
    "data/eudora-lote-6.v2.json",
    "data/eudora-lote-7.v2.json",
    "data/eudora-lote-8.v2.json",
    "data/eudora-lote-9.v2.json",
    "data/eudora-lote-10.v2.json",
    "data/eudora-lote-11.v2.json",
    "data/eudora-lote-12.v2.json",
    "data/eudora-lote-13.v2.json",
    "data/eudora-lote-14.v2.json",
    "data/eudora-lote-15.v2.json",
    "data/eudora-lote-16.v2.json",
    "data/eudora-lote-17.v2.json",
    "data/eudora-lote-18.v2.json",
    "data/eudora-lote-19.v2.json",
    "data/eudora-lote-20.v2.json",
    "data/eudora-lote-21.v2.json",
    "data/eudora-lote-22.v2.json",
    "data/eudora-lote-23.v2.json",
    "data/eudora-lote-24.v2.json",
  ];
  const labels = { cor: "Cor", tom: "Tom", fragrancia: "Fragrância", faixaEtaria: "Faixa etária", fps: "FPS", apresentacao: "Apresentação" };
  const text = value => typeof value === "string" && value.trim() === value && !!value && !/[<>]/.test(value);
  const identifier = value => text(value) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
  const imagePath = value => text(value) && /^assets\/images\/catalogos\/eudora\/[a-zA-Z0-9_-]+\.webp$/.test(value);
  const registry = () => ({ ids: new Set(), codes: new Set() });

  function validate(manifest, seen = registry()) {
    if (![1, 2].includes(manifest?.versao) || typeof manifest.ativo !== "boolean" || !Array.isArray(manifest.produtos))
      throw new Error("Estrutura de manifesto Eudora inválida.");
    const local = registry();
    const active = registry();
    function reserve(key, value, enabled) {
      if (local[key].has(value) || (enabled && seen[key].has(value)))
        throw new Error("Identificador comercial duplicado: " + value);
      local[key].add(value);
      if (enabled) active[key].add(value);
    }
    function code(value, enabled) {
      if (typeof value !== "string" || !/^\d{5}$/.test(value)) throw new Error("SKU Eudora inválido: " + value);
      reserve("codes", value, enabled);
    }
    for (const p of manifest.produtos) {
      const v2 = manifest.versao === 2;
      const enabled = manifest.ativo && (!v2 || p?.ativo);
      if (!identifier(p?.id) || !["nome","descricao","categoria","tipo"].every(k => text(p[k])) ||
          !imagePath(p.imagemOficial) || (p.linha !== undefined && !text(p.linha)))
        throw new Error("Card Eudora inválido: " + p?.id);
      reserve("ids", p.id, enabled);
      if (!v2) {
        code(p.sku, enabled);
        if (!text(p.volume) || p.imagemOficial !== 'assets/images/catalogos/eudora/' + p.sku + '.webp') throw new Error("Imagem ou volume inválido: " + p.id);
        continue;
      }
      if (p.marca !== "Eudora" || typeof p.ativo !== "boolean" || !text(p.ciclo) ||
          !Array.isArray(p.paginas) || !p.paginas.length || !p.paginas.every(n => Number.isInteger(n) && n > 0) ||
          !Number.isSafeInteger(p.ordem) || p.ordem < 0 ||
          (p.publico !== undefined && !["feminino","masculino","unissex"].includes(p.publico)) ||
          !["subcategoria","volume","peso","apresentacao","acabamento","fragrancia","cor","tom"].every(k => p[k] === undefined || text(p[k])))
        throw new Error("Metadados inválidos: " + p.id);
      if (!Object.hasOwn(p,"variantes")) {
        if (p.seletor !== undefined) throw new Error("Seletor sem variantes: " + p.id);
        code(p.sku, enabled);
        continue;
      }
      if (!Array.isArray(p.variantes) || !p.variantes.length || !Object.hasOwn(labels,p.seletor))
        throw new Error("Grupo inválido: " + p.id);
      if (p.sku !== undefined) code(p.sku, enabled);
      const options = new Set();
      for (const v of p.variantes) {
        if (!identifier(v?.id) || options.has(v.id) || !text(v.nome) || typeof v.disponivel !== "boolean" ||
            (v.imagemOficial !== undefined && !imagePath(v.imagemOficial)) ||
            (v.procedenciaImagem !== undefined && !text(v.procedenciaImagem)) ||
            !["recorteAprovado","tomAproximado"].every(k => v[k] === undefined || typeof v[k] === "boolean") ||
            (!v.imagemOficial && (v.recorteAprovado || v.tomAproximado || v.procedenciaImagem)))
          throw new Error("Opção inválida: " + p.id);
        options.add(v.id);
        code(v.sku, enabled);
      }
    }
    for (const key of ["ids","codes"]) for (const value of active[key]) seen[key].add(value);
    return manifest.ativo ? manifest.produtos.filter(p => manifest.versao === 1 || p.ativo) : [];
  }

  function adapt(p) {
    return {
      id: "eudora-" + p.id, brand: "Eudora", code: p.sku, name: p.nome, shortDescription: p.descricao,
      category: p.categoria, subcategory: p.subcategoria, productType: p.tipo, line: p.linha,
      volume: p.volume || p.peso, weight: p.peso, image: p.imagemOficial, audience: p.publico,
      presentation: p.apresentacao, finish: p.acabamento, shade: p.tom || p.cor, fragrance: p.fragrancia,
      cycle: p.ciclo, pages: p.paginas, order: p.ordem, optionLabel: labels[p.seletor],
      variations: p.variantes?.map(v => ({ id: v.id, name: v.nome, code: v.sku, image: v.imagemOficial, available: v.disponivel, imageSource: v.procedenciaImagem, approximateShade: v.tomAproximado, cropApproved: v.recorteAprovado }))
    };
  }

  const compareOrder = (a, b) => (a.order ?? Infinity) - (b.order ?? Infinity);

  async function load(paths, fetchManifest) {
    const results = await Promise.allSettled(paths.map(fetchManifest));
    const seen = registry(), products = [], failures = [];
    results.forEach((result, index) => {
      try {
        if (result.status === "rejected") throw result.reason;
        products.push(...validate(result.value, seen).map(adapt));
      } catch (error) {
        failures.push(paths[index]);
        console.error("Falha no lote Eudora", paths[index], error);
      }
    });
    products.sort(compareOrder);
    return { products, failures };
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { manifestPaths, validate, load };
    return;
  }
  const root = new URL("../../", document.currentScript.src);
  window.loadEudoraCatalog = (...args) => loader()(...args);
  window.loadEudoraCatalog.createSession = () => loader().createSession();

  function loader() {
    return window.catalogManifestLoader.brand({
      brand: "Eudora",
      paths: manifestPaths,
      root,
      initialRegistry: registry,
      cloneRegistry: (seen) => ({ ids: new Set(seen.ids), codes: new Set(seen.codes) }),
      validate,
      adapt,
      sort: compareOrder,
    });
  }
})();

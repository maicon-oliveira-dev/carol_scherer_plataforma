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
    "data/eudora-lote-25.v2.json",
    "data/eudora-lote-26.v2.json",
    "data/eudora-lote-27.v2.json",
    "data/eudora-lote-28.v2.json",
    "data/eudora-lote-29.v2.json",
    "data/eudora-lote-30.v2.json",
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

  // Amostras aproximadas das faixas de cor do PDF C16, por SKU Eudora.
  const swatchesC16 = {
    // Pág. 85 · Base Líquida Matte Skin Perfection FPS 25
    "85008": "#C6A893",
    "85011": "#C9A082",
    "85007": "#B99271",
    "85012": "#A87D59",
    "85013": "#B07A60",
    "85014": "#B37C58",
    "85015": "#B47D48",
    "85016": "#AC7B5B",
    "85017": "#916646",
    "85018": "#BB885C",
    "85021": "#C68F63",
    "85022": "#AD7A4E",
    "85023": "#B47849",
    "85024": "#A76C3F",
    "85026": "#985F3A",
    "85027": "#77482C",
    "85029": "#743D1B",
    "85030": "#50250E",
    "85031": "#43180B",
    "85032": "#442617",
    // Pág. 85 · Corretivo Líquido Skin Perfection
    "94220": "#997F74",
    "94221": "#A28270",
    "94222": "#9F7765",
    "94226": "#9B6F5A",
    "94227": "#A37962",
    "94228": "#986D5D",
    "94229": "#986952",
    "94230": "#926652",
    "94231": "#7F5140",
    "94232": "#57312C",
    "94233": "#572A23",
    "94234": "#4E2C26",
    // Pág. 85 · Pó Compacto Facial Ultra Matte
    "85075": "#E2C7B3",
    "85076": "#E8C4A1",
    "85077": "#E0B58D",
    "85078": "#E1A678",
    "85079": "#DFA97A",
    "85080": "#DEA881",
    "85081": "#956D53",
    "85082": "#8C5F49",
    "89472": "#7A5442",
    // Pág. 85 · Pó Solto Matificante Skin Perfection
    "92647": "#FBCDA8",
    "92648": "#C87D4A",
    // Pág. 86 · Base Líquida Semi Matte Skin Sculpt
    "55891": "#FBDFC2",
    "55889": "#F3D6BD",
    "55887": "#F2D4B8",
    "55894": "#F3D3AF",
    "55903": "#FBD1A9",
    "55890": "#FAC389",
    "55885": "#F2B97D",
    "55899": "#F0BC85",
    "55893": "#E3A15F",
    "55884": "#B26C44",
    "55888": "#915E3B",
    "55902": "#704A37",
    // Pág. 88 · Corretivo Daily Tint Niina Secrets
    "94789": "#DEB99A",
    "94800": "#DDB586",
    "94803": "#DCAA7E",
    "94817": "#C39568",
    "94812": "#B98C64",
    "94813": "#9B7149",
    "94814": "#79593D",
    "94818": "#61483A",
    // Pág. 89 · Base Líquida Daily Tint Cream Niina Secrets
    "48101": "#EED6BF",
    "48106": "#E1C4A8",
    "48107": "#D9AF8F",
    "48102": "#D3AB8D",
    "54525": "#D0A07B",
    "48104": "#C78E67",
    "48108": "#BE8D6D",
    "54527": "#CC8442",
    "48105": "#976841",
    "48103": "#65371C",
    "49459": "#532A06",
    "49460": "#3C1806",
    // Pág. 90 · Pó Solto Perfect Match
    "55731": "#D7B7A8",
    "55732": "#C9A691",
    "55733": "#D8B8AA",
    "55734": "#C08B63",
    "55735": "#9D573D",
    "55736": "#965342",
    // Pág. 90 · Base Líquida Hidra Glow Niina Secrets
    "93274": "#E7CFB7",
    "93275": "#D9AF8F",
    "93277": "#D8A986",
    "93278": "#D3AB8D",
    "93279": "#D0A07B",
    "93280": "#C1916D",
    "93281": "#C78E67",
    "93282": "#BB9167",
    "93283": "#C49271",
    "93284": "#BB8865",
    "93285": "#AF7A53",
    "93286": "#976841",
    "93287": "#925F37",
    "93288": "#7C4826",
    "93289": "#633515",
    "93498": "#532A06",
    "93499": "#3C1806",
    // Pág. 91 · Blush Stick Daily
    "59883": "#E76B85",
    "59884": "#7E2F41",
    "59885": "#BF6A5C",
    "89315": "#44101C",
    // Pág. 91 · Contorno Stick
    "87455": "#B4876B",
    "87456": "#945A40",
    "87457": "#65382B",
    "86737": "#371619",
    // Pág. 97 · Lapiseira para Sobrancelhas 3 em 1 Niina Secrets
    "54513": "#6E3A22",
    "54514": "#613A24",
    "54515": "#4B2E21",
    // Pág. 109 · Protetor Solar com Cor FPS 70
    "56462": "#DEBAAC",
    "56463": "#C9987E",
    "56464": "#AB7A64",
    "56465": "#76472F",
  };

  function adapt(p) {
    return {
      id: "eudora-" + p.id, brand: "Eudora", code: p.sku, name: p.nome, shortDescription: p.descricao,
      category: p.categoria, subcategory: p.subcategoria, productType: p.tipo, line: p.linha,
      volume: p.volume || p.peso, weight: p.peso, image: p.imagemOficial, audience: p.publico,
      presentation: p.apresentacao, finish: p.acabamento, shade: p.tom || p.cor, fragrance: p.fragrancia,
      cycle: p.ciclo, pages: p.paginas, order: p.ordem, optionLabel: labels[p.seletor],
      variations: p.variantes?.map(v => ({
        id: v.id, name: v.nome, code: v.sku, image: v.imagemOficial,
        available: v.disponivel, imageSource: v.procedenciaImagem,
        approximateShade: v.tomAproximado, cropApproved: v.recorteAprovado,
        swatch: p.ciclo === "C16" && ["cor", "tom"].includes(p.seletor)
          ? swatchesC16[v.sku] : undefined,
      }))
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

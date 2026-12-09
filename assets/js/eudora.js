(() => {
  "use strict";

  const manifestPaths = ["data/eudora-lote-1.v1.json"];
  const textFields = ["nome", "descricao", "categoria", "tipo", "volume"];
  const isText = (value) =>
    typeof value === "string" && value.trim() === value && !!value && !/[<>]/.test(value);

  function validate(manifest, seen = { ids: new Set(), codes: new Set() }) {
    if (
      manifest?.versao !== 1 ||
      typeof manifest.ativo !== "boolean" ||
      !Array.isArray(manifest.produtos)
    ) {
      throw new Error("Manifesto Eudora v1 inválido.");
    }

    const { ids, codes } = manifest.ativo
      ? seen
      : { ids: new Set(), codes: new Set() };
    for (const product of manifest.produtos) {
      const { id, sku, imagemOficial } = product || {};
      if (
        typeof id !== "string" ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) ||
        ids.has(id) ||
        typeof sku !== "string" ||
        !/^\d{5}$/.test(sku) ||
        codes.has(sku) ||
        imagemOficial !== `assets/images/catalogos/eudora/${sku}.webp` ||
        !textFields.every((field) => isText(product[field])) ||
        (product.linha !== undefined && !isText(product.linha))
      ) {
        throw new Error(`Card Eudora inválido ou duplicado: ${sku || id || "sem SKU"}.`);
      }
      ids.add(id);
      codes.add(sku);
    }
    return manifest.ativo ? manifest.produtos : [];
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { manifestPaths, validate };
    return;
  }

  const root = new URL("../../", document.currentScript.src);
  window.loadEudoraCatalog = async () => {
    const manifests = await Promise.all(
      manifestPaths.map(async (path) => {
        const response = await fetch(new URL(path, root), { cache: "no-cache" });
        if (!response.ok)
          throw new Error(`Manifesto Eudora indisponível: ${path} (HTTP ${response.status}).`);
        return response.json();
      }),
    );
    const seen = { ids: new Set(), codes: new Set() };
    return manifests.flatMap((manifest) => validate(manifest, seen)).map((product) => ({
      id: `eudora-${product.id}`,
      brand: "Eudora",
      code: product.sku,
      name: product.nome,
      category: product.categoria,
      productType: product.tipo,
      line: product.linha,
      volume: product.volume,
      shortDescription: product.descricao,
      image: product.imagemOficial,
    }));
  };
})();

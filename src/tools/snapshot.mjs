// This function is serialized and run in the active tab's isolated world.
export function capturePage() {
  const limit = 500;
  const clip = (value, size = 2048) => value?.slice(0, size) ?? null;
  const group = (selector, read) => {
    const nodes = document.querySelectorAll(selector);
    const rows = [];
    for (let index = 0; index < Math.min(nodes.length, limit); index++) rows.push(read(nodes[index]));
    return { total: nodes.length, rows };
  };
  const text = node => clip(node.textContent)?.trim().replace(/\s+/g, ' ');
  const url = clip(location.href, 16384);
  const base = clip(document.baseURI, 16384);
  return {
    url, base, lang: clip(document.documentElement.lang),
    title: clip(document.title),
    meta: group('meta[name], meta[property]', node => ({
      name: clip(node.getAttribute('name') || node.getAttribute('property'), 128),
      value: clip(node.getAttribute('content'))
    })),
    references: group('link[rel~="canonical" i], link[rel~="alternate" i][hreflang]', node => ({
      rel: clip(node.getAttribute('rel'), 128), language: clip(node.getAttribute('hreflang'), 128),
      address: clip(node.getAttribute('href'))
    })),
    headings: group('h1, h2, h3, h4, h5, h6', node => ({ level: node.tagName, text: text(node) })),
    links: group('a[href], area[href]', node => ({
      address: clip(node.getAttribute('href')), label: clip(node.getAttribute('alt')) || text(node),
      rel: clip(node.getAttribute('rel'), 128)
    })),
    images: group('img', node => ({
      source: clip(node.currentSrc || node.getAttribute('src')), alt: clip(node.getAttribute('alt')),
      width: node.naturalWidth, height: node.naturalHeight
    })),
    structured: group('script[type="application/ld+json" i]', node => {
      const raw = node.textContent ?? '';
      return { raw: raw.slice(0, 16384), truncated: raw.length > 16384 };
    })
  };
}

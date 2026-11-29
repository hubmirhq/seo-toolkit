import { webUrl } from './urls.mjs';

export function inspectMetadata(page) {
  const terms = name => page.meta.rows
    .filter(row => row.name?.trim().toLowerCase() === name).map(row => row.value ?? '');
  const reference = entry => webUrl(entry.address?.trim(), page.base)?.href ?? '';
  const rel = (entry, type) => entry.rel?.toLowerCase().split(/\s+/).includes(type);
  return {
    title: page.title ?? '',
    descriptions: terms('description'),
    robots: page.meta.rows.filter(row => /^(?:robots|[a-z0-9-]*bot(?:-[a-z0-9-]+)?|slurp|baiduspider|yandex(?:[a-z]+)?)$/i.test(row.name?.trim() ?? '')),
    canonicals: page.references.rows.filter(row => rel(row, 'canonical'))
      .map(row => ({ raw: row.address, url: reference(row) })),
    languages: page.references.rows.filter(row => row.language && rel(row, 'alternate'))
      .map(row => ({ language: row.language, raw: row.address, url: reference(row) })),
    social: page.meta.rows.filter(row => /^(?:og|twitter):/i.test(row.name?.trim() ?? '')),
    metadata: page.meta.rows
  };
}

export function socialPreview(metadata, title, descriptions) {
  const value = name => metadata.find(row => row.name?.trim().toLowerCase() === name)?.value;
  const openGraph = {
    title: value('og:title') || title,
    description: value('og:description') || descriptions[0] || '',
    image: value('og:image') || ''
  };
  return {
    openGraph,
    x: {
      title: value('twitter:title') || openGraph.title,
      description: value('twitter:description') || openGraph.description,
      image: value('twitter:image') || openGraph.image
    }
  };
}

export function inspectStructured(entries) {
  return entries.map(({ raw, truncated }) => {
    if (truncated) return { state: 'Not parsed (size limit)', raw };
    try {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      const types = new Set();
      for (const node of list) {
        const graph = Array.isArray(node?.['@graph']) ? node['@graph'] : [];
        for (const item of [node, ...graph]) {
          for (const type of [item?.['@type']].flat()) {
            if (typeof type === 'string' && types.size < 50) types.add(type);
          }
        }
      }
      return { state: 'Valid JSON', types: [...types], raw };
    } catch {
      return { state: 'Invalid JSON', raw };
    }
  });
}

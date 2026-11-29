import { webUrl } from './urls.mjs';

export function inspectHeadings(rows) {
  return rows.map((row, index) => {
    const previous = Number(rows[index - 1]?.level[1] || 0);
    const level = Number(row.level[1]);
    return { ...row, skipsLevel: level > previous + 1 };
  });
}

export function inspectLinks(page) {
  const origin = webUrl(page.url)?.origin;
  return page.links.rows.map(row => {
    const parsed = webUrl(row.address === '' ? page.base : row.address, page.base);
    return {
      address: parsed?.href ?? row.address,
      label: row.label,
      type: !parsed ? 'Other' : parsed.origin === origin ? 'Internal' : 'External',
      nofollow: (row.rel ?? '').toLowerCase().split(/\s+/).includes('nofollow')
    };
  });
}

export function inspectImages(rows, base) {
  return rows.map(row => ({
    source: webUrl(row.source, base)?.href ?? row.source,
    alt: row.alt,
    state: row.alt === null ? 'Missing' : row.alt === '' ? 'Empty' : row.alt.trim() ? 'Present' : 'Whitespace',
    width: row.width,
    height: row.height
  }));
}

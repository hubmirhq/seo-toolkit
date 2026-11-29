// Executed in the inspected tab so requests use its exact origin without host grants.
export async function inspectHttp(expectedPage, targets, method) {
  if (location.href !== expectedPage) return null;
  const results = [];
  for (const target of targets.slice(0, 20)) {
    if (location.href !== expectedPage) break;
    const url = new URL(target, location.origin);
    if (url.origin !== location.origin || url.username || url.password || url.search || url.hash) continue;
    if (method === 'GET' && !['/robots.txt', '/sitemap.xml'].includes(url.pathname)) continue;
    const signal = AbortSignal.timeout(4000);
    try {
      const response = await fetch(url.href, {
        method, signal, mode: 'same-origin', credentials: 'omit', redirect: 'manual',
        referrerPolicy: 'no-referrer', cache: 'no-store'
      });
      const result = { address: url.href, status: response.status, redirect: response.type === 'opaqueredirect' };
      if (method === 'GET' && response.ok && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let size = 0;
        result.body = '';
        try {
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > 524288) {
              result.tooLarge = true;
              result.body = '';
              break;
            }
            result.body += decoder.decode(value, { stream: true });
          }
          if (!result.tooLarge) result.body += decoder.decode();
        } finally {
          if (result.tooLarge) void reader.cancel().catch(() => {});
          reader.releaseLock();
        }
      } else if (response.body) {
        void response.body.cancel().catch(() => {});
      }
      results.push(result);
    } catch {
      results.push({ address: url.href, error: signal.aborted ? 'Timed out' : 'Request unavailable' });
    }
  }
  return results;
}

export function inspectRobots(text) {
  if (/^\s*(?:<!doctype\s+html|<html\b)/i.test(text)) return null;
  const rows = [];
  for (const line of text.split(/\r\n?|\n/)) {
    const field = line.split('#')[0].match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
    if (field) rows.push([field[1].toLowerCase(), field[2]]);
    if (rows.length === 500) break;
  }
  return rows;
}

export function inspectSitemap(text, Parser = DOMParser) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) return null;
  const xml = new Parser().parseFromString(text, 'application/xml');
  const root = xml.documentElement;
  const namespace = 'http://www.sitemaps.org/schemas/sitemap/0.9';
  if (!['urlset', 'sitemapindex'].includes(root.localName) || root.namespaceURI !== namespace) return null;
  const childName = root.localName === 'urlset' ? 'url' : 'sitemap';
  const entry = node => [...node.children].find(child => child.localName === 'loc' && child.namespaceURI === namespace);
  const locations = [...root.children].filter(node => node.localName === childName && node.namespaceURI === namespace);
  const rows = locations.slice(0, 500).map(node => {
    const value = entry(node)?.textContent.trim() ?? '';
    try {
      const url = new URL(value);
      return [value, ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? 'Valid URL' : 'Invalid URL'];
    } catch {
      return [value, value ? 'Invalid URL' : 'Missing location'];
    }
  });
  return { type: root.localName, total: locations.length, rows };
}

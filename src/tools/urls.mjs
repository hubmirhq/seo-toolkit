export function webUrl(value, base) {
  if (!value) return null;
  try {
    const url = new URL(value, base);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

export function statusTargets(links, page, limit = 20) {
  const origin = new URL(page).origin;
  const urls = new Set();
  for (const { address } of links) {
    const url = webUrl(address);
    if (!url || url.origin !== origin || url.href.split('#')[0].includes('?')) continue;
    url.hash = '';
    urls.add(url.href);
  }
  return { urls: [...urls].slice(0, limit), total: urls.size };
}

export function searchUrl(page, scope) {
  const url = webUrl(page);
  if (!url || !['site', 'page'].includes(scope)) return null;
  // Limit search to conventional web hostnames. Local hosts and IPs stay local.
  const host = url.hostname;
  if (!/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/i.test(host) || /\.(?:localhost|local|internal|test|invalid|example|onion|lan|home|corp)$/i.test(host)) return null;
  const search = new URL('https://www.google.com/search');
  const term = scope === 'site' ? host : url.origin + url.pathname;
  search.searchParams.set('q', 'site:' + term);
  return search;
}

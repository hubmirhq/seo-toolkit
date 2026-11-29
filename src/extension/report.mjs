import { socialPreview } from '../tools/metadata.mjs';
import { searchUrl, statusTargets } from '../tools/urls.mjs';
import { action, block, downloadCsv, element, link, table } from './ui.mjs';

export function renderMetadata(report, root) {
  const { metadata, structured } = report;
  const snippet = block('Search snippet');
  const describe = value => value ? `${value} (${[...value].length} characters)` : 'Missing';
  snippet.append(table(['Field', 'Value'], [
    ['Title', describe(metadata.title)],
    ...((metadata.descriptions.length ? metadata.descriptions : ['']).map(value => ['Meta description', describe(value)])),
    ['Language', report.page.lang || null]
  ]));
  if (metadata.descriptions.length > 1) snippet.append(element('p', 'Multiple meta descriptions found.', 'finding'));
  const index = block('Canonical and robots');
  const canonicals = metadata.canonicals.map(row => [row.url || row.raw, row.url ? 'Valid URL' : 'Missing or unsupported URL']);
  index.append(table(['Canonical URL', 'Result'], canonicals, 'No canonical link found.'));
  if (canonicals.length > 1) index.append(element('p', 'Multiple canonical links found.', 'finding'));
  index.append(table(['Robots meta tag', 'Directives'], metadata.robots.map(row => [row.name, row.value]), 'No robots meta directives found.'));
  const languages = block(`Hreflang (${metadata.languages.length})`, true);
  languages.append(table(['Language', 'Alternate URL', 'Result'], metadata.languages.map(row => [
    row.language, row.url || row.raw, row.url ? 'Valid URL' : 'Missing or unsupported URL'
  ])));
  const social = block(`Social metadata (${metadata.social.length})`, true);
  const preview = socialPreview(metadata.social, metadata.title, metadata.descriptions);
  for (const [name, data] of [['Open Graph', preview.openGraph], ['X card', preview.x]]) {
    const card = element('div', undefined, 'preview');
    card.append(element('h3', name), element('p', data.title || 'Title unavailable'),
      element('p', data.description || 'Description unavailable', 'muted'));
    if (data.image) card.append(element('p', 'Image URL: ' + data.image, 'note'));
    social.append(card);
  }
  social.append(table(['Tag', 'Content'], metadata.social.map(row => [row.name, row.value])));
  const json = block(`JSON-LD (${structured.length})`, true);
  if (!structured.length) json.append(element('p', 'No JSON-LD blocks found.', 'note'));
  for (const [index, row] of structured.slice(0, 50).entries()) {
    const entry = block(`${index + 1}. ${row.state}${row.types?.length ? ' · ' + row.types.join(', ') : ''}`, true);
    entry.addEventListener('toggle', () => {
      if (entry.open && !entry.querySelector('pre')) entry.append(element('pre', row.raw));
    });
    json.append(entry);
  }
  if (structured.length > 50) json.append(element('p', 'Showing the first 50 JSON-LD blocks.', 'note'));
  const tags = block(`All metadata (${metadata.metadata.length})`, true);
  tags.append(table(['Tag', 'Content'], metadata.metadata.map(row => [row.name, row.value])));
  root.append(snippet, index, languages, social, json, tags);
}

export function renderContent(report, root, highlight, filter, setFilter) {
  const headings = block('Heading outline');
  const rowActions = element('div', undefined, 'actions');
  rowActions.append(action('Highlight headings', event => highlight(event, 'headings')), action('Clear highlights', event => highlight(event)));
  headings.append(rowActions, table(['Level', 'Heading', 'Structure'], report.headings.map(row => [
    row.level, row.text || '(Empty heading)', row.skipsLevel ? 'Skipped level' : '—'
  ])));
  const h1 = report.headings.filter(row => row.level === 'H1').length;
  if (h1 !== 1) headings.append(element('p', `${h1} H1 headings in the captured outline.`, 'finding'));

  const links = block('Links');
  const linkActions = element('div', undefined, 'actions');
  const selector = element('select');
  selector.setAttribute('aria-label', 'Filter links');
  for (const [value, label] of [['All', 'All links'], ['Internal', 'Internal'], ['External', 'External'], ['Nofollow', 'Nofollow'], ['Other', 'Other']]) {
    const option = element('option', label);
    option.value = value;
    selector.append(option);
  }
  selector.value = filter;
  const columns = ['URL', 'Anchor', 'Type', 'Nofollow'];
  const filtered = () => report.links.filter(row => selector.value === 'All' || row.type === selector.value ||
      (selector.value === 'Nofollow' && row.nofollow))
    .map(row => [row.address, row.label, row.type, row.nofollow ? 'Yes' : '—']);
  linkActions.append(selector, action('Highlight nofollow', event => highlight(event, 'nofollow')),
    action('Export links CSV', () => downloadCsv('seo-links', columns, filtered())));
  const list = element('div');
  function drawLinks() {
    list.replaceChildren(table(columns, filtered(), 'No links for this filter.'));
    setFilter(selector.value);
  }
  selector.addEventListener('change', drawLinks);
  drawLinks();
  links.append(linkActions, list);

  const images = block('Images');
  const imageColumns = ['Source', 'Alt text', 'Alt state', 'Width', 'Height'];
  const imageRows = report.images.map(row => [row.source, row.alt, row.state, row.width, row.height]);
  images.append(action('Export images CSV', () => downloadCsv('seo-images', imageColumns, imageRows)),
    table(imageColumns, imageRows, 'No images found.', [3, 4]));
  root.append(headings, links, images);
}

export function renderTechnical(report, root, run) {
  const files = block('Crawl files and link status');
  const targets = statusTargets(report.links, report.page.url);
  const output = element('div');
  output.setAttribute('aria-live', 'polite');
  const actions = element('div', undefined, 'actions');
  const routes = [['Check robots.txt', 'robots'], ['Check sitemap.xml', 'sitemap'], [`Check ${targets.urls.length} link statuses`, 'status']];
  for (const [label, type] of routes) {
    const button = action(label, async () => {
      const buttons = [...actions.querySelectorAll('button')];
      buttons.forEach(item => { item.disabled = true; });
      output.replaceChildren(element('p', 'Checking the active site…', 'note'));
      try {
        const result = await run(type, targets.urls);
        output.replaceChildren(result);
      } catch {
        output.replaceChildren(element('p', 'The tab changed or the browser blocked access. Inspect the page again.', 'finding'));
      } finally {
        buttons.forEach(item => { item.disabled = item.dataset.unavailable === 'true'; });
      }
    });
    if (type === 'status' && !targets.urls.length) {
      button.disabled = true;
      button.dataset.unavailable = 'true';
    }
    actions.append(button);
  }
  files.append(element('p', `${targets.urls.length} of ${targets.total} eligible internal URLs. Checks use the current site without cookies or redirect following.`, 'note'),
    actions, output);
  const search = block('Google site search');
  const site = searchUrl(report.page.url, 'site');
  const page = searchUrl(report.page.url, 'page');
  if (site && page) {
    search.append(element('p', 'Google receives the search shown below. Open the page search only if its path is public.', 'note'));
    for (const [label, url] of [['Search domain', site], ['Search page URL', page]]) {
      const item = link(`${label} · ${url.searchParams.get('q')} ↗`, url.href);
      item.className = 'search';
      search.append(item);
    }
  } else {
    search.append(element('p', 'Google searches are available for public web hostnames.', 'note'));
  }
  root.append(files, search);
}

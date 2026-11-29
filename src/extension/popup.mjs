import { capturePage } from '../tools/snapshot.mjs';
import { inspectHeadings, inspectImages, inspectLinks } from '../tools/content.mjs';
import { inspectMetadata, inspectStructured } from '../tools/metadata.mjs';
import { inspectHttp, inspectRobots, inspectSitemap } from '../tools/network.mjs';
import { webUrl } from '../tools/urls.mjs';
import { renderMetadata, renderContent, renderTechnical } from './report.mjs';
import { element, table } from './ui.mjs';

const api = globalThis.browser ?? globalThis.chrome;
const scan = document.querySelector('#scan');
const status = document.querySelector('#status');
const report = document.querySelector('#report');
const scope = document.querySelector('#page');
const summary = document.querySelector('#summary');
const nav = document.querySelector('#navigation');
const results = document.querySelector('#results');

const styles = {
  headings: 'h1,h2,h3,h4,h5,h6 { outline: 2px solid #086f68 !important; outline-offset: 2px !important; }',
  nofollow: 'a[rel~="nofollow" i],area[rel~="nofollow" i] { outline: 2px dashed #a34418 !important; outline-offset: 2px !important; }'
};

let current;
let section = 'overview';
let filter = 'All';

async function highlight(event, type) {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const target = { tabId: current.tabId };
    for (const css of type ? [styles[type]] : Object.values(styles)) {
      await api.scripting.removeCSS({ target, css, origin: 'USER' });
    }
    if (type) await api.scripting.insertCSS({ target, css: styles[type], origin: 'USER' });
    status.textContent = type ? `Highlighted ${type === 'headings' ? 'headings' : 'nofollow links'} on the page.` : 'Page highlights cleared.';
  } catch {
    status.textContent = 'The browser blocked access. Inspect the page again.';
  } finally {
    button.disabled = false;
  }
}

const resultStatus = row => row.redirect ? 'Redirect (left unfollowed)' : row.error || `HTTP ${row.status}`;

async function runCheck(type, urls) {
  const page = current.page.url;
  const path = type === 'robots' ? '/robots.txt' : '/sitemap.xml';
  const [{ result }] = await api.scripting.executeScript({
    target: { tabId: current.tabId },
    func: inspectHttp,
    args: [page, type === 'status' ? urls : [path], type === 'status' ? 'HEAD' : 'GET']
  });
  if (!result) throw new Error('Tab changed');
  if (type === 'status') return table(['URL', 'Response'], result.map(row => [row.address, resultStatus(row)]), 'No responses.');
  const [row] = result;
  if (!row) throw new Error('No response');
  const output = element('div');
  output.append(element('h3', `${path} · ${resultStatus(row)}`));
  if (row.tooLarge) output.append(element('p', 'Response exceeds the 512 KiB inspection limit.', 'note'));
  if (row.body === undefined || row.tooLarge) return output;
  if (type === 'robots') {
    const directives = inspectRobots(row.body);
    output.append(directives ? table(['Directive', 'Value'], directives, 'No directive lines found.')
      : element('p', 'The response appears to contain HTML.', 'note'));
  } else {
    const sitemap = inspectSitemap(row.body);
    if (sitemap) {
      output.append(element('p', `${sitemap.type} · ${sitemap.total} entries`, 'note'),
        table(['Location', 'Result'], sitemap.rows));
    } else {
      output.append(element('p', 'The response is not a supported sitemap document.', 'note'));
    }
  }
  return output;
}

function render() {
  results.replaceChildren();
  for (const button of nav.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.section === section));
  }
  if (section === 'overview') renderMetadata(current, results);
  if (section === 'content') renderContent(current, results, highlight, filter, value => { filter = value; });
  if (section === 'technical') renderTechnical(current, results, runCheck);
}

nav.addEventListener('click', event => {
  const value = event.target.closest('button')?.dataset.section;
  if (value && value !== section) {
    section = value;
    render();
  }
});

scan.addEventListener('click', async () => {
  scan.disabled = true;
  report.hidden = true;
  status.textContent = 'Reading the active tab…';
  try {
    const [tab] = await api.tabs.query({ active: true, currentWindow: true });
    const url = webUrl(tab?.url);
    if (!url || tab.id === undefined) throw new Error('Unsupported tab');
    const [{ result: page }] = await api.scripting.executeScript({ target: { tabId: tab.id }, func: capturePage });
    if (!webUrl(page?.url)) throw new Error('Unsupported page');
    current = {
      tabId: tab.id, page,
      metadata: inspectMetadata(page),
      headings: inspectHeadings(page.headings.rows),
      links: inspectLinks(page),
      images: inspectImages(page.images.rows, page.base),
      structured: inspectStructured(page.structured.rows)
    };
    const pageUrl = new URL(page.url);
    scope.textContent = pageUrl.host + pageUrl.pathname;
    summary.replaceChildren(...[['Headings', page.headings.total], ['Links', page.links.total], ['Images', page.images.total]].map(([name, count]) => {
      const item = element('div');
      item.append(element('dt', name), element('dd', count.toLocaleString()));
      return item;
    }));
    const clipped = [page.headings, page.links, page.images, page.meta, page.references, page.structured]
      .some(group => group.rows.length < group.total);
    status.textContent = clipped ? 'Some categories exceed the 500-item capture limit.' : '';
    render();
    report.hidden = false;
  } catch {
    current = undefined;
    scope.textContent = 'Active browser tab';
    status.textContent = 'This tab couldn’t be inspected. Use the extension button on a regular HTTP or HTTPS page.';
  } finally {
    scan.disabled = false;
  }
});

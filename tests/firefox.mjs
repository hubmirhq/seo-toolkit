import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { demoServer } from '../examples/serve.mjs';

const [driverPath, browserPath, archive] = process.argv.slice(2);
if (!driverPath || !browserPath || !archive) throw new Error('Usage: node tests/firefox.mjs GECKODRIVER FIREFOX FIREFOX_ZIP');
const addon = 'seo-toolkit@hubmir.com';
const requests = [];
const demo = demoServer(requests);
demo.listen(0, '127.0.0.1');
await once(demo, 'listening');
const fixture = 'http://127.0.0.1:' + demo.address().port + '/trail?private=fixture#demo';
const driver = spawn(driverPath, ['--port', '0', '--allow-system-access'], { stdio: ['ignore', 'pipe', 'pipe'] });
const terminated = once(driver, 'close');
let log = '';
let port;
driver.stdout.on('data', bytes => {
  log = (log + bytes).slice(-4000);
  port ??= log.match(/Listening on 127\.0\.0\.1:(\d+)/)?.[1];
});
driver.stderr.on('data', bytes => { log = (log + bytes).slice(-4000); });
let session;

async function waitFor(read, description) {
  for (let i = 0; i < 100; i++) {
    const result = await read();
    if (result) return result;
    await delay(100);
  }
  throw new Error('Timed out waiting for ' + description + '\n' + log);
}

async function request(method, path, data) {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method, headers: { 'content-type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: AbortSignal.timeout(30000)
  });
  const { value } = await response.json();
  if (!response.ok) throw new Error(`${path}: ${value.message}`);
  return value;
}
const command = (path, data) => request('POST', `/session/${session}${path}`, data);
const script = (source, ...args) => command('/execute/sync', { script: source, args });
const chromeSetup = `
  const { ExtensionParent } = ChromeUtils.importESModule("resource://gre/modules/ExtensionParent.sys.mjs");
  const { ViewPopup } = ChromeUtils.importESModule("resource:///modules/ExtensionPopups.sys.mjs");
  const chrome = Services.wm.getMostRecentWindow("navigator:browser");
  const extension = ExtensionParent.GlobalManager.getExtension(arguments[0]);
`;
const popup = body => script(chromeSetup + `
  const doc = ViewPopup.for(extension, chrome)?.browser?.contentDocument;
  if (!doc || !doc.querySelector('#scan')) return null;
  ${body}
`, addon);
const popupText = () => popup('return doc.body.innerText;');
const expectText = text => waitFor(async () => (await popupText())?.includes(text), text);
const clickSelector = selector => popup(`doc.querySelector(${JSON.stringify(selector)}).click(); return true;`);
const clickLabel = label => popup(`[...doc.querySelectorAll('button')].find(el => el.textContent.startsWith(${JSON.stringify(label)})).click(); return true;`);

try {
  await waitFor(() => port, 'GeckoDriver');
  const result = await request('POST', '/session', { capabilities: { alwaysMatch: {
    browserName: 'firefox',
    'moz:firefoxOptions': {
      binary: resolve(browserPath),
      args: ['-headless'],
      prefs: {
        'extensions.webextensions.remote': false,
        'network.proxy.type': 1,
        'network.proxy.http': '127.0.0.1',
        'network.proxy.http_port': 1,
        'network.proxy.ssl': '127.0.0.1',
        'network.proxy.ssl_port': 1,
        'network.proxy.no_proxies_on': 'localhost, 127.0.0.1',
        'network.trr.mode': 5,
        'datareporting.healthreport.uploadEnabled': false,
        'toolkit.telemetry.enabled': false
      }
    }
  } } });
  session = result.sessionId;
  const version = result.capabilities.browserVersion;
  assert.equal(await command('/moz/addon/install', { path: resolve(archive), temporary: true }), addon);
  console.log(`Firefox ${version}: installed temporary ZIP ${addon}`);
  assert.deepEqual(requests, []);
  await command('/url', { url: fixture });
  await command('/moz/context', { context: 'chrome' });
  await script(chromeSetup + `
    const action = ExtensionParent.apiManager.global.browserActionFor(extension);
    if (!action) throw new Error('Toolbar action missing');
    chrome.focus();
    action.triggerAction(chrome);
    return true;
  `, addon);
  await expectText('Inspect page');
  assert.deepEqual(requests.map(row => row.path), ['/trail?private=fixture']);
  await clickSelector('#scan');
  await expectText('Trail Notes | Ridge walks');
  await clickSelector('[data-section="content"]');
  await expectText('Skipped level');
  await clickLabel('Highlight headings');
  await expectText('Highlighted headings');
  await clickLabel('Highlight nofollow');
  await expectText('Highlighted nofollow links');
  await clickLabel('Clear highlights');
  await expectText('Page highlights cleared');
  await clickSelector('[data-section="technical"]');
  await expectText('Google searches are available for public web hostnames');
  await clickLabel('Check robots.txt');
  await expectText('/robots.txt · HTTP 200');
  await clickLabel('Check sitemap.xml');
  await expectText('urlset · 1 entries');
  await clickLabel('Check 4 link statuses');
  await expectText('Redirect (left unfollowed)');
  assert.match(await popupText(), /HTTP 404/);
  assert.deepEqual(requests.slice(1).map(row => `${row.method} ${row.path}`),
    ['GET /robots.txt', 'GET /sitemap.xml', 'HEAD /routes', 'HEAD /missing', 'HEAD /redirect', 'HEAD /export-demo']);
  assert.ok(requests.slice(1).every(({ headers }) => !headers.cookie && !headers.authorization && !headers.referer));
  console.log(`Firefox ${version}: verified popup, active-tab capture, highlights, crawl files and same-origin status requests`);
} finally {
  if (session) await request('DELETE', '/session/' + session).catch(() => {});
  driver.kill('SIGTERM');
  await terminated.catch(() => {});
  await new Promise(done => demo.close(done));
}

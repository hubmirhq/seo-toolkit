import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { demoServer } from '../examples/serve.mjs';

const [binary, unpacked, screenshot] = process.argv.slice(2);
if (!binary || !unpacked) throw new Error('Usage: node tests/chromium.mjs BROWSER UNPACKED_DIRECTORY [SCREENSHOT]');
const actionDriver = process.env.TOOLKIT_XDOTOOL;
const profile = await mkdtemp(join(tmpdir(), 'seo-toolkit-test-'));
const netLog = join(profile, 'network.json');
const requests = [];
const server = demoServer(requests);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://inspect.example.org:' + server.address().port;

const browser = spawn(binary, [
  '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
  ...(actionDriver ? ['--window-size=1280,900'] : ['--headless=new']), '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
  '--disable-component-update', '--disable-sync', '--no-sandbox', '--no-proxy-server', '--disable-gpu',
  '--disable-search-engine-choice-screen', '--disable-features=MediaRouter,Translate',
  '--host-resolver-rules=MAP inspect.example.org 127.0.0.1, MAP * ~NOTFOUND',
  '--user-data-dir=' + profile, '--log-net-log=' + netLog, 'about:blank'
], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });

let diagnostics = '';
browser.stderr.on('data', data => { diagnostics = (diagnostics + data).slice(-4000); });
const closed = once(browser, 'close');
const pending = new Map();
let sequence = 0;
let buffer = '';
browser.stdio[4].setEncoding('utf8');
browser.stdio[4].on('data', chunk => {
  buffer += chunk;
  let end;
  while ((end = buffer.indexOf('\0')) >= 0) {
    const text = buffer.slice(0, end);
    buffer = buffer.slice(end + 1);
    const message = JSON.parse(text);
    const handler = pending.get(message.id);
    if (!handler) continue;
    pending.delete(message.id);
    handler(message);
  }
});
function send(method, params = {}, sessionId) {
  return new Promise((accept, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`CDP timeout: ${method} ${sessionId ?? ""} ${params.expression?.slice(0, 90) ?? ""}\n${diagnostics}`));
    }, 8000);
    pending.set(id, ({ error, result }) => {
      clearTimeout(timer);
      if (error) reject(new Error(method + ': ' + error.message));
      else accept(result);
    });
    browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
}
async function waitFor(read, description) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const result = await read();
    if (result) return result;
    await delay(100);
  }
  throw new Error('Timed out waiting for ' + description);
}
const allTargets = async () => (await send('Target.getTargets', { filter: [{}] })).targetInfos;
const attach = async targetId => (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
async function evaluate(session, expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }, session);
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || expression);
  return result.result.value;
}
const readText = (session, selector = 'body') => evaluate(session, `document.querySelector(${JSON.stringify(selector)})?.innerText`);
const click = (session, selector) => evaluate(session, `document.querySelector(${JSON.stringify(selector)}).click()`);
const clickText = (session, label) => evaluate(session, `[...document.querySelectorAll('button,a')].find(el => el.textContent.startsWith(${JSON.stringify(label)})).click()`);
const expectText = (session, text) => waitFor(async () => (await readText(session))?.includes(text), text);

try {
  const version = await send('Browser.getVersion');
  console.log(version.product + ': browser started');
  const page = await waitFor(async () => (await allTargets()).find(item => item.type === 'page'), 'first tab');
  const pageSession = await attach(page.targetId);
  const { id } = await send('Extensions.loadUnpacked', { path: resolve(unpacked) });
  assert.equal(id, 'kfmocdobpjhcnfcmkejpchkgaloggack');
  await delay(200);
  assert.deepEqual(requests, []);
  await send('Page.navigate', { url: origin + '/trail?private=fixture#top' }, pageSession);
  await expectText(pageSession, 'Trail Notes field guides');
  await evaluate(pageSession, `(() => {
    const meta = document.createElement('meta');
    meta.name = 'malicious-demo';
    meta.content = '<img id="fixture-injection" src="https://media.example.org/executed" onerror="window.fixtureExecuted=true">';
    document.head.append(meta);
  })()`);
  const tab = await waitFor(async () => (await allTargets()).find(item => item.type === 'tab'), 'tab target');
  console.log('Fixture loaded and tab identified');
  if (actionDriver) {
    await send('Target.activateTarget', { targetId: page.targetId });
    execFileSync(actionDriver, ['search', '--sync', '--onlyvisible', '--pid', String(browser.pid),
      'windowfocus', 'key', '--clearmodifiers', 'alt+shift+u'], { timeout: 5000 });
  } else {
    await send('Extensions.triggerAction', { id, targetId: tab.targetId });
  }
  const popup = await waitFor(async () => (await allTargets()).find(item => item.url.startsWith('chrome-extension://' + id)), 'toolbar popup');
  console.log('Toolbar popup: ' + popup.type);
  const popupSession = await attach(popup.targetId);
  await waitFor(async () => await evaluate(popupSession, 'document.readyState') === 'complete', 'popup scripts');
  await expectText(popupSession, 'Inspect page');
  console.log('Popup DOM ready');
  assert.deepEqual(requests.map(row => row.path), ['/trail?private=fixture']);
  async function scan() {
    const started = performance.now();
    await click(popupSession, '#scan');
    try {
      await expectText(popupSession, 'Trail Notes | Ridge walks');
    } catch (error) {
      throw new Error('Scan did not render: ' + await readText(popupSession, '#status'), { cause: error });
    }
    return Math.round(performance.now() - started);
  }
  const sampleTime = await scan();
  assert.match(await readText(popupSession), /Canonical and robots/);
  await evaluate(popupSession, `document.querySelectorAll('#results > details').forEach(el => { el.open = true; })`);
  await expectText(popupSession, 'Ridge walks from Trail Notes');
  await expectText(popupSession, 'Valid JSON · WebPage');
  await expectText(popupSession, '/fr/sentiers');
  await expectText(popupSession, 'id="fixture-injection"');
  assert.equal(await evaluate(popupSession, 'Boolean(document.querySelector("#fixture-injection") || window.fixtureExecuted)'), false);
  assert.deepEqual(requests.map(row => row.path), ['/trail?private=fixture']);
  if (screenshot) {
    await evaluate(popupSession, `document.querySelectorAll('#results > details').forEach(el => { el.open = false; })`);
    const area = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, popupSession);
    await writeFile(screenshot, Buffer.from(area.data, 'base64'));
  }

  await evaluate(pageSession, `(() => {
    const extra = document.createElement('div');
    extra.id = 'fixture-large-set';
    for (let i = 0; i < 510; i++) {
      const link = document.createElement('a');
      link.href = '/fixture-link-' + i;
      link.textContent = 'Synthetic link ' + i;
      extra.append(link);
    }
    document.body.append(extra);
  })()`);
  const largeTime = await scan();
  await expectText(popupSession, '500-item capture limit');
  assert.match(await readText(popupSession, '#summary'), /518/);
  assert.ok(sampleTime <= 1500 && largeTime <= 1500, 'local scan performance budget');
  console.log(`Local scan: 8 links in ${sampleTime} ms and 518 links in ${largeTime} ms`);
  await evaluate(pageSession, 'document.querySelector("#fixture-large-set").remove()');
  await scan();

  await click(popupSession, '[data-section="content"]');
  await expectText(popupSession, 'Skipped level');
  await expectText(popupSession, 'Missing');
  await expectText(popupSession, 'Empty');
  await clickText(popupSession, 'Highlight headings');
  await expectText(popupSession, 'Highlighted headings');
  assert.equal(await evaluate(pageSession, 'getComputedStyle(document.querySelector("h1")).outlineStyle'), 'solid');
  await clickText(popupSession, 'Highlight nofollow');
  await expectText(popupSession, 'Highlighted nofollow links');
  assert.equal(await evaluate(pageSession, 'getComputedStyle(document.querySelector("[rel=nofollow]")).outlineStyle'), 'dashed');
  await clickText(popupSession, 'Clear highlights');
  await expectText(popupSession, 'Page highlights cleared');
  assert.equal(await evaluate(pageSession, 'getComputedStyle(document.querySelector("[rel=nofollow]")).outlineStyle'), 'none');
  assert.equal(await evaluate(pageSession, 'getComputedStyle(document.querySelector("h1")).outlineStyle'), 'none');
  await evaluate(popupSession, `(() => {
    const input = document.querySelector('select');
    input.value = 'Nofollow';
    input.dispatchEvent(new Event('change'));
  })()`);
  assert.match(await readText(popupSession), /Open regional maps/);
  assert.doesNotMatch(await readText(popupSession), /Browse routes/);
  await evaluate(popupSession, `(() => {
    const input = document.querySelector('select');
    input.value = 'All';
    input.dispatchEvent(new Event('change'));
  })()`);
  await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: profile });
  await clickText(popupSession, 'Export links CSV');
  await clickText(popupSession, 'Export images CSV');
  await waitFor(async () => {
    const names = await readdir(profile);
    return ['seo-links.csv', 'seo-images.csv'].every(name => names.includes(name));
  }, 'both CSV files');
  assert.match(await readFile(join(profile, 'seo-links.csv'), 'utf8'), /"'=2\+2"/);
  assert.match(await readFile(join(profile, 'seo-images.csv'), 'utf8'), /"Missing"/);

  await click(popupSession, '[data-section="technical"]');
  await expectText(popupSession, 'Google site search');
  assert.deepEqual(requests.map(row => row.path), ['/trail?private=fixture']);
  await clickText(popupSession, 'Check robots.txt');
  await expectText(popupSession, '/robots.txt · HTTP 200');
  await expectText(popupSession, '/private/');
  await clickText(popupSession, 'Check sitemap.xml');
  await expectText(popupSession, 'urlset · 1 entries');
  await expectText(popupSession, 'Valid URL');
  await clickText(popupSession, 'Check 4 link statuses');
  await expectText(popupSession, 'Redirect (left unfollowed)');
  assert.match(await readText(popupSession), /HTTP 204/);
  assert.match(await readText(popupSession), /HTTP 404/);
  assert.deepEqual(requests.slice(1).map(row => `${row.method} ${row.path}`),
    ['GET /robots.txt', 'GET /sitemap.xml', 'HEAD /routes', 'HEAD /missing', 'HEAD /redirect', 'HEAD /export-demo']);
  assert.ok(requests.slice(1).every(({ headers }) => !headers.cookie && !headers.authorization && !headers.referer));
  const google = await evaluate(popupSession, `Array.from(document.querySelectorAll('a.search'), el => el.href)`);
  assert.equal(new URL(google[0]).searchParams.get('q'), 'site:inspect.example.org');
  assert.equal(new URL(google[1]).searchParams.get('q'), 'site:' + origin + '/trail');
  const existingTabs = new Set((await allTargets()).filter(item => item.type === 'tab').map(item => item.targetId));
  const point = await evaluate(popupSession, `(() => {
    const link = document.querySelectorAll('a.search')[1];
    link.scrollIntoView({ block: 'center' });
    const rect = link.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 }, popupSession);
  const release = send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 }, popupSession);
  void release.catch(() => {});
  await waitFor(async () => (await allTargets()).some(item => item.type === 'tab' && !existingTabs.has(item.targetId)),
    'explicit Google navigation');
  console.log(version.product + ': installed with activeTab, inspected all sections, checked network, tested highlights, search, CSV and literal rendering');

  async function assertNetworkLog() {
    const network = JSON.parse(await readFile(netLog, 'utf8'));
    const start = network.constants.logEventTypes.URL_REQUEST_START_JOB;
    const urls = network.events.filter(event => event.type === start).map(event => event.params?.url).filter(Boolean);
    assert.ok(urls.some(url => url.includes('/robots.txt')));
    assert.ok(urls.some(url => url.startsWith('https://www.google.com/search?')));
    for (const url of urls) {
      assert.doesNotMatch(url, /https?:\/\/(?:[^/]*\.)?hubmir\.(?:com|ru)\//i);
      assert.doesNotMatch(url, /https:\/\/(?:media|redirect)\.example\.org\//i);
    }
  }
  await send('Browser.close');
  await closed;
  await assertNetworkLog();
} finally {
  if (browser.exitCode === null) browser.kill('SIGTERM');
  await closed.catch(() => {});
  await new Promise(done => server.close(done));
  await rm(profile, { recursive: true, force: true });
}

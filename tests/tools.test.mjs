import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inspectHeadings, inspectImages, inspectLinks } from '../src/tools/content.mjs';
import { toCsv } from '../src/tools/csv.mjs';
import { inspectMetadata, inspectStructured, socialPreview } from '../src/tools/metadata.mjs';
import { inspectRobots } from '../src/tools/network.mjs';
import { searchUrl, statusTargets, webUrl } from '../src/tools/urls.mjs';

const url = 'https://routes.example.org/trail?view=demo#top';
const base = 'https://routes.example.org/guides/';

test('metadata preserves duplicate descriptions and resolves canonical and alternate references', () => {
  const result = inspectMetadata({
    title: 'Trail notes',
    url, base,
    meta: { rows: [
      { name: 'Description', value: 'Plan a walk' }, { name: 'description', value: 'Maps' },
      { name: 'robots', value: 'index' }, { name: 'GOOGLEBOT', value: 'nofollow' },
      { name: 'og:title', value: 'Trail notes for social' }
    ] },
    references: { rows: [
      { rel: 'canonical', address: '../trail' },
      { rel: 'alternate', language: 'fr', address: 'javascript:0' }
    ] }
  });
  assert.deepEqual(result.descriptions, ['Plan a walk', 'Maps']);
  assert.equal(result.robots.length, 2);
  assert.equal(result.canonicals[0].url, 'https://routes.example.org/trail');
  assert.equal(result.languages[0].url, '');
  assert.equal(socialPreview(result.social, result.title, result.descriptions).x.title, 'Trail notes for social');
});

test('JSON-LD distinguishes valid JSON, syntax errors and limited blocks', () => {
  const rows = inspectStructured([
    { raw: '{"@graph":[{"@type":["Article","WebPage"]},{"@type":"Article"}]}' },
    { raw: '{' }, { raw: '[]', truncated: true },
    { raw: '{"__proto__":{"sentinel":true}}' }
  ]);
  assert.deepEqual(rows[0].types, ['Article', 'WebPage']);
  assert.deepEqual(rows.slice(1).map(row => row.state), ['Invalid JSON', 'Not parsed (size limit)', 'Valid JSON']);
  assert.equal({}.sentinel, undefined);
});

test('headings preserve order and flag skipped levels', () => {
  const headings = inspectHeadings([{ level: 'H1' }, { level: 'H3' }, { level: 'H2' }, { level: 'H3' }]);
  assert.deepEqual(headings.map(row => row.skipsLevel), [false, true, false, false]);
});

test('link classification has explicit handling for non-web links and base URLs', () => {
  const links = inspectLinks({ url, base, links: { rows: [
    { address: 'ridge', rel: 'external NOFOLLOW' },
    { address: 'https://other.example.org/' }, { address: 'mailto:demo@example.org' }, { address: '' }
  ] } });
  assert.deepEqual(links.map(row => row.type), ['Internal', 'External', 'Other', 'Internal']);
  assert.equal(links[0].address, base + 'ridge');
  assert.equal(links[0].nofollow, true);
  assert.equal(links[3].address, base);
});

test('image accessibility states distinguish absent, empty, whitespace and text', () => {
  const rows = inspectImages([null, '', ' \t', 'Ridge'].map(alt => ({ source: '../ridge.png', alt })), base);
  assert.deepEqual(rows.map(row => row.state), ['Missing', 'Empty', 'Whitespace', 'Present']);
  assert.equal(rows[1].source, 'https://routes.example.org/ridge.png');
});

test('formula-like and delimiter-bearing cells are neutralized in CSV', () => {
  const text = toCsv(['Title'], [['=2+2'], ['  @SUM(1,2)'], ['\tword'], ['＝1+1'], ['Ridge, "blue"\nOpen']]);
  assert.equal(text, `"Title"\r\n"'=2+2"\r\n"'  @SUM(1,2)"\r\n"'\tword"\r\n"'＝1+1"\r\n"Ridge, ""blue""\nOpen"\r\n`);
});

test('status checks exclude off-origin URLs, query strings and credentials and remove fragments', () => {
  const links = [
    'https://routes.example.org/a#x', 'https://routes.example.org/a#y', 'https://routes.example.org/b',
    'https://routes.example.org/?private=demo', 'https://routes.example.org/?',
    'https://user:pass@routes.example.org/', 'http://routes.example.org/a', 'https://other.example.org/'
  ].map(address => ({ address }));
  assert.deepEqual(statusTargets(links, url, 1), { urls: ['https://routes.example.org/a'], total: 2 });
});

test('Google site searches exclude queries and fragments and reject credentials and local names', () => {
  assert.equal(searchUrl(url, 'site').searchParams.get('q'), 'site:routes.example.org');
  assert.equal(searchUrl(url, 'page').searchParams.get('q'), 'site:https://routes.example.org/trail');
  for (const value of ['http://127.0.0.1/', 'https://server.local/', 'https://user:pass@routes.example.org/']) {
    assert.equal(searchUrl(value, 'page'), null);
  }
  assert.equal(webUrl('data:text/plain,data'), null);
});

test('robots parsing preserves repeated directives and strips comments', () => {
  assert.deepEqual(inspectRobots('User-agent: *\r\nDisallow: /demo/ # note\nDisallow: \n# comment'),
    [['user-agent', '*'], ['disallow', '/demo/'], ['disallow', '']]);
  assert.equal(inspectRobots('<!DOCTYPE html><title>Fallback</title>'), null);
});

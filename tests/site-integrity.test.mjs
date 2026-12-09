// Checks that guard the parts of this site other systems depend on, and the
// promises the site makes about itself.
//
//   - The two .well-known files stay valid and keep their headers: Android
//     passkeys need assetlinks.json, and the portal's "Check the count"
//     reads qubism-signing-keys.json.
//   - Every page works under the Content-Security-Policy in vercel.json:
//     no inline scripts, no <style> elements, no style attributes.
//   - Every page loads only files from this site (the legal page promises
//     "no third parties in your browser"), and every internal link resolves.
//   - Every page carries the legal links, and matches partials/.
//   - No page makes a claim the project cannot stand behind.
//
// Run: node --test "tests/**/*.test.mjs"

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, normalize, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { applyPartials, listPages, pagePathFor, readPartials } from '../tools/sync-partials.mjs';

const SITE_ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const PAGES = listPages(SITE_ROOT);
const readSiteFile = (relativePath) => readFileSync(join(SITE_ROOT, relativePath), 'utf8');
const VERCEL_CONFIG = JSON.parse(readSiteFile('vercel.json'));

/** Words and phrases the site must not use about Qubism: each would claim something not (yet) true. */
const FORBIDDEN_CLAIMS = [
  'certified',
  'unhackable',
  'inec-approved',
  'inec approved',
  'production ready',
  'production-ready',
  'post-quantum',
  'coercion-resistant',
  'coercion resistant',
  'independently audited',
  'wcag compliant',
  'hsm-protected',
  'military-grade',
  'works offline',
  'one voter per phone',
];

function headersFor(source) {
  const rule = VERCEL_CONFIG.headers.find((candidate) => candidate.source === source);
  assert.ok(rule, `vercel.json has no headers entry for ${source}`);
  return Object.fromEntries(rule.headers.map(({ key, value }) => [key, value]));
}

/** Every value of `attribute` in the page, e.g. all href="..." values. */
function attributeValues(html, attribute) {
  const pattern = new RegExp(`\\s${attribute}="([^"]*)"`, 'g');
  return [...html.matchAll(pattern)].map((match) => match[1]);
}

/** The opening tags in the page that load something: scripts, stylesheets, icons, images, media. */
function resourceLoadingTags(html) {
  const tagPattern = /<(script|img|video|source|link)\b[^>]*>/g;
  return [...html.matchAll(tagPattern)]
    .map((match) => match[0])
    .filter((tag) => !(tag.startsWith('<link') && /rel="canonical"/.test(tag)));
}

/** Where a site-relative URL is served from under cleanUrls, or null if nothing would answer. */
function resolveSitePath(urlPath) {
  const pathOnly = decodeURIComponent(urlPath.split(/[?#]/)[0]);
  const candidates = pathOnly.endsWith('/') ? [`${pathOnly}index.html`] : [pathOnly, `${pathOnly}.html`];

  for (const candidate of candidates) {
    const filePath = normalize(join(SITE_ROOT, candidate));
    if (filePath.startsWith(SITE_ROOT + sep) && existsSync(filePath) && statSync(filePath).isFile()) {
      return filePath;
    }
  }
  return null;
}

function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function listFilesUnder(relativeDirectory, extension) {
  const found = [];
  for (const entry of readdirSync(join(SITE_ROOT, relativeDirectory), { withFileTypes: true })) {
    const relativePath = `${relativeDirectory}/${entry.name}`;
    if (entry.isDirectory()) {
      found.push(...listFilesUnder(relativePath, extension));
    } else if (entry.name.endsWith(extension)) {
      found.push(relativePath);
    }
  }
  return found;
}

// ---------- The .well-known files ----------

test('assetlinks.json is valid and still lets the Qubism app use passkeys on this domain', () => {
  const statements = JSON.parse(readSiteFile('.well-known/assetlinks.json'));
  const qubismTargets = statements.filter((statement) => statement.target?.package_name === 'com.maekertechnologies.qubism');

  assert.ok(qubismTargets.length > 0, 'no statement for com.maekertechnologies.qubism');
  for (const statement of qubismTargets) {
    assert.ok(statement.target.sha256_cert_fingerprints.length > 0);
  }
  assert.equal(headersFor('/.well-known/assetlinks.json')['Content-Type'], 'application/json');
});

test('qubism-signing-keys.json is valid and readable by the portal from another origin', () => {
  const signingKeys = JSON.parse(readSiteFile('.well-known/qubism-signing-keys.json'));

  assert.ok(signingKeys.key_sets.length > 0);
  for (const keySet of signingKeys.key_sets) {
    assert.match(keySet.key_set_sha256, /^[0-9a-f]{64}$/);
    assert.match(keySet.api_base_url, /^https:\/\//);
  }
  const headers = headersFor('/.well-known/qubism-signing-keys.json');
  assert.equal(headers['Content-Type'], 'application/json');
  assert.equal(headers['Access-Control-Allow-Origin'], '*');
});

test('vercel.json keeps clean URLs and a strict Content-Security-Policy', () => {
  assert.equal(VERCEL_CONFIG.cleanUrls, true);
  const policy = headersFor('/(.*)')['Content-Security-Policy'];

  assert.match(policy, /script-src 'self'/);
  assert.match(policy, /style-src 'self'/);
  assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval/);
});

// ---------- Every page ----------

for (const fileName of PAGES) {
  const html = readSiteFile(fileName);

  test(`${fileName}: nothing inline that the Content-Security-Policy would block`, () => {
    assert.doesNotMatch(html, /<style\b/, 'a <style> element');
    assert.doesNotMatch(html, /\sstyle="/, 'a style="" attribute');
    assert.doesNotMatch(html, /\son[a-z]+="/, 'an inline event handler');
    assert.doesNotMatch(html, /javascript:/i, 'a javascript: URL');
    for (const scriptTag of html.match(/<script\b[^>]*>/g) ?? []) {
      assert.match(scriptTag, /\ssrc="/, `an inline script: ${scriptTag}`);
    }
  });

  test(`${fileName}: loads files from this site only`, () => {
    for (const tag of resourceLoadingTags(html)) {
      for (const url of [...attributeValues(tag, 'src'), ...attributeValues(tag, 'href'), ...attributeValues(tag, 'poster')]) {
        assert.ok(url.startsWith('/') && !url.startsWith('//'), `${fileName} loads ${url} from elsewhere`);
      }
    }
  });

  test(`${fileName}: every link and file on this site exists`, () => {
    const sitePaths = [...attributeValues(html, 'href'), ...attributeValues(html, 'src'), ...attributeValues(html, 'poster')]
      .filter((url) => url.startsWith('/') && !url.startsWith('//'));

    for (const sitePath of sitePaths) {
      assert.ok(resolveSitePath(sitePath), `${fileName} points at ${sitePath}, which does not exist`);
    }
  });

  test(`${fileName}: links to the privacy policy, account deletion and legal notices`, () => {
    for (const legalPath of ['/privacy', '/delete-account', '/legal']) {
      assert.ok(attributeValues(html, 'href').includes(legalPath), `no link to ${legalPath}`);
    }
  });

  test(`${fileName}: matches the shared pieces in partials/`, () => {
    const synced = applyPartials(html, { partials: readPartials(), pagePath: pagePathFor(fileName) });
    assert.equal(synced, html, 'out of date: run node tools/sync-partials.mjs');
  });

  test(`${fileName}: makes no claim the project cannot stand behind`, () => {
    const text = visibleText(html);
    for (const claim of FORBIDDEN_CLAIMS) {
      assert.ok(!text.includes(claim), `uses "${claim}"`);
    }
  });

  // The owner asked for plain headings: one face, one colour, no words picked
  // out in another font or colour.
  test(`${fileName}: headings are plain text, with no words styled apart`, () => {
    for (const [, level, headingContent] of html.matchAll(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/g)) {
      assert.doesNotMatch(headingContent, /<(span|em|i|strong|b)\b/, `an <h${level}> with styled words: ${headingContent}`);
    }
  });
}

// ---------- Stylesheets ----------

test('every url() in the stylesheets points at a file on this site', () => {
  for (const stylesheet of listFilesUnder('assets/css', '.css')) {
    // Data URIs are removed first: an inline SVG can hold url() references of its own.
    const cssWithoutDataUris = readSiteFile(stylesheet).replace(/url\(\s*(['"])data:[\s\S]*?\1\s*\)/g, '');
    for (const match of cssWithoutDataUris.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
      const url = match[1];
      assert.ok(url.startsWith('/'), `${stylesheet} loads ${url} from elsewhere`);
      assert.ok(resolveSitePath(url), `${stylesheet} points at ${url}, which does not exist`);
    }
  }
});

// ---------- Theme ----------

/** Reads the string a file assigns to `name`, as written in the source, so neither script has to run under Node. */
function readAssignedString(relativePath, name) {
  const source = readSiteFile(relativePath);
  const match = source.match(new RegExp(`${name}\\s*=\\s*'([^']+)'`));
  assert.ok(match, `${relativePath} no longer assigns ${name} a quoted string`);
  return match[1];
}

test('boot.js reads the theme under the same key the theme switch saves it', () => {
  // A mismatch would not break anything visibly at first: the switch would
  // work, but every new page would open dark again.
  const keyBootReads = readAssignedString('assets/js/boot.js', 'QUBISM_THEME_STORAGE_KEY');
  const keySwitchSaves = readAssignedString('assets/js/chrome/theme-switch.js', 'THEME_STORAGE_KEY');
  assert.equal(keyBootReads, keySwitchSaves);
});

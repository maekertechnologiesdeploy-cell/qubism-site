// Copies the shared pieces in partials/ (the head, header and footer, and the
// demo cards and voter-phone pieces some pages show) into every page.
//
// The site has no build step on Vercel: the .html files at the root are what
// is served. Each page marks where a shared piece goes:
//
//   <!-- partial:header -->
//   ...whatever is between the markers is replaced...
//   <!-- /partial:header -->
//
// so pages stay plain HTML that anyone can edit directly (the privacy policy
// included), and only the marked regions are managed here. In the header,
// the link to the page itself gets aria-current="page".
//
// Usage:
//   node tools/sync-partials.mjs           rewrite pages that are out of date
//   node tools/sync-partials.mjs --check   change nothing; exit 1 if any page is out of date

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PARTIALS_DIRECTORY = join(SITE_ROOT, 'partials');
const PARTIAL_NAMES = ['head-common', 'header', 'footer', 'demos', 'voter-phone', 'voter-steps'];

export function listPages(siteRoot = SITE_ROOT) {
  return readdirSync(siteRoot).filter((fileName) => fileName.endsWith('.html'));
}

/** "index.html" -> "/", "technology.html" -> "/technology" (Vercel's cleanUrls form). */
export function pagePathFor(fileName) {
  const baseName = fileName.replace(/\.html$/, '');
  return baseName === 'index' ? '/' : `/${baseName}`;
}

export function readPartials(partialsDirectory = PARTIALS_DIRECTORY) {
  return Object.fromEntries(
    PARTIAL_NAMES.map((name) => [name, readFileSync(join(partialsDirectory, `${name}.html`), 'utf8').trimEnd()]),
  );
}

/** Marks the header's link to this page as the current one. */
function markCurrentPage(headerHtml, pagePath) {
  return headerHtml.replaceAll(`href="${pagePath}"`, `href="${pagePath}" aria-current="page"`);
}

/** The page with every marked region replaced by its partial. Unmarked pages come back unchanged. */
export function applyPartials(pageHtml, { partials, pagePath }) {
  let updatedHtml = pageHtml;

  for (const name of PARTIAL_NAMES) {
    const startMarker = `<!-- partial:${name} -->`;
    const endMarker = `<!-- /partial:${name} -->`;
    const startIndex = updatedHtml.indexOf(startMarker);
    const endIndex = updatedHtml.indexOf(endMarker);

    if (startIndex === -1 && endIndex === -1) {
      continue;
    }
    if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
      throw new Error(`The page at ${pagePath} has an unmatched marker for the "${name}" partial.`);
    }

    const content = name === 'header' ? markCurrentPage(partials[name], pagePath) : partials[name];
    updatedHtml =
      updatedHtml.slice(0, startIndex + startMarker.length) + `\n${content}\n` + updatedHtml.slice(endIndex);
  }
  return updatedHtml;
}

function main() {
  const isCheckOnly = process.argv.includes('--check');
  const partials = readPartials();
  const outdatedPages = [];

  for (const fileName of listPages()) {
    const pagePath = join(SITE_ROOT, fileName);
    const currentHtml = readFileSync(pagePath, 'utf8');
    const syncedHtml = applyPartials(currentHtml, { partials, pagePath: pagePathFor(fileName) });

    if (syncedHtml !== currentHtml) {
      outdatedPages.push(fileName);
      if (!isCheckOnly) {
        writeFileSync(pagePath, syncedHtml);
      }
    }
  }

  if (isCheckOnly && outdatedPages.length > 0) {
    console.error(`Out of date with partials/: ${outdatedPages.join(', ')}. Run: node tools/sync-partials.mjs`);
    process.exit(1);
  }
  console.log(isCheckOnly ? 'Every page matches partials/.' : `Updated: ${outdatedPages.join(', ') || 'nothing'}`);
}

const isRunDirectly = process.argv[1] && fileURLToPath(import.meta.url) === join(process.argv[1]);
if (isRunDirectly) {
  main();
}

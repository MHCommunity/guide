// Writes public/sitemap.xml and public/robots.txt from the Markdoc pages in src/pages.
// Runs automatically before `npm run build` (prebuild); run by hand with `npm run seo`.

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import nextEnv from '@next/env';

const root = fileURLToPath(new URL('..', import.meta.url));

// Load .env, .env.production etc. the way `next build` does, so NEXT_PUBLIC_SITE_URL set in
// an env file reaches the sitemap too. seo.mjs reads it at import time, so import it after.
nextEnv.loadEnvConfig(root, false, { info() {}, error: console.error });
const { absoluteUrl, isIndexable, SITE_URL } = await import('../src/lib/seo.mjs');

const pagesDir = join(root, 'src', 'pages');

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    let path = join(dir, entry.name);
    if (entry.isDirectory()) return walk(path);
    return entry.name.endsWith('.md') ? [path] : [];
  });
}

// Only top-level `key: value` pairs are needed here (noindex, priority).
function readFrontmatter(file) {
  let match = readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  let data = {};
  for (let line of match[1].split(/\r?\n/)) {
    let pair = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (!pair) continue;
    let value = pair[2].trim().replace(/^(['"])(.*)\1$/, '$2');
    data[pair[1]] = value === 'true' ? true : value === 'false' ? false : value;
  }
  return data;
}

function routeFor(file) {
  let route = '/' + relative(pagesDir, file).split(sep).join('/').replace(/\.md$/, '');
  return route.replace(/\/index$/, '') || '/';
}

// Last commit date of every file under src/pages, from one `git log` pass (newest first, so the
// first date seen for a file is its latest).
function gitDates() {
  let dates = new Map();
  try {
    let log = execFileSync('git', ['log', '--format=%x00%cI', '--name-only', '--', 'src/pages'], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    for (let entry of log.split('\0').slice(1)) {
      let [date, ...files] = entry.trim().split('\n');
      for (let file of files) if (file && !dates.has(file)) dates.set(file, date.slice(0, 10));
    }
  } catch {
    // Not a git checkout (e.g. a deploy that ships a tarball): every file falls back to its mtime.
  }
  return dates;
}

const commitDates = gitDates();

function lastModified(file) {
  return commitDates.get(relative(root, file).split(sep).join('/')) ?? statSync(file).mtime.toISOString().slice(0, 10);
}

function priorityFor(route) {
  if (route === '/') return '1.0';
  if (route.startsWith('/guide/')) return '0.8';
  return '0.5';
}

const escapeXml = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

let pages = walk(pagesDir)
  .map((file) => ({ file, route: routeFor(file), frontmatter: readFrontmatter(file) }))
  .filter(({ route, frontmatter }) => isIndexable(route, frontmatter))
  .sort((a, b) => (a.route === '/' ? -1 : b.route === '/' ? 1 : a.route.localeCompare(b.route)));

let urls = pages.map(({ file, route, frontmatter }) =>
  [
    '  <url>',
    `    <loc>${escapeXml(absoluteUrl(route))}</loc>`,
    `    <lastmod>${lastModified(file)}</lastmod>`,
    `    <priority>${frontmatter.priority ?? priorityFor(route)}</priority>`,
    '  </url>',
  ].join('\n'),
);

writeFileSync(
  join(root, 'public', 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
);

writeFileSync(join(root, 'public', 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);

console.log(`Wrote sitemap.xml (${pages.length} URLs) and robots.txt for ${SITE_URL}`);

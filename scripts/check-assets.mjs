// Fails if a page or component references an image under /images that isn't in public/,
// a weapon's title shield that doesn't exist, or an internal link to a page that doesn't exist.
// Runs as part of `npm run lint`.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const publicDir = join(root, 'public');
const pagesDir = join(root, 'src', 'pages');

function walk(dir, extensions) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    let path = join(dir, entry.name);
    if (entry.isDirectory()) return walk(path, extensions);
    return extensions.some((ext) => entry.name.endsWith(ext)) ? [path] : [];
  });
}

// Matches WeaponStats' normalizeIcon().
const normalizeIcon = (value) => value.replace(/ /g, '').replace(/\//g, '-').toLowerCase();

let problems = [];
let files = [...walk(join(root, 'src'), ['.md', '.js', '.jsx', '.mjs']), ...walk(join(root, 'markdoc'), ['.js'])];

for (let file of files) {
  let source = readFileSync(file, 'utf8');
  let where = file.slice(root.length);

  for (let [path] of source.matchAll(/\/(?:assets\/)?images\/[\w.'()!/-]+\.(?:png|jpe?g|gif|webp|svg)/g)) {
    if (!existsSync(join(publicDir, path))) problems.push(`${where}: missing image ${path}`);
  }

  if (!file.endsWith('.md')) continue;

  let weaponStats = [...source.matchAll(/\{%\s*weapon-stats[\s\S]*?%\}/g)].map(([block]) => block).join('\n');
  for (let [, title] of weaponStats.matchAll(/\btitle="([^"]+)"/g)) {
    let shield = `/images/shields/${normalizeIcon(title)}.png`;
    if (!existsSync(join(publicDir, shield))) problems.push(`${where}: missing title shield ${shield} for "${title}"`);
  }

  for (let [, markdownLink, hrefLink] of source.matchAll(/\]\((\/[^)#\s]*)\)|href="(\/[^"#]*)"/g)) {
    let link = markdownLink || hrefLink;
    if (!link || link === '/' || existsSync(join(publicDir, link))) continue;
    let page = join(pagesDir, link);
    if (!existsSync(`${page}.md`) && !existsSync(join(page, 'index.md')))
      problems.push(`${where}: broken link ${link}`);
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problem(s) found.`);
  process.exit(1);
}

console.log(`Checked ${files.length} files: all images and internal links resolve.`);

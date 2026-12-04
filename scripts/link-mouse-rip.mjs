// Links mice, items and locations in the guide pages to their pages on mouse.rip.
//
//   npm run links              rewrite src/pages/guide/*.md in place
//   npm run links -- --dry-run list what would be linked, change nothing
//
// Names come from api.mouse.rip. The first mention of each thing on a page is linked; text
// that is already a link, headings, frontmatter and Markdoc tag attributes are left alone.
// A location that has a {% location %} card on the page isn't linked inline (the card links it).
// Safe to re-run after editing a page: existing links are skipped, so only new mentions change.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MOUSE_RIP_URL as SITE, slugifyName } from '../src/lib/mouse-rip.mjs';

const API = 'https://api.mouse.rip';
const root = fileURLToPath(new URL('..', import.meta.url));
const guideDir = join(root, 'src', 'pages', 'guide');
const dryRun = process.argv.includes('--dry-run');

// Spellings the guide uses that don't match the game's names. Value is [kind, slug].
const ALIASES = {
  'SUPERbrie+': ['items', 'super_brie_cheese'],
  'SuperBrie+': ['items', 'super_brie_cheese'],
  'SUPERBrie+': ['items', 'super_brie_cheese'],
  'Empowered SuperBrie+': ['items', 'toxic_super_brie_cheese'],
  ACRONYM: ['items', 'acronym_weapon'],
  HVMT: ['items', 'horrific_venus_mouse_trap_weapon'],
  ICT: ['items', 'wolfsbane_weapon'],
  MPCT: ['items', 'meteor_prison_core_weapon'],
  ZFM: ['items', 'zugzwangs_first_move_weapon'],
  'Interdimensional Crossbow Trap': ['items', 'wolfsbane_weapon'],
  'S.L.A.C II': ['items', 'slac_ii_sling_weapon'],
  'S.L.A.C': ['items', 'slac_spring_weapon'],
  'Steam Laser Mk.I': ['items', 'steam_laser_mk_i_weapon'],
  'Steam Laser MK. I': ['items', 'steam_laser_mk_i_weapon'],
  'RhinoBot Trap': ['items', 'rhinobot_weapon'],
  Brie: ['items', 'brie_cheese'],
  Gouda: ['items', 'gouda_cheese'],
  Cheddar: ['items', 'cheddar_cheese'],
  // Longer names the guide uses whose shorter part is also an item. Without these, only the
  // shorter part gets linked (e.g. "Raw [Rift Crystal]" pointing at the wrong crystal).
  'Ionised Salt': ['items', 'ionized_salt_craft_item'],
  'Ionized Salt': ['items', 'ionized_salt_craft_item'],
  'Raw Rift Crystal': ['items', 'raw_rift_crystal_stat_item'],
  'Rune Shark': ['items', 'rune_shark_weapon'],
  'Inert Queso Dowsing Rod': ['items', 'inert_dowsing_rod_stat_item'],
  'Stale SUPERBrie+': ['items', 'stale_super_brie_craft_item'],
  'Stale SUPERbrie+': ['items', 'stale_super_brie_craft_item'],
  'Stale SuperBrie+': ['items', 'stale_super_brie_craft_item'],
  'Fort Rox Battle Summon': ['items', 'fort_rox_map_piece'],
  'Fort Rox Battle Summons': ['items', 'fort_rox_map_piece'],
};

// Names that are real items but read as ordinary words in the guide.
const SKIP = new Set([
  'Gold',
  'Points',
  'Charm',
  'Base',
  'Trap',
  'Cheese',
  'Map',
  'Key',
  'Ticket',
  'Potion',
  'Gift',
  'Larry',
  'King',
  'Queen',
  'Pawn',
  'Rook',
  'Bishop',
  'Knight',
  'Dragon',
  'Fall',
  'Spring',
  'Summer',
  'Winter',
  'Marketplace',
  'Treasure Map',
]);

// Item classifications that are never worth linking: skins, achievements, stat placeholders,
// and adventure-book entries (the guide names adventures as goals, not items).
const SKIP_CLASSIFICATIONS = new Set(['skin', 'achievement', 'stat', 'quest', 'adventure', 'message_item']);

const toSlug = (type) => type.replace(/_/g, '-');

async function getJson(path) {
  let response = await fetch(`${API}${path}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

async function loadTargets() {
  let [mice, items, environments] = await Promise.all([getJson('/mice'), getJson('/items'), getJson('/environments')]);
  let targets = new Map();
  let add = (name, kind, slug) => {
    if (!name || SKIP.has(name) || targets.has(name.toLowerCase())) return;
    targets.set(name.toLowerCase(), { name, url: `${SITE}/${kind}/${slug}` });
  };

  // Order sets precedence when a name is shared: locations, then mice, then items.
  for (let env of environments) add(env.name, 'locations', slugifyName(env.name));
  for (let mouse of mice) add(mouse.name, 'mice', toSlug(mouse.type));
  for (let item of items) {
    if (item.is_skin || SKIP_CLASSIFICATIONS.has(item.classification)) continue;
    add(item.name, 'items', toSlug(item.type));
  }
  for (let [alias, [kind, slug]] of Object.entries(ALIASES)) {
    targets.set(alias.toLowerCase(), { name: alias, url: `${SITE}/${kind}/${toSlug(slug)}` });
  }
  return targets;
}

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function buildMatcher(targets) {
  // Longest names first so "Swiss Army Mouse Trap" wins over "Swiss".
  let names = [...targets.values()].map((t) => t.name).sort((a, b) => b.length - a.length);
  let alternation = names.map(escapeRegExp).join('|');
  return new RegExp(`(?<![\\w|'’])(?:${alternation})(?![\\w+])`, 'gi');
}

// Spans of a line that must not be touched: inline and reference-style links, inline code,
// bare URLs, Markdoc tags, and HTML tags (so attributes like alt="..." stay as written).
function protectedRanges(line) {
  let ranges = [];
  let patterns = [
    /\[[^\]]*\]\([^)]*\)/g,
    /\[[^\]]*\]\[[^\]]*\]/g,
    /`[^`]*`/g,
    /https?:\/\/\S+/g,
    /\{%.*?%\}/g,
    /<[^>]+>/g,
  ];
  for (let pattern of patterns) {
    for (let match of line.matchAll(pattern)) ranges.push([match.index, match.index + match[0].length]);
  }
  return ranges;
}

function linkPage(source, targets, matcher) {
  let newline = source.includes('\r\n') ? '\r\n' : '\n';
  let lines = source.split(/\r?\n/);
  let seen = new Set();
  let linked = [];

  // Locations with a card on this page, and anything already linked, count as seen.
  for (let match of source.matchAll(/\{%\s*location[\s\S]*?name="([^"]+)"/g)) seen.add(match[1].toLowerCase());
  for (let match of source.matchAll(/\]\((https:\/\/mouse\.rip\/[^)]+)\)/g)) seen.add(match[1]);

  let inFrontmatter = false;
  let inTag = false;
  let fence = null;

  for (let index = 0; index < lines.length; index++) {
    let line = lines[index];

    if (index === 0 && line === '---') {
      inFrontmatter = true;
      continue;
    }
    if (inFrontmatter) {
      if (line === '---') inFrontmatter = false;
      continue;
    }
    let fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fence) {
      if (fenceMatch && fenceMatch[1][0] === fence[0] && fenceMatch[1].length >= fence.length) fence = null;
      continue;
    }
    if (fenceMatch) {
      fence = fenceMatch[1];
      continue;
    }
    if (inTag) {
      if (line.includes('%}')) inTag = false;
      continue;
    }
    if (/^\s*\{%/.test(line) && !line.includes('%}')) {
      inTag = true;
      continue;
    }
    // Headings, table separators and reference-link definitions.
    if (/^\s*#/.test(line) || /^\s*\|\s*-/.test(line) || /^\s*\[[^\]]+\]:/.test(line)) continue;

    let ranges = protectedRanges(line);
    let output = '';
    let cursor = 0;

    for (let match of line.matchAll(matcher)) {
      let start = match.index;
      let end = start + match[0].length;
      if (ranges.some(([from, to]) => start < to && end > from)) continue;
      // Proper nouns only: "the windmill" or "a rope" are not references.
      if (!/[A-Z0-9]/.test(match[0][0])) continue;

      let target = targets.get(match[0].toLowerCase());
      if (!target || seen.has(target.name.toLowerCase()) || seen.has(target.url)) continue;
      seen.add(target.name.toLowerCase());
      seen.add(target.url);

      output += line.slice(cursor, start) + `[${match[0]}](${target.url})`;
      cursor = end;
      linked.push(`${match[0]} -> ${target.url}`);
    }

    lines[index] = output + line.slice(cursor);
  }

  return { text: lines.join(newline), linked };
}

let targets = await loadTargets();
let matcher = buildMatcher(targets);
let total = 0;

for (let file of readdirSync(guideDir)
  .filter((name) => name.endsWith('.md'))
  .sort()) {
  let path = join(guideDir, file);
  let source = readFileSync(path, 'utf8');
  let { text, linked } = linkPage(source, targets, matcher);
  total += linked.length;
  if (dryRun) {
    console.log(`\n${file} (${linked.length})`);
    for (let entry of linked) console.log(`  ${entry}`);
  } else if (text !== source) {
    writeFileSync(path, text);
    console.log(`${file}: ${linked.length} links added`);
  }
}

console.log(`\n${dryRun ? 'Would add' : 'Added'} ${total} links.`);

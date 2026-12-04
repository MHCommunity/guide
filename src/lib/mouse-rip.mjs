// Shared by markdoc/tags.js and scripts/link-mouse-rip.mjs.

export const MOUSE_RIP_URL = 'https://mouse.rip';

// mouse.rip location slugs are the location's name, lowercased and hyphenated.
export function slugifyName(name) {
  return name
    .toLowerCase()
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function mouseRipLocationUrl(name, slug) {
  return `${MOUSE_RIP_URL}/locations/${slug || slugifyName(name)}`;
}

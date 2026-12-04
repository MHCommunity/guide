// Shared by the Next app (src/pages/_app.jsx) and scripts/generate-seo-files.mjs.

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://guide.mouse.rip').replace(/\/$/, '');
export const SITE_NAME = 'MouseHunt Essentials Guide';
export const DEFAULT_DESCRIPTION =
  'A community-written MouseHunt guide that walks you rank by rank from Novice to Count/Countess: where to hunt, which traps and cheese to use, and how to progress.';
export const DEFAULT_IMAGE = '/social.png';

// Sections that are still placeholders. They build and can be visited, but stay out of
// search results and the sitemap until they're written. Remove a prefix here (or set
// `noindex: false` in a page's frontmatter) once its pages are ready.
const NOINDEX_PREFIXES = ['/weapons', '/template'];

// Next's built-in error routes. They have no content worth indexing or a canonical URL.
const ERROR_ROUTES = new Set(['/404', '/500', '/_error']);

export function absoluteUrl(path = '/') {
  if (/^https?:\/\//.test(path)) return path;
  return `${SITE_URL}${path === '/' ? '' : path.startsWith('/') ? path : `/${path}`}`;
}

export function isErrorRoute(path) {
  return ERROR_ROUTES.has(path);
}

export function isIndexable(path, frontmatter = {}) {
  if (isErrorRoute(path)) return false;
  if (typeof frontmatter.noindex === 'boolean') return !frontmatter.noindex;
  return !NOINDEX_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

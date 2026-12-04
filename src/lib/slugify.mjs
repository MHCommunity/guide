// Heading ids for the table of contents. Replaces @sindresorhus/slugify, whose v4 builds
// regexes with the `v` flag and so breaks page scripts on Safari before 17.
// Produces the same ids as that package did for this site's headings.

export function slugify(text) {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/(\w)['’](\w)/g, '$1$2')
    .replace(/([A-Z]{2})(\d+)/g, '$1 $2')
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z\d]+)/g, '$1 $2')
    .toLowerCase()
    .replace(/[^a-z\d]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Adds -2, -3, ... to repeats, so two headings with the same text get different ids.
export function slugifyWithCounter() {
  let seen = new Map();
  return (text) => {
    let id = slugify(text);
    if (!id) return id;
    let count = (seen.get(id) ?? 0) + 1;
    seen.set(id, count);
    return count === 1 ? id : `${id}-${count}`;
  };
}

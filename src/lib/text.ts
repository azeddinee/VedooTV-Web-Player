/** Remove provider quality tags from display titles without changing stored stream IDs. */
export function cleanCatalogTitle(value: string): string {
  return value
    // Remove provider quality markers such as [4K], [FHD], UHD and 1080P.
    .replace(/\s*(?:\[|\()\s*(?:FHD|UHD|HD|4K|8K|2160P|1080P|720P)\s*(?:\]|\))/gi, '')
    .replace(/\b(?:FHD|UHD|4K|8K|2160P|1080P|720P)\b/gi, '')
    .replace(/\bHD\b/gi, '')
    // Remove language badges only when they are decorative prefixes (EN ★, FR ✪, etc.).
    .replace(/\b(?:EN|FR|ES|IT|DE|AR|PT|RU|TR|NL|PL|中文|日本語)\s*[★☆✪✦✧✯✰✴✳✱✫✬✭✮✵✶✷✸✹✺✻✼✽✾✿●○◆◇•·|:_-]+\s*/gi, '')
    // Provider often appends the release year as a suffix: "Title - 2026".
    .replace(/\s*(?:[-–—|:·])\s*(?:19|20)\d{2}\s*$/, '')
    .replace(/\s*(?:\(|\[)\s*(?:19|20)\d{2}\s*(?:\)|\])\s*$/, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s\-|:]+|[\s\-|:]+$/g, '')
    .trim();
}

/** Case/diacritic-insensitive matching for the content search. */
export function normalizeForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

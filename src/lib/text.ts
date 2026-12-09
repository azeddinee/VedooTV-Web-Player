/** Remove provider quality tags from display titles without changing stored stream IDs. */
export function cleanCatalogTitle(value: string): string {
  return value
    .replace(/\s*[\[(]\s*(?:FHD|UHD|HD|4K|8K|2160P|1080P|720P)\s*[\])]/gi, '')
    .replace(/\b(?:FHD|UHD|4K|8K|2160P|1080P|720P)\b/gi, '')
    .replace(/\bHD\b/gi, '')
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

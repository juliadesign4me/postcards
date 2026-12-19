export const POSTCARD_STYLES = ['modern', 'retro70', 'vintage'];

/** Christmas edition styles (shown when the edition switch is on "Christmas"). */
export const XMAS_POSTCARD_STYLES = ['xmas-old', 'xmas-modern', 'xmas-gouache'];

export function isXmasStyle(raw){
  return typeof raw === 'string' && XMAS_POSTCARD_STYLES.includes(raw);
}

/** Canonical style id used by PostcardCard (modern | retro70 | vintage). */
export function normalizePostcardStyle(raw){
  if(!raw) return null;
  if(raw === 'modern') return 'modern';
  if(raw === 'retro' || raw === 'retro70') return 'retro70';
  if(raw === 'vintage') return 'vintage';
  if(isXmasStyle(raw)) return raw;
  return null;
}

/** Style from saved content first; ?style= is fallback for older records only. */
export function resolvePostcardStyle(content, url = window.location.href){
  const fromContent = normalizePostcardStyle(content?.style)
    ?? normalizePostcardStyle(content?.data?.style)
    ?? normalizePostcardStyle(content?.theme);
  if(fromContent) return fromContent;

  const fromUrl = new URL(url).searchParams.get('style');
  return normalizePostcardStyle(fromUrl) ?? 'modern';
}

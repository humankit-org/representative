import epIds from "./data/ep-ids.json";

const IDS = epIds as Record<string, string>;

/** Internal votes page for an MEP, when a HowTheyVote id is known. */
export function mepHref(id: string): string | undefined {
  return IDS[id] ? `/official/eu/${encodeURIComponent(id)}` : undefined;
}

/** Official-style portrait served by HowTheyVote for the linked EP id. */
export function mepPhoto(id: string): string | undefined {
  const epId = IDS[id];
  return epId ? `https://howtheyvote.eu/files/members/${epId}.jpg` : undefined;
}

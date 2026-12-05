import type { Category, Official, OfficialGroup } from "./types";

export const CATEGORY_ORDER: Category[] = [
  "local",
  "regional",
  "national",
  "government",
  "supranational",
];

export const CATEGORY_COPY: Record<Category, { title: string; blurb: string }> = {
  local: {
    title: "Your municipality",
    blurb: "Elected for your kommune.",
  },
  regional: {
    title: "Your region",
    blurb: "Leads the regional council.",
  },
  national: {
    title: "The Folketing",
    blurb:
      "Elected in your storkreds. Denmark uses personal votes, so no single MP is yours alone — these are the ones your area can vote for.",
  },
  government: {
    title: "The government",
    blurb: "Ministers appointed from the parties in government.",
  },
  supranational: {
    title: "European Parliament",
    blurb:
      "Denmark elects 15 MEPs nationally. Every one of them represents you, regardless of where you live.",
  },
};

/** How many cards to show before "show all". Presentation only. */
export const VISIBLE_LIMIT = 5;

export interface GroupCopy {
  title?: string;
  blurb?: string;
}

/**
 * Builds a group in canonical position, omitting empty ones. Kept in core so
 * no country module ever formats output for the UI. Countries may override the
 * default copy, which is written for Denmark.
 */
export function buildGroups(
  byCategory: Partial<Record<Category, Official[]>>,
  overrides: Partial<Record<Category, GroupCopy>> = {},
): OfficialGroup[] {
  return CATEGORY_ORDER.filter((category) => (byCategory[category]?.length ?? 0) > 0).map(
    (category) => ({
      category,
      title: overrides[category]?.title ?? CATEGORY_COPY[category].title,
      blurb: overrides[category]?.blurb ?? CATEGORY_COPY[category].blurb,
      officials: byCategory[category] ?? [],
    }),
  );
}

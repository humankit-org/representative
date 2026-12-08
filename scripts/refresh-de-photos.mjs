// Refreshes Bundestag member photos.
//
//   node scripts/refresh-de-photos.mjs
//
// The Bundestag snapshot comes from abgeordnetenwatch, whose API exposes each
// politician's Wikidata QID but no portrait. We read P18 from Wikidata and
// write a checked-in map keyed by the abgeordnetenwatch politician id.

import { readFileSync, writeFileSync } from "node:fs";

const API = "https://www.abgeordnetenwatch.de/api/v2/politicians";
const MEMBERS = JSON.parse(
  readFileSync("src/countries/de/data/bundestag.json", "utf8"),
).members;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function json(url, tries = 4) {
  for (let attempt = 0; attempt < tries; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": "representative/0.1 (Bundestag photo refresh)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(45_000),
      });
      if (response.status === 429 || response.status >= 500) {
        await sleep(5000 * (attempt + 1));
        continue;
      }
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      return response.json();
    } catch (error) {
      if (attempt === tries - 1) throw error;
      await sleep(2000 * (attempt + 1));
    }
  }
  throw new Error(`${url}: retries exhausted`);
}

const linked = [];
let cursor = 0;
async function worker() {
  while (cursor < MEMBERS.length) {
    const member = MEMBERS[cursor++];
    try {
      const payload = await json(`${API}/${member.id}`);
      const qid = payload.data?.qid_wikidata;
      if (qid) linked.push({ id: member.id, qid });
    } catch (error) {
      console.warn("politician failed", member.id, member.name, error.message);
    }
    if (cursor % 50 === 0) console.log("politicians", cursor, "of", MEMBERS.length);
    await sleep(800);
  }
}
await worker();

const byQid = new Map();
for (let index = 0; index < linked.length; index += 50) {
  const chunk = linked.slice(index, index + 50);
  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${chunk
    .map((entry) => entry.qid)
    .join("|")}&props=claims&format=json`;
  const payload = await json(url);
  for (const { qid } of chunk) {
    const filename = payload.entities?.[qid]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
    if (filename) {
      byQid.set(
        qid,
        `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(filename)}`,
      );
    }
  }
  await sleep(200);
}

const photos = {};
for (const { id, qid } of linked) {
  const url = byQid.get(qid);
  if (url) photos[id] = url;
}

writeFileSync(
  "src/countries/de/data/photos.json",
  JSON.stringify(
    {
      generatedAt: new Date().toISOString().slice(0, 10),
      source: "Wikidata P18 via abgeordnetenwatch QIDs (CC BY-SA)",
      note:
        "Bundestag member portraits keyed by abgeordnetenwatch politician id. " +
        "Members without a Wikidata image keep their initials.",
      photos,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

console.log(
  "members",
  MEMBERS.length,
  "qids",
  linked.length,
  "photos",
  Object.keys(photos).length,
  "missing",
  MEMBERS.length - Object.keys(photos).length,
);

// Builds the House of Councillors vote snapshot.
//
//   node scripts/parse-jp-votes.mjs
//
// Source: the official Sangiin roll-call result pages for the current session.
// The House of Representatives mostly votes by standing, so only councillors
// get votes.

import { readFileSync, writeFileSync } from "node:fs";

const SESSION = "222";
const BASE = `https://www.sangiin.go.jp/japanese/touhyoulist/${SESSION}`;
const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36",
  Accept: "text/html",
};

function strip(value) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compact(value) {
  return value.replace(/\s+/g, "");
}

async function fetchHtml(url) {
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return new TextDecoder("utf-8").decode(await response.arrayBuffer());
}

const index = await fetchHtml(`${BASE}/vote_ind.htm`);
const rows = [...index.matchAll(/<TR>([\s\S]*?)<\/TR>/gi)];
const votes = [];
let currentDate = null;
for (const row of rows) {
  const html = row[1];
  const dateMatch = html.match(/class="touhyo_date">([^<]+)</);
  if (dateMatch) currentDate = dateMatch[1].trim();
  for (const link of html.matchAll(/<A HREF="([^"]+\.htm)">([\s\S]*?)<\/A>/gi)) {
    votes.push({ href: link[1], title: strip(link[2]), dateLabel: currentDate });
  }
}
console.log("votes in index", votes.length);

function isoDate(value) {
  const match = value?.match(/(\d{4})年\s*(\d+)月\s*(\d+)日/);
  if (!match) return "";
  return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
}

const members = JSON.parse(readFileSync("src/countries/jp/data/members.json", "utf8")).members;
const councillors = members.filter((member) => member.chamber === "councillors");
const byName = new Map(councillors.map((member) => [compact(member.name), member.id]));
console.log("councillors", councillors.length);

const records = [];
let cursor = 0;
async function worker() {
  while (cursor < votes.length) {
    const vote = votes[cursor++];
    const html = await fetchHtml(`${BASE}/${vote.href}`);
    const date = html.match(/<h2 class="kaiji_nichiji">[\s\S]*?(\d{4}年\s*\d+月\s*\d+日)/)?.[1];
    const title = html.match(/<dl class="ankenmei">[\s\S]*?<dd>([\s\S]*?)<\/dd>/)?.[1];
    const totals = html.match(
      /投票総数\s*(\d+)[\s\S]*?賛成票\s*(\d+)\s*反対票\s*(\d+)/,
    );
    if (!title || !totals) {
      console.warn("skip", vote.href, "title/totals missing");
      continue;
    }
    const ayes = Number(totals[2]);
    const noes = Number(totals[3]);
    const positions = {};
    const unmatched = [];
    for (const row of html.matchAll(/<li class="giin">([\s\S]*?)<\/li>/g)) {
      const name = compact(row[1].match(/<span class="names">([\s\S]*?)<\/span>/)?.[1] ?? "");
      if (!name) continue;
      const id = byName.get(name);
      if (!id) {
        unmatched.push(name);
        continue;
      }
      const pros = row[1].match(/<span class="pros">([^<]*)<\/span>/)?.[1] ?? "";
      const cons = row[1].match(/<span class="cons">([^<]*)<\/span>/)?.[1] ?? "";
      positions[id] = pros.includes("賛成") ? "yes" : cons.includes("反対") ? "no" : "absent";
    }
    records.push({
      id: `jp:sangiin:${vote.href.replace(/\.htm$/, "")}`,
      date: isoDate(date) || isoDate(vote.dateLabel),
      title: strip(title),
      ayes,
      noes,
      result: ayes > noes ? "passed" : ayes < noes ? "failed" : "tied",
      url: `${BASE}/${vote.href}`,
      positions,
      unmatched,
    });
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
records.sort((a, b) => b.date.localeCompare(a.date));

const allUnmatched = new Set(records.flatMap((record) => record.unmatched));
writeFileSync(
  "src/countries/jp/data/votes.json",
  JSON.stringify(
    {
      generatedAt: new Date().toISOString().slice(0, 10),
      source: `House of Councillors (Sangiin) roll-call results, ${SESSION}nd session`,
      session: Number(SESSION),
      note:
        "One entry per recorded division. Positions are 賛成 / 反対 / 投票なし; " +
        "投票なし covers absence, abstention and presiding officers and is shown as Not recorded. " +
        "The House of Representatives mostly votes by standing, so only councillors have votes.",
      votes: records.map(({ unmatched, ...record }) => record),
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

console.log("records", records.length, "unmatched names", allUnmatched.size);
if (allUnmatched.size) console.log([...allUnmatched]);
const sample = records[0];
console.log("sample", sample.date, sample.title, sample.ayes, sample.noes, Object.keys(sample.positions).length);

// Builds the Camera dei Deputati name map used by the votes provider.
//
//   node scripts/refresh-it-vote-names.mjs
//
// The Chamber's electronic-vote search indexes deputies by "SURNAME FIRSTNAME"
// (the value of the Nominativo select), while our data uses "Firstname Surname".
// This fetches the current select options and matches them to deputies.json.

import { readFileSync, writeFileSync } from "node:fs";

function decode(value) {
  return value
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"');
}

function fold(value) {
  return decode(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

// Nicknames or alternate name forms that token matching cannot infer.
const ALIASES = {
  "Elena Ethel Schlein": "SCHLEIN ELLY",
  "Giuseppe Bicchielli": "BICCHIELLI PINO",
  "Giovanni Cuperlo": "CUPERLO GIANNI",
  "Maria Immacolata Vietri": "VIETRI IMMA",
  "Giacomo Diego Gatta": "GATTA GIANDIEGO",
  "Vincenzo Amich": "AMICH ENZO",
};

const FORM =
  "https://documenti.camera.it/apps/votazioni/votazionitutte/FormVotazioni.Asp?Legislatura=XIX";
const response = await fetch(FORM, { headers: { "User-Agent": "Mozilla/5.0" } });
if (!response.ok) throw new Error(`form: ${response.status}`);
const html = new TextDecoder("iso-8859-1").decode(await response.arrayBuffer());

const select = html.match(/<select[^>]*name="Nominativo"[\s\S]*?<\/select>/i)?.[0];
if (!select) throw new Error("Nominativo select not found");
const options = [...select.matchAll(/<option[^>]*value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/gi)]
  .map((match) => ({ value: decode(match[1].trim()), label: decode(match[2].replace(/<[^>]+>/g, "").trim()) }))
  .filter((option) => option.value);

const byExact = new Map();
for (const option of options) {
  const key = fold(option.value).split(" ").sort().join(" ");
  if (!byExact.has(key)) byExact.set(key, []);
  byExact.get(key).push(option);
}

function matchOption(name) {
  const alias = ALIASES[name];
  if (alias) return options.find((option) => option.value === alias) ?? null;

  const tokens = fold(name).split(" ");
  const key = [...tokens].sort().join(" ");
  const exact = byExact.get(key) ?? [];
  if (exact.length === 1) return exact[0];

  const surname = tokens[tokens.length - 1];
  const scored = [];
  for (const option of options) {
    const optionTokens = fold(option.value).split(" ");
    if (!optionTokens.includes(surname)) continue;
    const shared = tokens.filter((token) => optionTokens.includes(token));
    if (shared.length >= 2) scored.push({ option, score: shared.length });
  }
  scored.sort((a, b) => b.score - a.score);
  if (scored.length && (scored.length === 1 || scored[0].score > scored[1].score)) {
    return scored[0].option;
  }
  return null;
}

const data = JSON.parse(readFileSync("src/countries/it/data/deputies.json", "utf8"));
const deputies = Object.values(data.byRegion).flat();
const names = {};
const unmatched = [];
for (const deputy of deputies) {
  const option = matchOption(deputy.name);
  if (option) names[deputy.id] = option.value;
  else unmatched.push(deputy.name);
}

writeFileSync(
  "src/countries/it/data/vote-names.json",
  JSON.stringify(
    {
      generatedAt: new Date().toISOString().slice(0, 10),
      source: "Camera dei Deputati — electronic vote search (XIX legislature)",
      note: "Maps our deputy ids to the Nominativo value used by the Camera's ASP vote search.",
      names,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

console.log("deputies", deputies.length, "options", options.length, "matched", Object.keys(names).length);
if (unmatched.length) console.log("unmatched", unmatched);

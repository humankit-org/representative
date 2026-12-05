// Asserts invariants over the generated snapshots.
//
//   node scripts/verify.mjs
//
// Run after `node scripts/refresh-dk.mjs` and `node scripts/refresh-de.mjs`.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const DK = join(HERE, "..", "src", "countries", "dk", "data");
const DE = join(HERE, "..", "src", "countries", "de", "data");

const read = async (dir, name) => JSON.parse(await readFile(join(dir, name), "utf8"));

const failures = [];
const check = (condition, message) => {
  if (!condition) failures.push(message);
};

// --- Denmark ------------------------------------------------------------------

const postcodes = await read(DK, "postnumre.json");
const kommuner = await read(DK, "kommuner.json");
const folketing = await read(DK, "folketing.json");
const mayors = await read(DK, "mayors.json");

const kommuneNames = new Set(kommuner.kommuner.map((k) => k.name));

check(kommuner.kommuner.length === 98, `DK: expected 98 kommuner, got ${kommuner.kommuner.length}`);
check(kommuner.kommuner.every((k) => k.storkreds), "DK: every kommune must map to a storkreds");
check(Object.keys(mayors.byKommune).length === 98, "DK: expected a mayor for every kommune");

const unknownKommune = Object.entries(postcodes.postcodes).filter(
  ([, entry]) => !kommuneNames.has(entry.kommune),
);
check(unknownKommune.length === 0, `DK: ${unknownKommune.length} postcodes reference unknown kommuner`);

const dkKnown = {
  1050: "København",
  2100: "København",
  3000: "Helsingør",
  3700: "Bornholm",
  4000: "Roskilde",
  5000: "Odense",
  6760: "Esbjerg",
  8000: "Aarhus",
  9000: "Aalborg",
};

for (const [code, kommune] of Object.entries(dkKnown)) {
  check(
    postcodes.postcodes[code]?.kommune === kommune,
    `DK: postcode ${code} should be ${kommune}, got ${postcodes.postcodes[code]?.kommune}`,
  );
}

check(postcodes.postcodes["3900"] === undefined, "DK: Greenland postcodes must not resolve");
check(
  folketing.members.filter((m) => m.storkreds).length > 170,
  "DK: expected most members to have a storkreds",
);

// --- Germany ------------------------------------------------------------------

const geo = await read(DE, "geography.json");
const bundestag = await read(DE, "bundestag.json");
const landtag = await read(DE, "landtag.json");
const meps = await read(join(HERE, "..", "src", "countries", "eu", "data"), "meps-de.json");
const executive = await read(DE, "executive.json");

const deStates = new Set(
  Object.values(geo.postcodes)
    .map((entry) => entry.landtag?.state)
    .filter(Boolean),
);

check(Object.keys(geo.postcodes).length > 8000, "DE: expected >8,000 postcodes");
check(deStates.size === 16, `DE: expected 16 states, got ${deStates.size}`);
check(bundestag.members.length === 630, `DE: expected 630 Bundestag mandates, got ${bundestag.members.length}`);
check(landtag.members.length > 1800, `DE: expected >1,800 Landtag mandates, got ${landtag.members.length}`);
check(meps.meps.length === 96, `DE: expected 96 MEPs, got ${meps.meps.length}`);
check(Object.keys(executive.premiers).length === 16, "DE: expected 16 state premiers");
check(Boolean(executive.chancellor), "DE: expected a Chancellor");
check(Boolean(executive.president), "DE: expected a Federal President");

const deKnown = {
  "10117": "Berlin",
  "20095": "Hamburg",
  "80331": "Bayern",
  "04109": "Sachsen",
  "28203": "Bremen",
};

for (const [code, state] of Object.entries(deKnown)) {
  check(
    geo.postcodes[code]?.landtag?.state === state,
    `DE: postcode ${code} should be ${state}, got ${geo.postcodes[code]?.landtag?.state}`,
  );
}

const direct = bundestag.members.filter((m) => m.won === "constituency");
const distinctDirect = new Set(direct.map((m) => m.constituencyNr));
check(
  direct.length === distinctDirect.size,
  "DE: a constituency must not have two directly elected members",
);
check(direct.length > 250, `DE: expected >250 direct mandates, got ${direct.length}`);

const landtagStates = new Set(landtag.members.map((m) => m.state).filter(Boolean));
check(landtagStates.size === 16, `DE: expected Landtag members in 16 states, got ${landtagStates.size}`);

// --- report -------------------------------------------------------------------

if (failures.length) {
  console.error("FAIL");
  for (const failure of failures) console.error(" -", failure);
  process.exit(1);
}

console.log("ok");
console.log(`  DK: ${Object.keys(postcodes.postcodes).length} postcodes, ${kommuner.kommuner.length} kommuner, ${folketing.members.length} member records`);
console.log(`  DE: ${Object.keys(geo.postcodes).length} postcodes, ${deStates.size} states, ${bundestag.members.length} Bundestag, ${landtag.members.length} Landtag, ${meps.meps.length} MEPs`);

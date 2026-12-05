// Asserts invariants over the generated Denmark snapshots and the resolver.
//
//   node scripts/verify.mjs
//
// Run after `node scripts/refresh-dk.mjs`.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "src", "countries", "dk", "data");

const read = async (name) =>
  JSON.parse(await readFile(join(DATA, name), "utf8"));

const postcodes = await read("postnumre.json");
const kommuner = await read("kommuner.json");
const folketing = await read("folketing.json");
const mayors = await read("mayors.json");

const failures = [];
const check = (condition, message) => {
  if (!condition) failures.push(message);
};

const kommuneNames = new Set(kommuner.kommuner.map((k) => k.name));

check(kommuner.kommuner.length === 98, `expected 98 kommuner, got ${kommuner.kommuner.length}`);
check(
  kommuner.kommuner.every((k) => k.storkreds),
  "every kommune must map to a storkreds",
);
check(
  kommuner.kommuner.every((k) => k.region?.startsWith("Region ")),
  "every kommune must have a region",
);
check(Object.keys(mayors.byKommune).length === 98, "expected a mayor for every kommune");

const unknownKommune = Object.entries(postcodes.postcodes).filter(
  ([, entry]) => !kommuneNames.has(entry.kommune),
);
check(unknownKommune.length === 0, `postcodes reference unknown kommuner: ${unknownKommune.length}`);

const known = {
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

for (const [code, kommune] of Object.entries(known)) {
  const entry = postcodes.postcodes[code];
  check(entry?.kommune === kommune, `postcode ${code} should be ${kommune}, got ${entry?.kommune}`);
}

check(postcodes.postcodes["3900"] === undefined, "Greenland postcodes must not resolve");

const storkredse = new Set(kommuner.kommuner.map((k) => k.storkreds));
const badStorkreds = folketing.members.filter(
  (m) => m.storkreds && !storkredse.has(m.storkreds),
);
check(badStorkreds.length === 0, `members reference unknown storkredse: ${badStorkreds.length}`);
check(
  folketing.members.filter((m) => m.storkreds).length > 170,
  "expected most members to have a storkreds",
);
check(
  folketing.members.some((m) => m.minister),
  "expected at least one current minister",
);

if (failures.length) {
  console.error("FAIL");
  for (const failure of failures) console.error(" -", failure);
  process.exit(1);
}

console.log("ok");
console.log(`  ${Object.keys(postcodes.postcodes).length} postcodes`);
console.log(`  ${kommuner.kommuner.length} kommuner, ${Object.keys(mayors.byKommune).length} mayors`);
console.log(`  ${folketing.members.length} member records`);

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

// --- France -------------------------------------------------------------------

const FR = join(HERE, "..", "src", "countries", "fr", "data");
const frGeo = await read(FR, "geography.json");
const frDeputies = await read(FR, "deputies.json");
const frSenators = await read(FR, "senators.json");
const frMayors = await read(FR, "mayors.json");
const frMeps = await read(join(HERE, "..", "src", "countries", "eu", "data"), "meps-fr.json");

check(Object.keys(frGeo.postcodes).length > 6000, "FR: expected >6,000 postcodes");
check(Object.keys(frDeputies.byCirco).length > 560, "FR: expected >560 deputies");
check(Object.keys(frSenators.byDepartment).flatMap((k) => frSenators.byDepartment[k]).length >= 345, "FR: expected >=345 senators");
check(Object.keys(frMayors.byCommune).length > 34000, "FR: expected >34,000 mayors");
check(frMeps.meps.length === 81, `FR: expected 81 MEPs, got ${frMeps.meps.length}`);

const frKnown = {
  "75001": "75",
  "13001": "13",
  "20000": "2A",
  "35000": "35",
};
for (const [code, dept] of Object.entries(frKnown)) {
  check(
    frGeo.postcodes[code]?.communes?.[0]?.departmentCode === dept,
    `FR: postcode ${code} should be in ${dept}`,
  );
}
check(
  frGeo.postcodes["75001"].communes[0].circonscriptions.length === 18,
  "FR: 75001 should span 18 Paris constituencies",
);

// --- Italy --------------------------------------------------------------------

const IT = join(HERE, "..", "src", "countries", "it", "data");
const itGeo = await read(IT, "geography.json");
const itDeputies = await read(IT, "deputies.json");
const itSenators = await read(IT, "senators.json");
const itMayors = await read(IT, "mayors.json");
const itMeps = await read(join(HERE, "..", "src", "countries", "eu", "data"), "meps-it.json");

check(Object.keys(itGeo.postcodes).length > 4500, "IT: expected >4,500 CAPs");
check(
  Object.values(itDeputies.byRegion).flat().length > 380,
  "IT: expected >380 deputies",
);
check(
  Object.values(itSenators.byRegion).flat().length >= 200,
  "IT: expected >=200 senators",
);
check(itMeps.meps.length === 76, `IT: expected 76 MEPs, got ${itMeps.meps.length}`);
check(Object.keys(itMayors.byCode).length > 70, "IT: expected >70 mayors");

const itKnown = {
  "00184": "Lazio",
  "20121": "Lombardia",
  "80121": "Campania",
  "10121": "Piemonte",
};
for (const [code, region] of Object.entries(itKnown)) {
  check(
    itGeo.postcodes[code]?.comuni?.[0]?.region === region,
    `IT: CAP ${code} should be in ${region}`,
  );
}

// --- Spain --------------------------------------------------------------------

const ES = join(HERE, "..", "src", "countries", "es", "data");
const esGeo = await read(ES, "geography.json");
const esDeputies = await read(ES, "deputies.json");
const esSenators = await read(ES, "senators.json");
const esMayors = await read(ES, "mayors.json");
const esMeps = await read(join(HERE, "..", "src", "countries", "eu", "data"), "meps-es.json");

check(Object.keys(esGeo.postcodes).length > 10000, "ES: expected >10,000 postcodes");
check(
  Object.values(esDeputies.byProvince).flat().length === 350,
  "ES: expected 350 deputies",
);
check(
  Object.values(esSenators.byProvince).flat().length === 208,
  "ES: expected 208 elected senators",
);
check(esMeps.meps.length === 61, `ES: expected 61 MEPs, got ${esMeps.meps.length}`);
check(Object.keys(esMayors.byName).length > 700, "ES: expected >700 mayors");

const esKnown = {
  "28001": "Madrid",
  "08001": "Barcelona",
  "41001": "Sevilla",
  "46001": "Valencia",
};
for (const [code, province] of Object.entries(esKnown)) {
  check(
    esGeo.postcodes[code]?.municipios?.[0]?.province === province,
    `ES: postcode ${code} should be in ${province}, got ${esGeo.postcodes[code]?.municipios?.[0]?.province}`,
  );
}

// --- Poland -------------------------------------------------------------------

const PL = join(HERE, "..", "src", "countries", "pl", "data");
const plGeo = await read(PL, "geography.json");
const plDeputies = await read(PL, "deputies.json");
const plSenators = await read(PL, "senators.json");
const plMeps = await read(join(HERE, "..", "src", "countries", "eu", "data"), "meps-pl.json");

check(Object.keys(plGeo.postcodes).length > 20000, "PL: expected >20,000 postcodes");
check(
  Object.values(plDeputies.byVoivodeship).flat().length === 460,
  "PL: expected 460 deputies",
);
check(
  Object.values(plSenators.byVoivodeship).flat().length >= 95,
  "PL: expected >=95 senators",
);
check(plMeps.meps.length === 53, `PL: expected 53 MEPs, got ${plMeps.meps.length}`);

const plKnown = {
  "00-001": "Mazowieckie",
  "30-001": "Małopolskie",
  "80-001": "Pomorskie",
  "50-001": "Dolnośląskie",
};
for (const [code, voivodeship] of Object.entries(plKnown)) {
  check(
    plGeo.postcodes[code]?.voivodeship === voivodeship,
    `PL: postcode ${code} should be in ${voivodeship}`,
  );
}

// --- Great Britain -----------------------------------------------------------

const GB = join(HERE, "..", "src", "countries", "gb", "data");
const gbGeo = await read(GB, "geography.json");
const gbMembers = await read(GB, "members.json");

check(Object.keys(gbGeo.sectors).length > 10000, "GB: expected >10,000 postcode sectors");
check(
  Object.values(gbMembers.byConstituency).flat().length === 650,
  "GB: expected 650 MPs",
);
check(Object.keys(gbMembers.byConstituency).length === 650, "GB: expected 650 constituencies");

const gbKnown = {
  "SW1A 1": "Cities of London and Westminster",
  "M1 1": "Manchester Central",
  "EH1 1": "Edinburgh East and Musselburgh",
  "CF10 1": "Cardiff South and Penarth",
  "B1 1": "Birmingham Ladywood",
};
for (const [sector, constituency] of Object.entries(gbKnown)) {
  check(
    gbGeo.sectors[sector]?.constituency === constituency,
    `GB: sector ${sector} should be ${constituency}`,
  );
}

// --- Netherlands -------------------------------------------------------------

const NL = join(HERE, "..", "src", "countries", "nl", "data");
const EU = join(HERE, "..", "src", "countries", "eu", "data");
const nlGeo = await read(NL, "geography.json");
const nlMembers = await read(NL, "members.json");
const nlExecutive = await read(NL, "executive.json");
const nlMeps = await read(EU, "meps-nl.json");

check(Object.keys(nlGeo.postcodes).length > 4000, "NL: expected >4,000 PC4 postcodes");
check(nlMembers.members.length === 150, `NL: expected 150 MPs, got ${nlMembers.members.length}`);
check(nlMeps.meps.length === 31, `NL: expected 31 MEPs, got ${nlMeps.meps.length}`);
check(Boolean(nlExecutive.monarch), "NL: expected a monarch");
check(Boolean(nlExecutive.primeMinister), "NL: expected a Prime Minister");

const nlKnown = {
  "1012": ["Amsterdam", "Noord-Holland"],
  "2511": ["'s-Gravenhage", "Zuid-Holland"],
  "9711": ["Groningen", "Groningen"],
  "3512": ["Utrecht", "Utrecht"],
  "5611": ["Eindhoven", "Noord-Brabant"],
};
for (const [pc4, [municipality, province]] of Object.entries(nlKnown)) {
  const entry = nlGeo.postcodes[pc4];
  check(
    entry?.municipality === municipality,
    `NL: postcode ${pc4} should be ${municipality}, got ${entry?.municipality}`,
  );
  check(
    entry?.province === province,
    `NL: postcode ${pc4} should be in ${province}, got ${entry?.province}`,
  );
}

const nlMunicipalities = new Set(
  Object.values(nlGeo.postcodes).map((entry) => entry.municipality),
);
const nlProvinces = new Set(Object.values(nlGeo.postcodes).map((entry) => entry.province));
check(nlMunicipalities.size > 300, `NL: expected >300 municipalities, got ${nlMunicipalities.size}`);
check(nlProvinces.size === 12, `NL: expected 12 provinces, got ${nlProvinces.size}`);

// --- United States -----------------------------------------------------------

const US = join(HERE, "..", "src", "countries", "us", "data");
const usGeo = await read(US, "geography.json");
const usCongress = await read(US, "congress.json");
const usLegislators = await read(US, "legislators.json");
const usGovernors = await read(US, "governors.json");
const usExecutive = await read(US, "executive.json");
const usMayors = await read(US, "local-mayors.json");
const usCentroids = await read(US, "zcta-centroids.json");
const usCountyFips = await read(US, "county-fips.json");

check(Object.keys(usGeo.zctas).length > 33000, "US: expected >33,000 ZCTAs");
check(
  usLegislators.legislators.length >= 7000,
  `US: expected >7,000 state legislators, got ${usLegislators.legislators.length}`,
);
check(
  usCongress.house.length + usCongress.vacancies.length === 436,
  `US: expected 436 House seats for the 50 states + DC, got ${usCongress.house.length} members and ${usCongress.vacancies.length} vacancies`,
);
check(usCongress.senate.length === 100, `US: expected 100 senators, got ${usCongress.senate.length}`);
check(usGovernors.governors.length === 51, `US: expected 51 governors/mayor, got ${usGovernors.governors.length}`);
check(Boolean(usExecutive.president), "US: expected a President");
check(Boolean(usExecutive.vicePresident), "US: expected a Vice President");
check(usMayors.mayors.length >= 200, `US: expected >200 local mayors, got ${usMayors.mayors.length}`);
check(
  Object.keys(usCentroids.centroids).length > 33000,
  `US: expected >33,000 ZCTA centroids, got ${Object.keys(usCentroids.centroids).length}`,
);
check(
  Object.keys(usCountyFips).length > 3000,
  `US: expected >3,000 county FIPS codes, got ${Object.keys(usCountyFips).length}`,
);
check(
  usMayors.mayors.some((mayor) => mayor.state === "CA" && mayor.place === "San Francisco"),
  "US: expected a San Francisco mayor",
);

const usZcta = (zip) => {
  const raw = usGeo.zctas[zip];
  if (!raw) return null;
  return {
    states: raw[0].split(","),
    cd: raw[3].map((index) => usGeo.districts[index][2]),
    sd: raw[4].map((index) => usGeo.districts[index][2]),
    hd: raw[5].map((index) => usGeo.districts[index][2]),
  };
};

const usKnown = {
  "94103": { states: ["CA"], cd: "CA-11", sd: "Senate 11", hd: "Assembly 17" },
  "10001": { states: ["NY"], cd: "NY-12", sd: "Senate 28", hd: "Assembly 75" },
  "20001": { states: ["DC"], cd: "DC-AL", sd: "Ward 1", hd: null },
  "68102": { states: ["NE"], cd: "NE-2", sd: "Legislature 7", hd: null },
  "03301": { states: ["NH"], cd: "NH-2", sd: "Senate 15", hd: "House Merrimack 4" },
};
for (const [zip, expected] of Object.entries(usKnown)) {
  const entry = usZcta(zip);
  check(Boolean(entry), `US: ZIP ${zip} should resolve`);
  if (!entry) continue;
  check(
    entry.states.join(",") === expected.states.join(","),
    `US: ZIP ${zip} should be in ${expected.states.join(",")}, got ${entry.states.join(",")}`,
  );
  check(entry.cd.includes(expected.cd), `US: ZIP ${zip} should include ${expected.cd}`);
  check(entry.sd.includes(expected.sd), `US: ZIP ${zip} should include ${expected.sd}`);
  if (expected.hd) check(entry.hd.includes(expected.hd), `US: ZIP ${zip} should include ${expected.hd}`);
}

// --- Canada ------------------------------------------------------------------

const CA = join(HERE, "..", "src", "countries", "ca", "data");
const caExecutive = await read(CA, "executive.json");
const caMnas = await read(CA, "quebec-mnas.json");
const caMap = await read(CA, "quebec-ridings.json");
const caParties = await read(CA, "parties.json");

check(Boolean(caExecutive.king), "CA: expected a King");
check(Boolean(caExecutive.governorGeneral), "CA: expected a Governor General");
check(Boolean(caExecutive.primeMinister), "CA: expected a Prime Minister");
check(
  caExecutive.primeMinister.party === "Liberal",
  `CA: expected a Liberal Prime Minister, got ${caExecutive.primeMinister.party}`,
);
check(
  caMnas.mnas.length + caMnas.vacancies.length === 127,
  `CA: expected 127 Quebec seats, got ${caMnas.mnas.length} members + ${caMnas.vacancies.length} vacancies`,
);
check(caMap.features.length === 127, `CA: expected 127 Quebec riding polygons, got ${caMap.features.length}`);
check(
  caMnas.mnas.some((mna) => mna.name === "Roxane Milot" && mna.district === "Sainte-Marie-Saint-Jacques"),
  "CA: expected the 2026 Sainte-Marie-Saint-Jacques MNA",
);
const qcCodes = new Set(caMap.features.map((feature) => String(feature.properties.CO_CEP)));
const missingQcCodes = caMnas.mnas.filter((mna) => !qcCodes.has(mna.code));
check(missingQcCodes.length === 0, `CA: ${missingQcCodes.length} Quebec MNAs reference unknown ridings`);
check(Object.keys(caParties.logos).length >= 10, "CA: expected at least 10 party logos");

// --- Norway ------------------------------------------------------------------

const NO = join(HERE, "..", "src", "countries", "no", "data");
const noPostcodes = await read(NO, "postcodes.json");
const noMayors = await read(NO, "mayors.json");
const noStorting = await read(NO, "storting.json");
const noExecutive = await read(NO, "executive.json");
const noParties = await read(NO, "parties.json");

check(
  Object.keys(noPostcodes.postcodes).length === 5112,
  `NO: expected 5,112 postcodes, got ${Object.keys(noPostcodes.postcodes).length}`,
);
check(
  Object.keys(noMayors.mayors).length === 357,
  `NO: expected 357 mayors, got ${Object.keys(noMayors.mayors).length}`,
);
check(
  Object.keys(noMayors.countyMayors).length === 15,
  `NO: expected 15 county mayors, got ${Object.keys(noMayors.countyMayors).length}`,
);
check(
  noStorting.members.length === 169,
  `NO: expected 169 Storting members, got ${noStorting.members.length}`,
);
const noConstituencies = new Set(noStorting.members.map((member) => member.constituency));
check(
  noConstituencies.size === 19,
  `NO: expected 19 Storting constituencies, got ${noConstituencies.size}`,
);
check(
  noExecutive.ministers.length === 20,
  `NO: expected 20 ministers, got ${noExecutive.ministers.length}`,
);
check(noExecutive.king.name === "Haakon VIII", `NO: expected King Haakon VIII, got ${noExecutive.king.name}`);
check(
  noExecutive.ministers.some(
    (minister) => minister.name === "Jonas Gahr Støre" && minister.title === "Statsminister",
  ),
  "NO: expected Jonas Gahr Støre as Statsminister",
);
check(Object.keys(noParties.logos).length === 9, "NO: expected 9 party logos");

const noSpecial = new Set(["2100", "2211"]);
const noMissingMayor = Object.values(noPostcodes.postcodes).filter(
  (entry) => !noSpecial.has(entry.municipalityCode) && !noMayors.mayors[entry.municipalityCode],
);
check(noMissingMayor.length === 0, `NO: ${noMissingMayor.length} postcodes have no mayor`);
const noMissingConstituency = Object.values(noPostcodes.postcodes).filter(
  (entry) => !noSpecial.has(entry.municipalityCode) && !entry.constituency,
);
check(
  noMissingConstituency.length === 0,
  `NO: ${noMissingConstituency.length} postcodes have no Storting constituency`,
);
const noPostcodeMunicipalities = new Set(
  Object.values(noPostcodes.postcodes)
    .map((entry) => entry.municipalityCode)
    .filter((code) => !noSpecial.has(code)),
);
check(
  noPostcodeMunicipalities.size === 357,
  `NO: expected postcodes in 357 municipalities, got ${noPostcodeMunicipalities.size}`,
);

const noKnown = {
  "0150": ["Oslo", "Oslo", "Oslo"],
  "2317": ["Hamar", "Innlandet", "Hedmark"],
  "5003": ["Bergen", "Vestland", "Hordaland"],
  "7010": ["Trondheim", "Trøndelag", "Sør-Trøndelag"],
};
for (const [code, [municipality, county, constituency]] of Object.entries(noKnown)) {
  const entry = noPostcodes.postcodes[code];
  check(Boolean(entry), `NO: postcode ${code} should resolve`);
  if (!entry) continue;
  check(entry.municipality === municipality, `NO: postcode ${code} should be ${municipality}`);
  check(entry.county === county, `NO: postcode ${code} should be in ${county}`);
  check(
    entry.constituency === constituency,
    `NO: postcode ${code} should be in ${constituency}, got ${entry.constituency}`,
  );
}
check(
  noMayors.mayors["0301"]?.name === "Anne Lindboe" && noMayors.mayors["0301"]?.party === "Høyre",
  "NO: expected Oslo mayor Anne Lindboe (Høyre)",
);
check(
  noMayors.countyMayors.Vestland?.name === "Jon Askeland",
  "NO: expected Vestland county mayor Jon Askeland",
);
check(noPostcodes.postcodes["9170"]?.constituency === null, "NO: Svalbard has no fixed constituency");

// --- Sweden ------------------------------------------------------------------

const SE = join(HERE, "..", "src", "countries", "se", "data");
const sePostcodes = await read(SE, "postcodes.json");
const seRiksdag = await read(SE, "riksdag.json");
const seExecutive = await read(SE, "executive.json");
const seMeps = await read(join(HERE, "..", "src", "countries", "eu", "data"), "meps-se.json");
const seParties = await read(SE, "parties.json");

check(
  Object.keys(sePostcodes.postcodes).length === 18_887,
  `SE: expected 18,887 postcodes, got ${Object.keys(sePostcodes.postcodes).length}`,
);
const seMunicipalities = new Set(
  Object.values(sePostcodes.postcodes).map((entry) => entry.municipalityCode),
);
check(
  seMunicipalities.size === 290,
  `SE: expected postcodes in 290 municipalities, got ${seMunicipalities.size}`,
);
const seConstituencies = new Set(
  Object.values(sePostcodes.postcodes).map((entry) => entry.constituency),
);
check(
  seConstituencies.size === 29,
  `SE: expected 29 postcode constituencies, got ${seConstituencies.size}`,
);
check(
  seRiksdag.members.length === 348,
  `SE: expected 348 Riksdag members, got ${seRiksdag.members.length}`,
);
check(
  new Set(seRiksdag.members.map((member) => member.constituency)).size === 29,
  "SE: expected Riksdag members in 29 constituencies",
);
check(
  seExecutive.ministers.length === 25,
  `SE: expected 25 ministers, got ${seExecutive.ministers.length}`,
);
check(
  seExecutive.king.name === "Carl XVI Gustaf",
  `SE: expected King Carl XVI Gustaf, got ${seExecutive.king.name}`,
);
check(
  seExecutive.ministers.some(
    (minister) => minister.name === "Ulf Kristersson" && minister.role === "Prime Minister",
  ),
  "SE: expected Ulf Kristersson as Prime Minister",
);
check(
  seMeps.meps.length === 20,
  `SE: expected 20 sitting MEPs, got ${seMeps.meps.length}`,
);
check(
  seMeps.meps.some((mep) => mep.name === "Tomas Tobé"),
  "SE: expected Tomas Tobé among the MEPs",
);
check(
  !seMeps.meps.some((mep) => mep.name === "Emma Ytterell"),
  "SE: the outgoing MEP should not be listed as sitting",
);
check(Object.keys(seParties.logos).length === 8, "SE: expected 8 party logos");

const seKnown = {
  "11120": ["Stockholm", "Stockholms län", "Stockholms kommun"],
  "41103": ["Göteborg", "Västra Götalands län", "Göteborgs kommun"],
  "21100": ["Malmö", "Skåne län", "Malmö kommun"],
  "59040": ["Kinda", "Östergötlands län", "Östergötlands län"],
  "57060": ["Ydre", "Östergötlands län", "Östergötlands län"],
  "17508": ["Järfälla", "Stockholms län", "Stockholms län"],
  "16970": ["Solna", "Stockholms län", "Stockholms län"],
};
for (const [code, [municipality, county, constituency]] of Object.entries(seKnown)) {
  const entry = sePostcodes.postcodes[code];
  check(Boolean(entry), `SE: postcode ${code} should resolve`);
  if (!entry) continue;
  check(
    entry.municipality === municipality,
    `SE: postcode ${code} should be in ${municipality}, got ${entry.municipality}`,
  );
  check(entry.county === county, `SE: postcode ${code} should be in ${county}`);
  check(
    entry.constituency === constituency,
    `SE: postcode ${code} should be in ${constituency}, got ${entry.constituency}`,
  );
}
check(
  Object.values(sePostcodes.postcodes).every(
    (entry) => entry.municipality && entry.county && entry.constituency,
  ),
  "SE: every postcode must carry a municipality, county and constituency",
);
check(
  seRiksdag.note.includes("Speaker"),
  "SE: the Riksdag snapshot should explain the missing Speaker",
);

// --- Switzerland -------------------------------------------------------------

const CH = join(HERE, "..", "src", "countries", "ch", "data");
const chPostcodes = await read(CH, "postcodes.json");
const chMembers = await read(CH, "members.json");
const chExecutive = await read(CH, "executive.json");
const chParties = await read(CH, "parties.json");

check(
  Object.keys(chPostcodes.postcodes).length > 3300,
  `CH: expected >3,300 postcodes, got ${Object.keys(chPostcodes.postcodes).length}`,
);
const chCantons = new Set(
  Object.values(chPostcodes.postcodes).flatMap((entry) => entry.cantons),
);
check(chCantons.size === 26, `CH: expected 26 cantons, got ${chCantons.size}`);
check(
  chMembers.members.filter((member) => member.council === "national").length === 200,
  "CH: expected 200 National Council members",
);
check(
  chMembers.members.filter((member) => member.council === "states").length === 46,
  "CH: expected 46 Council of States members",
);
check(chExecutive.councillors.length === 7, "CH: expected 7 federal councillors");
check(Boolean(chExecutive.chancellor), "CH: expected a Federal Chancellor");
check(
  chExecutive.councillors.some(
    (member) => member.name === "Guy Parmelin" && member.role.includes("President"),
  ),
  "CH: expected Guy Parmelin as President of the Confederation in 2026",
);
check(Object.keys(chParties.logos).length >= 8, "CH: expected at least 8 party logos");

const chKnown = {
  8001: ["Zürich", ["ZH"]],
  1201: ["Genève", ["GE"]],
  3001: ["Bern", ["BE"]],
  4001: ["Basel", ["BS"]],
  6000: ["Luzern 7", ["LU"]],
  9000: ["St. Gallen", ["SG"]],
  9100: ["Herisau", ["AR", "SG"]],
};
for (const [code, [locality, cantons]] of Object.entries(chKnown)) {
  const entry = chPostcodes.postcodes[code];
  check(Boolean(entry), `CH: postcode ${code} should resolve`);
  if (!entry) continue;
  check(entry.locality === locality, `CH: postcode ${code} should be ${locality}`);
  check(
    entry.cantons.join(",") === cantons.join(","),
    `CH: postcode ${code} should be in ${cantons.join(",")}, got ${entry.cantons.join(",")}`,
  );
}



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

// --- Mexico -----------------------------------------------------------------

const MX = join(HERE, "..", "src", "countries", "mx", "data");
const mxPostcodes = await read(MX, "postcodes.json");
const mxMembers = await read(MX, "members.json");
const mxExecutive = await read(MX, "executive.json");
const mxParties = await read(MX, "parties.json");

check(
  Object.keys(mxPostcodes.postcodes).length > 32_000,
  `MX: expected >32,000 postcodes, got ${Object.keys(mxPostcodes.postcodes).length}`,
);
const mxStates = new Set(
  Object.values(mxPostcodes.postcodes).flatMap((entry) => entry.states),
);
check(mxStates.size === 32, `MX: expected 32 federal entities, got ${mxStates.size}`);
check(
  mxMembers.members.filter((member) => member.chamber === "deputies").length === 500,
  "MX: expected 500 sitting deputies",
);
check(
  mxMembers.members.filter((member) => member.chamber === "senate").length === 128,
  "MX: expected 128 sitting senators",
);
check(
  mxMembers.members.filter((member) => !member.state).length === 48,
  "MX: expected 48 national-list members without a state",
);
check(Boolean(mxExecutive.president), "MX: expected a President");
check(
  mxExecutive.president.name === "Claudia Sheinbaum Pardo",
  `MX: expected Claudia Sheinbaum, got ${mxExecutive.president.name}`,
);
check(Object.keys(mxParties.logos).length === 6, "MX: expected 6 party logos");
check(
  new Set(mxMembers.members.map((member) => member.id)).size === 628,
  "MX: expected 628 unique sitting members",
);
check(
  mxMembers.members.every((member) => member.sourceUrl),
  "MX: every sitting member must carry a source URL",
);
check(
  mxMembers.members.filter((member) => member.photoUrl).length >= 627,
  "MX: expected a photo for all but at most one sitting member",
);

const mxKnown = {
  "06000": ["cdmx", "Cuauhtémoc"],
  "44100": ["jalisco", "Guadalajara"],
  "64000": ["nuevo-leon", "Monterrey"],
  "97000": ["yucatan", "Mérida"],
};
for (const [code, [state, municipality]] of Object.entries(mxKnown)) {
  const entry = mxPostcodes.postcodes[code];
  check(Boolean(entry), `MX: postcode ${code} should resolve`);
  if (!entry) continue;
  check(entry.states.includes(state), `MX: postcode ${code} should be in ${state}`);
  check(
    entry.municipalities.includes(municipality),
    `MX: postcode ${code} should include ${municipality}`,
  );
}

const mxStateDelegations = new Set(mxMembers.members.map((member) => member.state).filter(Boolean));
check(mxStateDelegations.size === 32, "MX: sitting members must cover all 32 states");

// --- Austria -----------------------------------------------------------------

const AT = join(HERE, "..", "src", "countries", "at", "data");
const atPostcodes = await read(AT, "postcodes.json");
const atMembers = await read(AT, "members.json");
const atExecutive = await read(AT, "executive.json");
const atParties = await read(AT, "parties.json");

check(
  Object.keys(atPostcodes.postcodes).length > 2300,
  `AT: expected >2,300 postcodes, got ${Object.keys(atPostcodes.postcodes).length}`,
);
const atStates = new Set(
  Object.values(atPostcodes.postcodes).flatMap((entry) => entry.states),
);
check(atStates.size === 9, `AT: expected 9 states, got ${atStates.size}`);
check(
  atMembers.members.filter((member) => member.chamber === "national").length === 183,
  "AT: expected 183 National Council members",
);
check(
  atMembers.members.filter((member) => member.chamber === "federal").length === 60,
  "AT: expected 60 Federal Council members",
);
check(
  atMembers.members.filter((member) => member.chamber === "national" && !member.state).length ===
    19,
  "AT: expected 19 National Council federal-list members",
);
check(atExecutive.officials.length === 15, "AT: expected 15 government officials");
check(
  atExecutive.officials.some(
    (official) => official.name === "Christian Stocker" && official.role === "Federal Chancellor",
  ),
  "AT: expected Christian Stocker as Federal Chancellor",
);
check(
  atExecutive.officials.some((official) => official.name === "Alexander Van der Bellen"),
  "AT: expected Alexander Van der Bellen as Federal President",
);
check(Object.keys(atParties.logos).length === 5, "AT: expected 5 party logos");

const atKnown = {
  1010: ["Wien", "Wien, Innere Stadt"],
  8010: ["Steiermark", "Graz"],
  4020: ["Oberösterreich", "Linz"],
  6020: ["Tirol", "Pradl"],
};
for (const [code, [state, locality]] of Object.entries(atKnown)) {
  const entry = atPostcodes.postcodes[code];
  check(Boolean(entry), `AT: postcode ${code} should resolve`);
  if (!entry) continue;
  check(entry.states.includes(state), `AT: postcode ${code} should be in ${state}`);
  check(entry.locality === locality, `AT: postcode ${code} should be ${locality}`);
}

// --- India -------------------------------------------------------------------

const IN = join(HERE, "..", "src", "countries", "in", "data");
const inPostcodes = await read(IN, "postcodes.json");
const inMembers = await read(IN, "members.json");
const inExecutive = await read(IN, "executive.json");
const inParties = await read(IN, "parties.json");

check(
  Object.keys(inPostcodes.postcodes).length > 19_000,
  `IN: expected >19,000 PIN codes, got ${Object.keys(inPostcodes.postcodes).length}`,
);
const inStates = new Set(
  Object.values(inPostcodes.postcodes).flatMap((entry) => entry.states),
);
check(inStates.size === 36, `IN: expected 36 states/UTs, got ${inStates.size}`);
check(
  inMembers.members.filter((member) => member.chamber === "lok-sabha").length === 539,
  "IN: expected 539 sitting Lok Sabha members",
);
check(
  inMembers.members.filter((member) => member.chamber === "rajya-sabha" && member.state).length ===
    232,
  "IN: expected 232 elected Rajya Sabha members",
);
check(
  inMembers.members.filter((member) => member.chamber === "rajya-sabha" && !member.state).length ===
    12,
  "IN: expected 12 nominated Rajya Sabha members",
);
check(inExecutive.officials.length === 3, "IN: expected 3 Union government officials");
check(
  inExecutive.officials.some(
    (official) => official.name === "Narendra Modi" && official.role === "Prime Minister of India",
  ),
  "IN: expected Narendra Modi as Prime Minister",
);
check(Object.keys(inParties.logos).length === 6, "IN: expected 6 party logos");

const inKnown = {
  110001: ["Delhi", "New Delhi"],
  400001: ["Maharashtra", "Mumbai"],
  600001: ["Tamil Nadu", "Chennai"],
  194101: ["Ladakh", "Leh"],
  682001: ["Kerala", "Ernakulam"],
};
for (const [code, [state, district]] of Object.entries(inKnown)) {
  const entry = inPostcodes.postcodes[code];
  check(Boolean(entry), `IN: PIN ${code} should resolve`);
  if (!entry) continue;
  check(entry.states.includes(state), `IN: PIN ${code} should be in ${state}`);
  check(entry.districts.includes(district), `IN: PIN ${code} should include ${district}`);
}

// --- China -------------------------------------------------------------------

const CN = join(HERE, "..", "src", "countries", "cn", "data");
const cnPostcodes = await read(CN, "postcodes.json");
const cnMembers = await read(CN, "members.json");
const cnExecutive = await read(CN, "executive.json");

check(
  Object.keys(cnPostcodes.postcodes).length > 2300,
  `CN: expected >2,300 postcodes, got ${Object.keys(cnPostcodes.postcodes).length}`,
);
check(Object.keys(cnPostcodes.prefixes).length === 31, "CN: expected 31 province prefixes");
const cnProvinces = new Set(
  Object.values(cnPostcodes.postcodes).flatMap((entry) => entry.states),
);
check(cnProvinces.size === 31, `CN: expected 31 mainland provinces, got ${cnProvinces.size}`);
check(cnMembers.members.length === 2548, "CN: expected 2,548 mainland NPC deputies");
check(
  new Set(cnMembers.members.map((member) => member.delegation)).size === 31,
  "CN: expected 31 mainland delegations",
);
check(cnExecutive.officials.length === 4, "CN: expected 4 government officials");
check(
  cnExecutive.officials.some(
    (official) => official.name === "Xi Jinping" && official.role.includes("President"),
  ),
  "CN: expected Xi Jinping as President",
);
check(
  cnExecutive.officials.some(
    (official) => official.name === "Li Qiang" && official.role === "Premier of the State Council",
  ),
  "CN: expected Li Qiang as Premier",
);

const cnKnown = {
  100000: ["Beijing", "Beijing"],
  200000: ["Shanghai", "Shanghai"],
  510000: ["Guangdong", "Guangzhou"],
  850000: ["Tibet", "Lhasa"],
};
for (const [code, [province, locality]] of Object.entries(cnKnown)) {
  const entry = cnPostcodes.postcodes[code];
  check(Boolean(entry), `CN: postcode ${code} should resolve`);
  if (!entry) continue;
  check(entry.states.includes(province), `CN: postcode ${code} should be in ${province}`);
  check(entry.locality === locality, `CN: postcode ${code} should be ${locality}`);
}

// --- South Africa -------------------------------------------------------------

const ZA = join(HERE, "..", "src", "countries", "za", "data");
const zaPostcodes = await read(ZA, "postcodes.json");
const zaMembers = await read(ZA, "members.json");
const zaExecutive = await read(ZA, "executive.json");
const zaParties = await read(ZA, "parties.json");

check(
  Object.keys(zaPostcodes.postcodes).length > 3200,
  `ZA: expected >3,200 postcodes, got ${Object.keys(zaPostcodes.postcodes).length}`,
);
const zaProvinces = new Set(
  Object.values(zaPostcodes.postcodes).map((entry) => entry.province),
);
check(zaProvinces.size === 9, `ZA: expected 9 provinces, got ${zaProvinces.size}`);
check(
  zaMembers.members.filter((member) => member.chamber === "national-assembly").length === 395,
  "ZA: expected 395 National Assembly members",
);
check(
  zaMembers.members.filter((member) => member.chamber === "ncop").length === 54,
  "ZA: expected 54 NCOP permanent delegates",
);
check(
  zaMembers.members.filter(
    (member) => member.chamber === "national-assembly" && !member.province,
  ).length === 198,
  "ZA: expected 198 national-list members",
);
check(zaExecutive.officials.length === 36, "ZA: expected 36 government officials");
check(
  zaExecutive.officials.some(
    (official) => official.name.includes("Ramaphosa") && official.role.includes("President"),
  ),
  "ZA: expected Cyril Ramaphosa as President",
);
check(Object.keys(zaParties.logos).length === 2, "ZA: expected 2 party logos");

const zaKnown = {
  2001: ["gp", "Johannesburg"],
  8001: ["wc", "Cape Town"],
  4001: ["kzn", "Durban"],
  9301: ["fs", "Bloemfontein"],
  6001: ["ec", "Port Elizabeth"],
};
for (const [code, [province, locality]] of Object.entries(zaKnown)) {
  const entry = zaPostcodes.postcodes[code];
  check(Boolean(entry), `ZA: postcode ${code} should resolve`);
  if (!entry) continue;
  check(entry.province === province, `ZA: postcode ${code} should be in ${province}`);
  check(entry.locality === locality, `ZA: postcode ${code} should be ${locality}`);
}

// --- Brazil -------------------------------------------------------------------

const BR = join(HERE, "..", "src", "countries", "br", "data");
const brPostcodes = await read(BR, "postcodes.json");
const brMembers = await read(BR, "members.json");
const brExecutive = await read(BR, "executive.json");

check(
  Object.keys(brPostcodes.postcodes).length > 5500,
  `BR: expected >5,500 CEPs, got ${Object.keys(brPostcodes.postcodes).length}`,
);
const brStates = new Set(
  Object.values(brPostcodes.postcodes).flatMap((entry) => entry.states),
);
check(brStates.size === 27, `BR: expected 27 states/DF, got ${brStates.size}`);
check(
  brMembers.members.filter((member) => member.chamber === "deputies").length === 513,
  "BR: expected 513 sitting deputies",
);
check(
  brMembers.members.filter((member) => member.chamber === "senate").length === 81,
  "BR: expected 81 sitting senators",
);
check(brExecutive.officials.length === 2, "BR: expected 2 government officials");
check(
  brExecutive.officials.some(
    (official) => official.name === "Luiz Inácio Lula da Silva" && official.role.includes("President"),
  ),
  "BR: expected Lula as President",
);
const brKnown = {
  "01310-100": "SP",
  "20040-020": "RJ",
  "70040-010": "DF",
  "40010-000": "BA",
  "90010-000": "RS",
};
for (const [code, state] of Object.entries(brKnown)) {
  const digits = code.replace("-", "");
  const entry = brPostcodes.postcodes[digits];
  const actual = entry ? entry.states : [brPostcodes.prefixes[digits.slice(0, 2)]];
  check(actual.includes(state), `BR: CEP ${code} should be in ${state}, got ${actual.join(",")}`);
}

// --- Thailand -----------------------------------------------------------------

const TH = join(HERE, "..", "src", "countries", "th", "data");
const thPostcodes = await read(TH, "postcodes.json");
const thMembers = await read(TH, "members.json");
const thExecutive = await read(TH, "executive.json");

check(
  Object.keys(thPostcodes.postcodes).length > 700,
  `TH: expected >700 postcodes, got ${Object.keys(thPostcodes.postcodes).length}`,
);
check(Object.keys(thPostcodes.provinces).length === 77, "TH: expected 77 provinces");
check(
  thMembers.members.filter((member) => member.chamber === "house").length === 499,
  "TH: expected 499 sitting House members",
);
check(
  thMembers.members.filter((member) => member.chamber === "house" && !member.province).length ===
    100,
  "TH: expected 100 party-list members",
);
check(
  thMembers.members.filter((member) => member.chamber === "senate").length === 200,
  "TH: expected 200 senators",
);
check(thExecutive.officials.length === 2, "TH: expected 2 government officials");
check(
  thExecutive.officials.some(
    (official) => official.name === "Anutin Charnvirakul" && official.role.includes("Prime Minister"),
  ),
  "TH: expected Anutin Charnvirakul as Prime Minister",
);
const thKnown = {
  10100: "10",
  40000: "40",
  50000: "50",
  83000: "83",
};
for (const [code, province] of Object.entries(thKnown)) {
  const entry = thPostcodes.postcodes[code];
  check(Boolean(entry), `TH: postcode ${code} should resolve`);
  if (entry) check(entry.province === province, `TH: postcode ${code} should be province ${province}`);
}

// --- Singapore ----------------------------------------------------------------

const SG = join(HERE, "..", "src", "countries", "sg", "data");
const sgPostcodes = await read(SG, "postcodes.json");
const sgMembers = await read(SG, "members.json");
const sgExecutive = await read(SG, "executive.json");

check(
  Object.keys(sgPostcodes.postcodes).length > 120_000,
  `SG: expected >120,000 postcodes, got ${Object.keys(sgPostcodes.postcodes).length}`,
);
check(Object.keys(sgPostcodes.constituencies).length === 33, "SG: expected 33 constituencies");
check(
  sgMembers.members.filter((member) => member.kind === "elected").length === 96,
  "SG: expected 96 elected MPs",
);
check(
  sgMembers.members.filter((member) => member.kind === "ncmp").length === 2,
  "SG: expected 2 NCMPs",
);
check(
  sgMembers.members.filter((member) => member.kind === "nmp").length === 9,
  "SG: expected 9 NMPs",
);
check(sgExecutive.officials.length === 4, "SG: expected 4 government officials");
check(
  sgExecutive.officials.some(
    (official) => official.name === "Lawrence Wong" && official.role.includes("Prime Minister"),
  ),
  "SG: expected Lawrence Wong as Prime Minister",
);
const sgKnown = {
  "238823": "tanjong pagar",
  "018956": "jalan besar",
  "310001": "bishan-toa payoh",
};
for (const [code, constituency] of Object.entries(sgKnown)) {
  check(
    sgPostcodes.postcodes[code] === constituency,
    `SG: postcode ${code} should be ${constituency}`,
  );
}

// --- Australia -----------------------------------------------------------------

const AU = join(HERE, "..", "src", "countries", "au", "data");
const auPostcodes = await read(AU, "postcodes.json");
const auMembers = await read(AU, "members.json");
const auExecutive = await read(AU, "executive.json");

check(
  Object.keys(auPostcodes.postcodes).length > 2600,
  `AU: expected >2,600 postcodes, got ${Object.keys(auPostcodes.postcodes).length}`,
);
const auStates = new Set(
  Object.values(auPostcodes.postcodes).flatMap((entry) => entry.states),
);
check(auStates.size === 8, `AU: expected 8 states/territories, got ${auStates.size}`);
check(
  auMembers.members.filter((member) => member.chamber === "house").length === 150,
  "AU: expected 150 House members",
);
check(
  auMembers.members.filter((member) => member.chamber === "senate").length === 76,
  "AU: expected 76 senators",
);
check(auExecutive.officials.length === 25, "AU: expected 25 government officials");
check(
  auExecutive.officials.some(
    (official) => official.name === "Anthony Albanese" && official.role === "Prime Minister",
  ),
  "AU: expected Anthony Albanese as Prime Minister",
);
const auKnown = {
  "2000": ["NSW", "Sydney"],
  "3000": ["VIC", "Melbourne"],
  "4000": ["QLD", "Brisbane"],
  "0800": ["NT", "Solomon"],
};
for (const [code, [state, electorate]] of Object.entries(auKnown)) {
  const entry = auPostcodes.postcodes[code];
  check(Boolean(entry), `AU: postcode ${code} should resolve`);
  if (!entry) continue;
  check(entry.states.includes(state), `AU: postcode ${code} should be in ${state}`);
  check(
    entry.electorates.some((item) => item.name === electorate),
    `AU: postcode ${code} should include ${electorate}`,
  );
}

// --- Malaysia -----------------------------------------------------------------

const MY = join(HERE, "..", "src", "countries", "my", "data");
const myPostcodes = await read(MY, "postcodes.json");
const myMembers = await read(MY, "members.json");
const myExecutive = await read(MY, "executive.json");

check(
  Object.keys(myPostcodes.postcodes).length > 2900,
  `MY: expected >2,900 postcodes, got ${Object.keys(myPostcodes.postcodes).length}`,
);
const myStates = new Set(Object.values(myPostcodes.postcodes).map((entry) => entry.state));
check(myStates.size === 16, `MY: expected 16 states/territories, got ${myStates.size}`);
check(myMembers.members.length === 222, "MY: expected 222 Dewan Rakyat members");
check(
  new Set(myMembers.members.map((member) => member.state)).size === 16,
  "MY: expected MPs from all 16 states/territories",
);
check(myExecutive.officials.length === 4, "MY: expected 4 government officials");
check(
  myExecutive.officials.some(
    (official) => official.name === "Anwar Ibrahim" && official.role === "Prime Minister",
  ),
  "MY: expected Anwar Ibrahim as Prime Minister",
);
const myKnown = {
  "50000": "W.P. Kuala Lumpur",
  "40000": "Selangor",
  "01000": "Perlis",
  "93000": "Sarawak",
};
for (const [code, state] of Object.entries(myKnown)) {
  check(myPostcodes.postcodes[code]?.state === state, `MY: postcode ${code} should be ${state}`);
}

// --- Indonesia -----------------------------------------------------------------

const ID = join(HERE, "..", "src", "countries", "id", "data");
const idPostcodes = await read(ID, "postcodes.json");
const idMembers = await read(ID, "members.json");
const idExecutive = await read(ID, "executive.json");

check(
  Object.keys(idPostcodes.postcodes).length > 8000,
  `ID: expected >8,000 postcodes, got ${Object.keys(idPostcodes.postcodes).length}`,
);
const idProvinces = new Set(idMembers.members.map((member) => member.province));
check(idProvinces.size === 38, `ID: expected 38 provinces, got ${idProvinces.size}`);
check(idMembers.members.length === 573, "ID: expected 573 sitting DPR members");
check(idExecutive.officials.length === 2, "ID: expected 2 government officials");
check(
  idExecutive.officials.some(
    (official) => official.name === "Prabowo Subianto" && official.role.includes("President"),
  ),
  "ID: expected Prabowo Subianto as President",
);
const idKnown = {
  "10110": "DKI JAKARTA",
  "40111": "JAWA BARAT",
  "80361": "BALI",
  "90111": "SULAWESI SELATAN",
};
for (const [code, province] of Object.entries(idKnown)) {
  check(idPostcodes.postcodes[code]?.province === province, `ID: postcode ${code} should be ${province}`);
}

// --- Portugal -----------------------------------------------------------------

const PT = join(HERE, "..", "src", "countries", "pt", "data");
const ptPostcodes = await read(PT, "postcodes.json");
const ptMembers = await read(PT, "members.json");
const ptExecutive = await read(PT, "executive.json");

check(
  Object.keys(ptPostcodes.postcodes).length > 740,
  `PT: expected >740 postcode prefixes, got ${Object.keys(ptPostcodes.postcodes).length}`,
);
check(ptMembers.members.length === 230, "PT: expected 230 Assembly members");
check(ptExecutive.officials.length === 2, "PT: expected 2 government officials");
check(
  ptExecutive.officials.some(
    (official) => official.name === "António José Seguro" && official.role.includes("President"),
  ),
  "PT: expected António José Seguro as President",
);
const ptKnown = {
  1000: "Lisboa",
  4000: "Porto",
  9000: "Madeira",
  8000: "Faro",
};
for (const [prefix, district] of Object.entries(ptKnown)) {
  check(
    ptPostcodes.postcodes[prefix]?.district === district,
    `PT: prefix ${prefix} should be ${district}`,
  );
}

// --- Pakistan -----------------------------------------------------------------

const PK = join(HERE, "..", "src", "countries", "pk", "data");
const pkPostcodes = await read(PK, "postcodes.json");
const pkMembers = await read(PK, "members.json");
const pkExecutive = await read(PK, "executive.json");

check(
  Object.keys(pkPostcodes.postcodes).length > 2500,
  `PK: expected >2,500 postcodes, got ${Object.keys(pkPostcodes.postcodes).length}`,
);
const pkAssembly = pkMembers.members.filter((member) => member.chamber === "national-assembly");
const pkSenate = pkMembers.members.filter((member) => member.chamber === "senate");
check(pkAssembly.length === 333, "PK: expected 333 National Assembly members");
check(pkSenate.length === 95, "PK: expected 95 senators");
check(
  pkAssembly.filter((member) => !member.province).length === 10,
  "PK: expected 10 reserved-seat members",
);
check(pkExecutive.officials.length === 2, "PK: expected 2 government officials");
check(
  pkExecutive.officials.some(
    (official) => official.name === "Asif Ali Zardari" && official.role.includes("President"),
  ),
  "PK: expected Asif Ali Zardari as President",
);
const pkKnown = {
  44000: "Islamabad Capital Territory",
  54000: "Punjab",
  74200: "Sindh",
  25000: "Khyber Pakhtunkhwa",
  87300: "Balochistan",
};
for (const [code, province] of Object.entries(pkKnown)) {
  check(
    pkPostcodes.postcodes[code]?.province === province,
    `PK: postcode ${code} should be ${province}`,
  );
}

// --- Japan --------------------------------------------------------------------

const JP = join(HERE, "..", "src", "countries", "jp", "data");
const jpPostcodes = await read(JP, "postcodes.json");
const jpMembers = await read(JP, "members.json");
const jpExecutive = await read(JP, "executive.json");

check(
  Object.keys(jpPostcodes.prefixes).length === 951,
  `JP: expected 951 postcode prefixes, got ${Object.keys(jpPostcodes.prefixes).length}`,
);
check(
  Object.keys(jpPostcodes.exceptions).length === 8311,
  `JP: expected 8,311 cross-prefecture exceptions, got ${Object.keys(jpPostcodes.exceptions).length}`,
);
check(Object.keys(jpMembers.blocs).length === 47, "JP: expected 47 prefectures in the bloc map");
const jpRepresentatives = jpMembers.members.filter((member) => member.chamber === "representatives");
const jpCouncillors = jpMembers.members.filter((member) => member.chamber === "councillors");
check(jpRepresentatives.length === 464, "JP: expected 464 sitting Representatives");
check(
  jpRepresentatives.filter((member) => member.kind === "district").length === 289,
  "JP: expected 289 district Representatives",
);
check(
  jpRepresentatives.filter((member) => member.kind === "proportional").length === 175,
  "JP: expected 175 proportional Representatives",
);
check(jpCouncillors.length === 246, "JP: expected 246 sitting Councillors");
check(
  jpCouncillors.filter((member) => member.kind === "district").length === 146,
  "JP: expected 146 district Councillors",
);
check(
  jpCouncillors.filter((member) => member.kind === "proportional").length === 100,
  "JP: expected 100 proportional Councillors",
);
check(jpExecutive.officials.length === 19, "JP: expected 19 government officials");
check(
  jpExecutive.officials.some(
    (official) => official.name === "TAKAICHI Sanae" && official.role === "Prime Minister",
  ),
  "JP: expected TAKAICHI Sanae as Prime Minister",
);
check(
  jpMembers.members.every((member) => !member.name.includes("\uFFFD")),
  "JP: expected no corrupted names",
);
const jpKnown = {
  "100-0001": "Tokyo",
  "530-0001": "Osaka",
  "060-0001": "Hokkaido",
  "900-0015": "Okinawa",
  "680-0001": "Tottori",
  "690-0001": "Shimane",
};
for (const [code, prefecture] of Object.entries(jpKnown)) {
  const digits = code.replace(/\D/g, "");
  const entry =
    jpPostcodes.exceptions[code] ?? jpPostcodes.prefixes[digits.slice(0, 3)];
  check(
    entry?.prefecture === prefecture,
    `JP: postcode ${code} should be ${prefecture}`,
  );
}

// --- South Korea --------------------------------------------------------------

const KR = join(HERE, "..", "src", "countries", "kr", "data");
const krPostcodes = await read(KR, "postcodes.json");
const krMembers = await read(KR, "members.json");
const krExecutive = await read(KR, "executive.json");

check(
  Object.keys(krPostcodes.prefixes).length === 452,
  `KR: expected 452 postcode prefixes, got ${Object.keys(krPostcodes.prefixes).length}`,
);
check(
  Object.keys(krPostcodes.exceptions).length === 4207,
  `KR: expected 4,207 cross-district exceptions, got ${Object.keys(krPostcodes.exceptions).length}`,
);
const krDistrict = krMembers.members.filter((member) => !member.proportional);
const krProportional = krMembers.members.filter((member) => member.proportional);
check(krMembers.members.length === 299, "KR: expected 299 sitting Assembly members");
check(krDistrict.length === 253, "KR: expected 253 district members");
check(krProportional.length === 46, "KR: expected 46 proportional members");
check(krExecutive.officials.length === 2, "KR: expected 2 government officials");
check(
  krExecutive.officials.some(
    (official) => official.name === "Lee Jae-myung" && official.role.includes("President"),
  ),
  "KR: expected Lee Jae-myung as President",
);
check(
  krExecutive.officials.some(
    (official) => official.name === "Han Seong-sook" && official.role.includes("Prime Minister"),
  ),
  "KR: expected Han Seong-sook as Prime Minister",
);
check(
  krMembers.members.every((member) => !member.name.includes("\uFFFD")),
  "KR: expected no corrupted names",
);
const krKnown = {
  "63000": ["제주", "제주시"],
  "06236": ["서울", "강남구"],
  "28500": ["충북", "청주시 청원구"],
  "58000": ["전남광주통합특별시", "순천시"],
  "30000": ["세종", ""],
};
for (const [code, [province, district]] of Object.entries(krKnown)) {
  const entry = krPostcodes.exceptions[code] ?? krPostcodes.prefixes[code.slice(0, 3)];
  check(
    entry?.province === province && entry?.district === district,
    `KR: postcode ${code} should be ${province}/${district}`,
  );
}

// --- Vietnam ------------------------------------------------------------------

const VN = join(HERE, "..", "src", "countries", "vn", "data");
const vnPostcodes = await read(VN, "postcodes.json");
const vnMembers = await read(VN, "members.json");
const vnExecutive = await read(VN, "executive.json");

check(
  Object.keys(vnPostcodes.postcodes).length === 3321,
  `VN: expected 3,321 postcodes, got ${Object.keys(vnPostcodes.postcodes).length}`,
);
check(vnMembers.members.length === 500, "VN: expected 500 National Assembly deputies");
check(
  new Set(vnMembers.members.map((member) => member.province)).size === 34,
  "VN: expected deputies in all 34 provinces",
);
check(vnExecutive.officials.length === 2, "VN: expected 2 government officials");
check(
  vnExecutive.officials.some(
    (official) => official.name === "Tô Lâm" && official.role.includes("President"),
  ),
  "VN: expected Tô Lâm as President",
);
check(
  vnExecutive.officials.some(
    (official) => official.name === "Lê Minh Hưng" && official.role.includes("Prime Minister"),
  ),
  "VN: expected Lê Minh Hưng as Prime Minister",
);
check(
  vnMembers.members.every((member) => !member.name.includes("\uFFFD")),
  "VN: expected no corrupted names",
);
const vnKnown = {
  "11120": "Hà Nội",
  "75123": "Hồ Chí Minh",
  "50611": "Đà Nẵng",
  "49133": "Huế",
  "94107": "Cần Thơ",
};
for (const [code, province] of Object.entries(vnKnown)) {
  check(
    vnPostcodes.postcodes[code]?.province === province,
    `VN: postcode ${code} should be ${province}`,
  );
}

// --- Hungary ------------------------------------------------------------------

const HU = join(HERE, "..", "src", "countries", "hu", "data");
const huPostcodes = await read(HU, "postcodes.json");
const huMembers = await read(HU, "members.json");
const huExecutive = await read(HU, "executive.json");

check(
  Object.keys(huPostcodes.postcodes).length === 3046,
  `HU: expected 3,046 postcodes, got ${Object.keys(huPostcodes.postcodes).length}`,
);
const huDistrict = huMembers.members.filter((member) => !member.nationalList);
const huNational = huMembers.members.filter((member) => member.nationalList);
check(huMembers.members.length === 199, "HU: expected 199 National Assembly members");
check(huDistrict.length === 106, "HU: expected 106 district members");
check(huNational.length === 93, "HU: expected 93 national-list members");
check(huExecutive.officials.length === 2, "HU: expected 2 government officials");
check(
  huExecutive.officials.some(
    (official) => official.name === "András Baka" && official.role.includes("President"),
  ),
  "HU: expected András Baka as President",
);
check(
  huExecutive.officials.some(
    (official) => official.name === "Péter Magyar" && official.role.includes("Prime Minister"),
  ),
  "HU: expected Péter Magyar as Prime Minister",
);
check(
  huMembers.members.every((member) => !member.name.includes("\uFFFD")),
  "HU: expected no corrupted names",
);
const huKnown = {
  1051: "Budapest",
  4024: "Hajdú-Bihar",
  6720: "Csongrád",
  7621: "Baranya",
  9021: "Győr-Moson-Sopron",
};
for (const [code, county] of Object.entries(huKnown)) {
  check(
    huPostcodes.postcodes[code]?.county === county,
    `HU: postcode ${code} should be ${county}`,
  );
}

// --- Taiwan -------------------------------------------------------------------

const TW = join(HERE, "..", "src", "countries", "tw", "data");
const twPostcodes = await read(TW, "postcodes.json");
const twMembers = await read(TW, "members.json");
const twExecutive = await read(TW, "executive.json");

check(
  Object.keys(twPostcodes.postcodes).length === 368,
  `TW: expected 368 postcodes, got ${Object.keys(twPostcodes.postcodes).length}`,
);
const twDistrict = twMembers.members.filter((member) => member.kind === "district");
const twNational = twMembers.members.filter((member) => member.kind === "national");
const twIndigenous = twMembers.members.filter((member) => member.kind === "indigenous");
check(twMembers.members.length === 113, "TW: expected 113 Legislative Yuan members");
check(twDistrict.length === 73, "TW: expected 73 district members");
check(twNational.length === 34, "TW: expected 34 national proportional members");
check(twIndigenous.length === 6, "TW: expected 6 indigenous members");
check(twExecutive.officials.length === 2, "TW: expected 2 government officials");
check(
  twExecutive.officials.some(
    (official) => official.name === "Lai Ching-te" && official.role.includes("President"),
  ),
  "TW: expected Lai Ching-te as President",
);
check(
  twExecutive.officials.some(
    (official) => official.name === "Cho Jung-tai" && official.role.includes("Premier"),
  ),
  "TW: expected Cho Jung-tai as Premier",
);
check(
  twMembers.members.every((member) => !member.name.includes("\uFFFD")),
  "TW: expected no corrupted names",
);
const twKnown = {
  100: "臺北市",
  800: "高雄市",
  300: "新竹市",
  600: "嘉義市",
};
for (const [code, city] of Object.entries(twKnown)) {
  check(
    twPostcodes.postcodes[code]?.places?.[0]?.city === city,
    `TW: postcode ${code} should be in ${city}`,
  );
}

// --- report -------------------------------------------------------------------

if (failures.length) {
  console.error("FAIL");
  for (const failure of failures) console.error(" -", failure);
  process.exit(1);
}

console.log("ok");
console.log(`  DK: ${Object.keys(postcodes.postcodes).length} postcodes, ${kommuner.kommuner.length} kommuner, ${folketing.members.length} member records`);
console.log(`  DE: ${Object.keys(geo.postcodes).length} postcodes, ${deStates.size} states, ${bundestag.members.length} Bundestag, ${landtag.members.length} Landtag, ${meps.meps.length} MEPs`);
console.log(`  FR: ${Object.keys(frGeo.postcodes).length} postcodes, ${Object.keys(frDeputies.byCirco).length} deputies, ${Object.values(frSenators.byDepartment).flat().length} senators, ${Object.keys(frMayors.byCommune).length} mayors, ${frMeps.meps.length} MEPs`);
console.log(`  IT: ${Object.keys(itGeo.postcodes).length} CAPs, ${Object.values(itDeputies.byRegion).flat().length} deputies, ${Object.values(itSenators.byRegion).flat().length} senators, ${Object.keys(itMayors.byCode).length} mayors, ${itMeps.meps.length} MEPs`);
console.log(`  ES: ${Object.keys(esGeo.postcodes).length} postcodes, ${Object.values(esDeputies.byProvince).flat().length} deputies, ${Object.values(esSenators.byProvince).flat().length} senators, ${Object.keys(esMayors.byName).length} mayors, ${esMeps.meps.length} MEPs`);
console.log(`  PL: ${Object.keys(plGeo.postcodes).length} postcodes, ${Object.values(plDeputies.byVoivodeship).flat().length} deputies, ${Object.values(plSenators.byVoivodeship).flat().length} senators, ${plMeps.meps.length} MEPs`);
console.log(`  GB: ${Object.keys(gbGeo.sectors).length} sectors, ${Object.values(gbMembers.byConstituency).flat().length} MPs`);
console.log(`  NL: ${Object.keys(nlGeo.postcodes).length} PC4 postcodes, ${nlMembers.members.length} MPs, ${nlMeps.meps.length} MEPs, ${nlMunicipalities.size} municipalities, ${nlProvinces.size} provinces`);
console.log(`  US: ${Object.keys(usGeo.zctas).length} ZCTAs, ${usCongress.house.length} House members + ${usCongress.vacancies.length} vacancies, ${usCongress.senate.length} senators, ${usLegislators.legislators.length} state legislators, ${usGovernors.governors.length} governors/mayor, ${usMayors.mayors.length} local mayors`);
console.log(`  CA: live Represent API, ${caMnas.mnas.length} Quebec MNAs + ${caMnas.vacancies.length} vacancy, ${caMap.features.length} Quebec riding polygons, ${Object.keys(caParties.logos).length} party logos`);
console.log(`  NO: ${Object.keys(noPostcodes.postcodes).length} postcodes, ${Object.keys(noMayors.mayors).length} mayors, ${Object.keys(noMayors.countyMayors).length} county mayors, ${noStorting.members.length} Storting members, ${noExecutive.ministers.length} ministers, ${Object.keys(noParties.logos).length} party logos`);
console.log(`  SE: ${Object.keys(sePostcodes.postcodes).length} postcodes, ${seMunicipalities.size} municipalities, ${seConstituencies.size} constituencies, ${seRiksdag.members.length} Riksdag members, ${seExecutive.ministers.length} ministers, ${seMeps.meps.length} sitting MEPs, ${Object.keys(seParties.logos).length} party logos`);
console.log(`  CH: ${Object.keys(chPostcodes.postcodes).length} postcodes, ${chCantons.size} cantons, ${chMembers.members.filter((member) => member.council === "national").length} National Council, ${chMembers.members.filter((member) => member.council === "states").length} Council of States, ${chExecutive.councillors.length} federal councillors, ${Object.keys(chParties.logos).length} party logos`);
console.log(`  MX: ${Object.keys(mxPostcodes.postcodes).length} postcodes, ${mxStates.size} federal entities, ${mxMembers.members.filter((member) => member.chamber === "deputies").length} deputies, ${mxMembers.members.filter((member) => member.chamber === "senate").length} senators, ${mxMembers.members.filter((member) => !member.state).length} national-list, ${Object.keys(mxParties.logos).length} party logos`);
console.log(`  AT: ${Object.keys(atPostcodes.postcodes).length} postcodes, ${atStates.size} states, ${atMembers.members.filter((member) => member.chamber === "national").length} National Council, ${atMembers.members.filter((member) => member.chamber === "federal").length} Federal Council, ${atExecutive.officials.length} government officials, ${Object.keys(atParties.logos).length} party logos`);
console.log(`  IN: ${Object.keys(inPostcodes.postcodes).length} PIN codes, ${inStates.size} states/UTs, ${inMembers.members.filter((member) => member.chamber === "lok-sabha").length} Lok Sabha, ${inMembers.members.filter((member) => member.chamber === "rajya-sabha" && member.state).length} elected Rajya Sabha, ${inMembers.members.filter((member) => member.chamber === "rajya-sabha" && !member.state).length} nominated, ${Object.keys(inParties.logos).length} party logos`);
console.log(`  CN: ${Object.keys(cnPostcodes.postcodes).length} postcodes, ${cnProvinces.size} mainland provinces, ${cnMembers.members.length} NPC deputies, ${cnExecutive.officials.length} government officials`);
console.log(`  ZA: ${Object.keys(zaPostcodes.postcodes).length} postcodes, ${zaProvinces.size} provinces, ${zaMembers.members.filter((member) => member.chamber === "national-assembly").length} National Assembly, ${zaMembers.members.filter((member) => member.chamber === "ncop").length} NCOP, ${zaMembers.members.filter((member) => member.chamber === "national-assembly" && !member.province).length} national-list, ${zaExecutive.officials.length} government officials, ${Object.keys(zaParties.logos).length} party logos`);
console.log(`  BR: ${Object.keys(brPostcodes.postcodes).length} CEPs, ${brStates.size} states/DF, ${brMembers.members.filter((member) => member.chamber === "deputies").length} deputies, ${brMembers.members.filter((member) => member.chamber === "senate").length} senators, ${brExecutive.officials.length} government officials`);
console.log(`  TH: ${Object.keys(thPostcodes.postcodes).length} postcodes, ${Object.keys(thPostcodes.provinces).length} provinces, ${thMembers.members.filter((member) => member.chamber === "house").length} House, ${thMembers.members.filter((member) => member.chamber === "house" && !member.province).length} party-list, ${thMembers.members.filter((member) => member.chamber === "senate").length} Senate, ${thExecutive.officials.length} government officials`);
console.log(`  SG: ${Object.keys(sgPostcodes.postcodes).length} postcodes, ${Object.keys(sgPostcodes.constituencies).length} constituencies, ${sgMembers.members.filter((member) => member.kind === "elected").length} elected MPs, ${sgMembers.members.filter((member) => member.kind === "ncmp").length} NCMPs, ${sgMembers.members.filter((member) => member.kind === "nmp").length} NMPs, ${sgExecutive.officials.length} government officials`);
console.log(`  AU: ${Object.keys(auPostcodes.postcodes).length} postcodes, ${auStates.size} states/territories, ${auMembers.members.filter((member) => member.chamber === "house").length} House, ${auMembers.members.filter((member) => member.chamber === "senate").length} Senate, ${auExecutive.officials.length} government officials`);
console.log(`  MY: ${Object.keys(myPostcodes.postcodes).length} postcodes, ${myStates.size} states/territories, ${myMembers.members.length} Dewan Rakyat, ${myExecutive.officials.length} government officials`);
console.log(`  ID: ${Object.keys(idPostcodes.postcodes).length} postcodes, ${idProvinces.size} provinces, ${idMembers.members.length} DPR members, ${idExecutive.officials.length} government officials`);
console.log(`  PT: ${Object.keys(ptPostcodes.postcodes).length} postcode prefixes, ${ptMembers.members.length} Assembly members, ${ptExecutive.officials.length} government officials`);
console.log(`  PK: ${Object.keys(pkPostcodes.postcodes).length} postcodes, ${pkAssembly.length} National Assembly, ${pkSenate.length} Senate, ${pkExecutive.officials.length} government officials`);
console.log(`  JP: ${Object.keys(jpPostcodes.prefixes).length} postcode prefixes, ${Object.keys(jpMembers.blocs).length} prefectures, ${jpRepresentatives.length} Representatives, ${jpCouncillors.length} Councillors, ${jpExecutive.officials.length} government officials`);
console.log(`  KR: ${Object.keys(krPostcodes.prefixes).length} postcode prefixes, ${krDistrict.length} district + ${krProportional.length} proportional Assembly members, ${krExecutive.officials.length} government officials`);
console.log(`  VN: ${Object.keys(vnPostcodes.postcodes).length} postcodes, 34 provinces, ${vnMembers.members.length} National Assembly deputies, ${vnExecutive.officials.length} government officials`);
console.log(`  HU: ${Object.keys(huPostcodes.postcodes).length} postcodes, ${huDistrict.length} district + ${huNational.length} national-list members, ${huExecutive.officials.length} government officials`);
console.log(`  TW: ${Object.keys(twPostcodes.postcodes).length} postcodes, ${twDistrict.length} district + ${twNational.length} proportional + ${twIndigenous.length} indigenous members, ${twExecutive.officials.length} government officials`);

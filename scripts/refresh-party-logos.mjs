// Builds the per-country party logo maps from Wikidata P154.
//
//   node scripts/refresh-party-logos.mjs
//
// Logos live on Wikimedia Commons, so we only store a thumbnail URL. Every URL
// is requested before it is written, and anything that fails is dropped rather
// than shipped as a broken image. Aliases stay per country, because party
// labels are country-specific.

import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const GENERATED_AT = new Date().toISOString().slice(0, 10);

// canonical label -> Commons file name (from Wikidata P154)
const PARTIES = {
  dk: {
    Socialdemokratiet: "Socialdemokratiet symbol (2014–present).svg",
    Venstre: "Venstre logo (2019–present).svg",
    Moderaterne: "Moderaterne listebogstav logo.svg",
    "Socialistisk Folkeparti": "SF - Socialistiske Folkeparti.svg",
    Danmarksdemokraterne: "Logo of the Denmark Democrats.svg",
    "Liberal Alliance": "Logo of the Liberal Alliance (Denmark).svg",
    "Det Konservative Folkeparti": "Det Konservative Folkepartis logo.svg",
    Enhedslisten: "Enhedslisten-Logo-markoer-768x138-1.png",
    "Radikale Venstre": "Logo of the Danish Social Liberal Party.svg",
    "Dansk Folkeparti": "Dansk Folkeparti new small logo 10 2023 positive.svg",
    Alternativet: "Alternativet logo 2025.svg",
    "Nye Borgerlige": "Logo of Nye Borgerlige.png",
    "Borgernes Parti": "Borgernes Parti logo.svg",
    "Inuit Ataqatigiit": "Inuit Ataqatigiit logo2020 png-600x600.png",
    Javnaðarflokkurin: "SDP Regular.svg",
    Sambandsflokkurin: "Logo of the Union Party (Faroe Islands, 2020).svg",
    Framsókn: "Logo of the Progress (Faroe Islands).svg",
    Naleraq: "Naleraq Logo.svg",
  },
  de: {
    CDU: "CDU Logo 2023.svg",
    CSU: "CSU Logo 2021.svg",
    SPD: "SPD-Logo 2022 (rot).svg",
    "BÜNDNIS 90/DIE GRÜNEN": "B90Gruene RGB aufTanne.svg",
    AfD: "AfD Logo 2021.svg",
    "Die Linke": "Logo Die Linke (2023).svg",
    FDP: "Logo der FDP 2026.svg",
    BSW: "Bündnis Sahra Wagenknecht logo.svg",
    SSW: "Südschleswigscher Wählerverband, Logo.svg",
    "FREIE WÄHLER": "FreieWählerBayernLogo2020.svg",
    "Bürger in Wut": "Bürger in Wut Logo.svg",
  },
  fr: {
    Renaissance: "Renaissance-logotype-officiel.svg",
    "Rassemblement national": "Logo Rassemblement National.svg",
    "La France insoumise": "LFI Logo 2024.svg",
    "Les Républicains": "Les Républicains - logo (France, 2023).svg",
    "Mouvement démocrate": "MoDem logo 2019.svg",
    Horizons: "Logo Parti Politique Horizons - 2021.svg",
    "Parti communiste français": "Logo – Parti communiste français (2018).svg",
    "Union des démocrates et indépendants": "Logo UDI 2019.png",
    "Parti socialiste": {
      url: "https://thumb.wikimedia.org/wikipedia/fr/thumb/a/af/Logo_Parti_Socialiste_-_2024.svg/langfr-330px-Logo_Parti_Socialiste_-_2024.svg.png",
    },
  },
};

// observed label -> canonical label
const ALIASES = {
  dk: {
    "Social Democrats (S)": "Socialdemokratiet",
    "Social Liberal Party (RV)": "Radikale Venstre",
    "Conservative People's Party (KF)": "Det Konservative Folkeparti",
    "Danish People's Party (DF)": "Dansk Folkeparti",
    "Red–Green Alliance (Ø)": "Enhedslisten",
    "Socialist People's Party (SF)": "Socialistisk Folkeparti",
    "Liberal Alliance (LA)": "Liberal Alliance",
    "Moderaterne (M)": "Moderaterne",
    "Denmark Democrats (DD)": "Danmarksdemokraterne",
    "Venstre (V)": "Venstre",
  },
  de: {
    "CDU/CSU": "CDU",
    GRÜNE: "BÜNDNIS 90/DIE GRÜNEN",
    "The Left": "Die Linke",
    BIW: "Bürger in Wut",
    "Sozialdemokratische Partei Deutschlands": "SPD",
    "Christlich Demokratische Union Deutschlands": "CDU",
    "Christlich-Soziale Union in Bayern": "CSU",
    "Alternative für Deutschland": "AfD",
    "Freie Demokratische Partei": "FDP",
    "Bündnis Sahra Wagenknecht": "BSW",
    "Südschleswigscher Wählerverband": "SSW",
    "Bündnis 90/Die Grünen": "BÜNDNIS 90/DIE GRÜNEN",
  },
  fr: {
    // Assemblée nationale groups
    "Ensemble pour la République": "Renaissance",
    "Rassemblement National": "Rassemblement national",
    "La France insoumise - Nouveau Front Populaire": "La France insoumise",
    "Socialistes et apparentés": "Parti socialiste",
    "Droite Républicaine": "Les Républicains",
    "Horizons & Indépendants": "Horizons",
    "Les Démocrates": "Mouvement démocrate",
    "Gauche Démocrate et Républicaine": "Parti communiste français",
    // Senate groups
    LR: "Les Républicains",
    SER: "Parti socialiste",
    "Socialiste, Écologiste et Républicain": "Parti socialiste",
    UC: "Union des démocrates et indépendants",
    RDPI: "Renaissance",
    CRCE: "Parti communiste français",
    // MEP national parties
    "National Rally (RN)": "Rassemblement national",
    "La France Insoumise (LFI)": "La France insoumise",
    "Socialist Party (PS)": "Parti socialiste",
    "The Republicans (LR)": "Les Républicains",
    "Democratic Movement (MoDem)": "Mouvement démocrate",
    "Horizons (HOR)": "Horizons",
    "Communist Party (PCF)": "Parti communiste français",
  },
};

function url(file) {
  return (
    "https://commons.wikimedia.org/wiki/Special:FilePath/" +
    encodeURIComponent(file) +
    "?width=64"
  );
}

const failures = [];

for (const [country, parties] of Object.entries(PARTIES)) {
  const logos = {};

  for (const [party, file] of Object.entries(parties)) {
    const candidate = typeof file === "string" ? url(file) : file.url;
    try {
      const res = await fetch(candidate, { signal: AbortSignal.timeout(30_000) });
      const type = res.headers.get("content-type") ?? "";
      if (res.ok && type.startsWith("image/")) {
        logos[party] = candidate;
        console.log(`ok   ${country}/${party} (${type})`);
      } else {
        failures.push(`${country}/${party}: ${res.status} ${type}`);
      }
    } catch (error) {
      failures.push(`${country}/${party}: ${error.message}`);
    }
  }

  const out = join(ROOT, "src", "countries", country, "data", "parties.json");
  await mkdir(dirname(out), { recursive: true });
  await writeFile(
    out,
    JSON.stringify(
      {
        generatedAt: GENERATED_AT,
        source:
          "Wikidata P154 via Wikimedia Commons Special:FilePath; ?width=64 thumbnails",
        note: "Only URLs that returned an image are included. Aliases are country-specific.",
        aliases: ALIASES[country] ?? {},
        logos,
      },
      null,
      2,
    ) + "\n",
    "utf8",
  );

  console.log(`wrote ${Object.keys(logos).length} ${country} logos\n`);
}

if (failures.length) {
  console.error(`${failures.length} failed`);
  for (const failure of failures) console.error(" -", failure);
  process.exit(1);
}

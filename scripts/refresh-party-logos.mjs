// Builds the per-country party logo maps from Wikidata P154.
//
//   node scripts/refresh-party-logos.mjs [country]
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
  it: {
    "Partito Democratico": {
      url: "https://thumb.wikimedia.org/wikipedia/it/thumb/4/4a/Logo_Partito_Democratico.svg/langit-120px-Logo_Partito_Democratico.svg.png",
    },
    "Movimento 5 Stelle": {
      url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/M5S_logo_2050.svg/langit-960px-M5S_logo_2050.svg.png",
    },
    "Forza Italia": {
      url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Logo_Forza_Italia.svg/langit-960px-Logo_Forza_Italia.svg.png",
    },
    "Lega per Salvini Premier": {
      url: "https://upload.wikimedia.org/wikipedia/it/0/0c/LEGA_Salvini_Premier.png",
    },
    Azione: {
      url: "https://commons.wikimedia.org/wiki/Special:FilePath/Azione%20-%20logo%20%28Italy%2C%202021-%29.svg?width=64",
    },
    "Italia Viva": {
      url: "https://thumb.wikimedia.org/wikipedia/it/thumb/9/9d/Italia_Viva_logo_elettorale.svg/langit-330px-Italia_Viva_logo_elettorale.svg.png",
    },
    "Südtiroler Volkspartei": {
      url: "https://upload.wikimedia.org/wikipedia/it/6/60/S%C3%BCdtiroler_Volkspartei_-_Logo_%28Italia%2C_1999%29.png",
    },
    "Noi Moderati": {
      url: "https://upload.wikimedia.org/wikipedia/it/d/d0/Noi_Moderati_-_logo_%28Italy%2C_2022-2023%29.png",
    },
  },
  es: {
    "Partido Popular": "Logo del PP (2022).svg",
    PSOE: "Logo PSOE 41 Congreso.svg",
    Vox: "VOX logo.svg",
    Sumar: "Sumar logo.svg",
    Podemos: "Logo de Podemos (2022).svg",
    ERC: "ERC logo 2025.svg",
    PNV: "Logo PNV 2025.svg",
    BNG: "BNG logo.svg",
    "Coalición Canaria": "Coalición Canaria.svg",
    UPN: "Logo UPN 2017.svg",
  },
  pl: {
    PSL: "Logo of the Polish People's Party (2019 color).svg",
    "Polska 2050": "Logo of the Poland 2050 (2023).svg",
    "Nowa Lewica": "Nowa Lewica 2023.svg",
  },
  gb: {
    Labour: "Labour Party Wordmark.svg",
    "Liberal Democrats": {
      url: "https://thumb.wikimedia.org/wikipedia/en/thumb/8/8e/Liberal_Democrats_ballot_logo.svg/500px-Liberal_Democrats_ballot_logo.svg.png",
    },
    "Scottish National Party": "Scottish National Party Logo.svg",
    "Green Party": "GPLogoStackGreenForWeb.jpg",
    "Reform UK": "Logo of the Reform UK.svg",
  },
  nl: {
    D66: "D66 logo (2019–present).svg",
    VVD: "VVD logo (2020–present).svg",
    PRO: "Progressief Nederland logo liggend.svg",
    PVV: "Parti pour la liberte logo November 2024.png",
    CDA: "CDA logo 2021.svg",
    JA21: "JA21 logo.svg",
    FVD: "FVD logo.svg",
    DENK: "DENK logo (2020–present).svg",
    PvdD: "Party for the Animals logo.svg",
    BBB: "BoerBurgerBeweging logo.svg",
    SP: "Socialistische Partij (nl 2006) Logo.svg",
    ChristenUnie: "ChristianUnion logo 2019.png",
    SGP: "SGP logo (2016–present).svg",
    "50PLUS": "50PLUS (nl) Logo.svg",
    Volt: "Logo of Volt.svg",
    PvdA: "PvdA logo (2018–present).svg",
    GL: "GroenLinks.svg",
    NSC: "Nieuw Sociaal Contract logo.svg",
  },
  us: {
    Democratic: "Democratic Party (United States) logo (traditional).svg",
    Republican: "Republican Party (United States) logo (traditional).svg",
  },
  ca: {
    Liberal: "Liberale Partei Kanadas Logo.svg",
    Conservative: "Logo of the Conservative Party of Canada (2023–present).svg",
    NDP: "NDP-NPD Canada.svg",
    "Bloc Québécois": "Bloc Québécois-logo.svg",
    Green: "Logo 2025 Green Party of Canada.svg",
    "Quebec Liberal": "Logo officiel du Parti libéral du Québec (Version 2022).png",
    PQ: "PQ logo complet grd bleu.png",
    CAQ: "CAQ logo updated in November 2015.svg",
    "Ontario PC": "Ontario-pc-rgb.png",
    "Ontario Liberal": "OLP Logo 2024.png",
    UCP: "UCP 2023 Logo.png",
  },
  no: {
    Arbeiderpartiet: "Arbeiderpartiets logo i 2025.png",
    Høyre: "Logo of the Conservative Party of Norway.svg",
    Fremskrittspartiet: "Fremskrittspartiet logo.svg",
    "Sosialistisk Venstreparti": "Sosialistisk Venstreparti logo.svg",
    Senterpartiet: "Senterpartiet Teillogo.svg",
    Venstre: "Venstre logo 2023.svg",
    "Kristelig Folkeparti": "2025 logo of the Christian Democratic Party (Norway).svg",
    "Miljøpartiet De Grønne": "MDG Logo 2025.svg",
    Rødt: "Rødt logo (bokmål).svg",
  },
  se: {
    Socialdemokraterna: "2022 Stockholm City Council election (cropped).svg",
    Moderaterna: "M v1.svg",
    Sverigedemokraterna: "Sweden Democrats textlogo.svg",
    Centerpartiet: "C v1.svg",
    Vänsterpartiet: "Vänsterpartiet logo.svg",
    Kristdemokraterna: "Christian Democrats Sweden logo 2017.svg",
    "Miljöpartiet de gröna": {
      url: "https://thumb.wikimedia.org/wikipedia/en/thumb/9/95/Swedish_Green_Party_logo.svg/120px-Swedish_Green_Party_logo.svg.png",
    },
    Liberalerna: "L v1.svg",
  },
  ch: {
    "Swiss People's Party": "SVP UDC Logo.svg",
    "Social Democratic Party":
      "Logo der Sozialdemokratischen Partei der Schweiz 2009, single.svg",
    "FDP.The Liberals": "Logo FDP Die Liberalen de.svg",
    "The Centre": "DieMitte-logo.svg",
    "Green Party": "Green Party of Switzerland logo (with background).png",
    "Green Liberal Party": "Logo Grünliberale Partei 12 2021.svg",
    "Evangelical People's Party": "EVP Logo Deutsch 300dpi.jpg",
    "Geneva Citizens' Movement": "MCG Swiss Party.png",
  },
  mx: {
    Morena: "Morena logo (Mexico).svg",
    "National Action Party": "PAN logo (Mexico).svg",
    "Institutional Revolutionary Party": "PRI logo (Mexico).svg",
    "Ecologist Green Party of Mexico": "Logo PVEM 1994-2009.svg",
    "Labor Party": "Worker's Party logo (Mexico).svg",
    "Citizens' Movement": "Logo Partido Movimiento Ciudadano (México).svg",
  },
  at: {
    "Social Democratic Party of Austria": "Logo SPÖ.svg",
    "Austrian People's Party": "Volkspartei Logo 2022.svg",
    "Freedom Party of Austria": "Logo of Freedom Party of Austria.svg",
    "NEOS – The New Austria": "NEOS logo 2022.svg",
    "The Greens": "Die Grünen – Die Grüne Alternative.svg",
  },
  in: {
    "Bharatiya Janata Party": "898-8987765 bharatiya-janata-party-bjp-symbol-1.png",
    "Indian National Congress": "Indian National Congress hand logo.svg",
    "Dravida Munnetra Kazhagam": "Flag DMK.svg",
    "All India Trinamool Congress": "All India Trinamool Congress logo.svg",
    "Telugu Desam Party": "Telugu Desam Party Flag.png",
    "Communist Party of India (Marxist)": "Cpm election symbol.svg",
  },
  za: {
    "African National Congress": "ANC Logo.jpg",
    "Economic Freedom Fighters": "EFF Flag HQ.jpg",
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
  it: {},
  es: {},
  pl: {},
  gb: {},
  nl: {},
  us: {},
  ca: {},
  no: {},
  se: {},
};

function url(file) {
  return (
    "https://commons.wikimedia.org/wiki/Special:FilePath/" +
    encodeURIComponent(file) +
    "?width=64"
  );
}

const failures = [];
const onlyCountry = process.argv[2];

for (const [country, parties] of Object.entries(PARTIES)) {
  if (onlyCountry && country !== onlyCountry) continue;
  const logos = {};

  for (const [party, file] of Object.entries(parties)) {
    const candidate = typeof file === "string" ? url(file) : file.url;
    try {
      let res;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        res = await fetch(candidate, { signal: AbortSignal.timeout(30_000) });
        if (res.status !== 429) break;
        await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
      }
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

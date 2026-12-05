export interface ProvinceConfig {
  code: string;
  name: string;
  legislature: string;
  /** Current Represent boundary set, when used. */
  boundarySet?: string;
  /** Current Represent representative set, when used. */
  repsSet?: string;
  /** Quebec uses the checked-in 2026 map and 44th Legislature instead. */
  quebec?: boolean;
  role: string;
}

export const PROVINCES: Record<string, ProvinceConfig> = {
  ON: {
    code: "ON",
    name: "Ontario",
    legislature: "Legislative Assembly of Ontario",
    boundarySet: "ontario-electoral-districts-representation-act-2015",
    repsSet: "ontario-legislature",
    role: "Member of Provincial Parliament",
  },
  QC: {
    code: "QC",
    name: "Quebec",
    legislature: "National Assembly of Quebec",
    quebec: true,
    role: "Member of the National Assembly",
  },
  BC: {
    code: "BC",
    name: "British Columbia",
    legislature: "Legislative Assembly of British Columbia",
    boundarySet: "british-columbia-electoral-districts-2023-redistribution",
    repsSet: "bc-legislature",
    role: "Member of the Legislative Assembly",
  },
  AB: {
    code: "AB",
    name: "Alberta",
    legislature: "Legislative Assembly of Alberta",
    boundarySet: "alberta-electoral-districts-2017",
    repsSet: "alberta-legislature",
    role: "Member of the Legislative Assembly",
  },
  MB: {
    code: "MB",
    name: "Manitoba",
    legislature: "Legislative Assembly of Manitoba",
    boundarySet: "manitoba-electoral-districts-2018",
    repsSet: "manitoba-legislature",
    role: "Member of the Legislative Assembly",
  },
  SK: {
    code: "SK",
    name: "Saskatchewan",
    legislature: "Legislative Assembly of Saskatchewan",
    boundarySet: "saskatchewan-electoral-districts-representation-act-2012",
    repsSet: "saskatchewan-legislature",
    role: "Member of the Legislative Assembly",
  },
  NS: {
    code: "NS",
    name: "Nova Scotia",
    legislature: "Nova Scotia House of Assembly",
    boundarySet: "nova-scotia-electoral-districts-2019",
    repsSet: "nova-scotia-legislature",
    role: "Member of the Legislative Assembly",
  },
  NB: {
    code: "NB",
    name: "New Brunswick",
    legislature: "Legislative Assembly of New Brunswick",
    boundarySet: "new-brunswick-electoral-districts-2024",
    repsSet: "new-brunswick-legislature",
    role: "Member of the Legislative Assembly",
  },
  PE: {
    code: "PE",
    name: "Prince Edward Island",
    legislature: "Legislative Assembly of Prince Edward Island",
    boundarySet: "prince-edward-island-electoral-districts-2017",
    repsSet: "pei-legislature",
    role: "Member of the Legislative Assembly",
  },
  NL: {
    code: "NL",
    name: "Newfoundland and Labrador",
    legislature: "House of Assembly of Newfoundland and Labrador",
    boundarySet: "newfoundland-and-labrador-electoral-districts",
    repsSet: "newfoundland-labrador-legislature",
    role: "Member of the House of Assembly",
  },
  YT: {
    code: "YT",
    name: "Yukon",
    legislature: "Yukon Legislative Assembly",
    boundarySet: "yukon-electoral-districts-2015",
    repsSet: "yukon-legislature",
    role: "Member of the Legislative Assembly",
  },
  NT: {
    code: "NT",
    name: "Northwest Territories",
    legislature: "Legislative Assembly of the Northwest Territories",
    boundarySet: "northwest-territories-electoral-districts-2013",
    repsSet: "northwest-territories-legislature",
    role: "Member of the Legislative Assembly",
  },
  NU: {
    code: "NU",
    name: "Nunavut",
    legislature: "Legislative Assembly of Nunavut",
    role: "Member of the Legislative Assembly",
  },
};

export interface UsState {
  code: string;
  fips: string;
  name: string;
  /** Upper-chamber label, e.g. "State Senate". */
  upper: string;
  /** Lower-chamber label, e.g. "State House". Empty for unicameral. */
  lower: string;
  upperShort: string;
  lowerShort: string;
}

const STATE_LIST: UsState[] = [
  { code: "AL", fips: "01", name: "Alabama", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "AK", fips: "02", name: "Alaska", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "AZ", fips: "04", name: "Arizona", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "AR", fips: "05", name: "Arkansas", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "CA", fips: "06", name: "California", upper: "State Senate", lower: "Assembly", upperShort: "Senate", lowerShort: "Assembly" },
  { code: "CO", fips: "08", name: "Colorado", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "CT", fips: "09", name: "Connecticut", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "DE", fips: "10", name: "Delaware", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "DC", fips: "11", name: "District of Columbia", upper: "Council", lower: "", upperShort: "Ward", lowerShort: "" },
  { code: "FL", fips: "12", name: "Florida", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "GA", fips: "13", name: "Georgia", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "HI", fips: "15", name: "Hawaii", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "ID", fips: "16", name: "Idaho", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "IL", fips: "17", name: "Illinois", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "IN", fips: "18", name: "Indiana", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "IA", fips: "19", name: "Iowa", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "KS", fips: "20", name: "Kansas", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "KY", fips: "21", name: "Kentucky", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "LA", fips: "22", name: "Louisiana", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "ME", fips: "23", name: "Maine", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "MD", fips: "24", name: "Maryland", upper: "State Senate", lower: "House of Delegates", upperShort: "Senate", lowerShort: "Delegates" },
  { code: "MA", fips: "25", name: "Massachusetts", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "MI", fips: "26", name: "Michigan", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "MN", fips: "27", name: "Minnesota", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "MS", fips: "28", name: "Mississippi", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "MO", fips: "29", name: "Missouri", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "MT", fips: "30", name: "Montana", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "NE", fips: "31", name: "Nebraska", upper: "Legislature", lower: "", upperShort: "Legislature", lowerShort: "" },
  { code: "NV", fips: "32", name: "Nevada", upper: "State Senate", lower: "Assembly", upperShort: "Senate", lowerShort: "Assembly" },
  { code: "NH", fips: "33", name: "New Hampshire", upper: "State Senate", lower: "House of Representatives", upperShort: "Senate", lowerShort: "House" },
  { code: "NJ", fips: "34", name: "New Jersey", upper: "State Senate", lower: "General Assembly", upperShort: "Senate", lowerShort: "Assembly" },
  { code: "NM", fips: "35", name: "New Mexico", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "NY", fips: "36", name: "New York", upper: "State Senate", lower: "Assembly", upperShort: "Senate", lowerShort: "Assembly" },
  { code: "NC", fips: "37", name: "North Carolina", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "ND", fips: "38", name: "North Dakota", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "OH", fips: "39", name: "Ohio", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "OK", fips: "40", name: "Oklahoma", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "OR", fips: "41", name: "Oregon", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "PA", fips: "42", name: "Pennsylvania", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "RI", fips: "44", name: "Rhode Island", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "SC", fips: "45", name: "South Carolina", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "SD", fips: "46", name: "South Dakota", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "TN", fips: "47", name: "Tennessee", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "TX", fips: "48", name: "Texas", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "UT", fips: "49", name: "Utah", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "VT", fips: "50", name: "Vermont", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "VA", fips: "51", name: "Virginia", upper: "State Senate", lower: "House of Delegates", upperShort: "Senate", lowerShort: "Delegates" },
  { code: "WA", fips: "53", name: "Washington", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
  { code: "WV", fips: "54", name: "West Virginia", upper: "State Senate", lower: "House of Delegates", upperShort: "Senate", lowerShort: "Delegates" },
  { code: "WI", fips: "55", name: "Wisconsin", upper: "State Senate", lower: "Assembly", upperShort: "Senate", lowerShort: "Assembly" },
  { code: "WY", fips: "56", name: "Wyoming", upper: "State Senate", lower: "State House", upperShort: "Senate", lowerShort: "House" },
];

export const STATES: Record<string, UsState> = Object.fromEntries(
  STATE_LIST.map((state) => [state.code, state]),
);

export const STATE_BY_FIPS: Record<string, UsState> = Object.fromEntries(
  STATE_LIST.map((state) => [state.fips, state]),
);

export const STATE_BY_NAME: Record<string, UsState> = Object.fromEntries(
  STATE_LIST.flatMap((state) => [
    [state.name, state],
    [state.name.replace("District of Columbia", "Washington, D.C."), state],
  ]),
);

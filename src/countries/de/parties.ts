import { partyLogoUrl, type PartyLogoMap } from "@/core/party";
import data from "./data/parties.json";

const MAP = data as unknown as PartyLogoMap;

export function logoFor(party?: string | null): string | undefined {
  return partyLogoUrl(party, MAP);
}

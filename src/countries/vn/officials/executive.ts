import type { Official } from "@/core/types";
import executiveData from "../data/executive.json";

interface GovernmentMember {
  name: string;
  role: string;
  party: string;
  sourceUrl: string;
}

interface ExecutiveFile {
  generatedAt: string;
  source: string;
  note: string;
  officials: GovernmentMember[];
}

const DATA = executiveData as unknown as ExecutiveFile;
export const EXECUTIVE_SOURCE = {
  source: DATA.source,
  generatedAt: DATA.generatedAt,
};

export function governmentOfficials(): Official[] {
  return DATA.officials.map((member) => ({
    id: `vn:gov:${member.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}`,
    name: member.name,
    role: member.role,
    scope: "at-large",
    party: member.party,
    sourceUrl: member.sourceUrl,
    source: "Government of Vietnam",
    updatedAt: DATA.generatedAt,
  }));
}

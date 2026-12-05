import { NextResponse } from "next/server";
import { supportedCountries } from "@/core/registry";

export const dynamic = "force-static";

export function GET() {
  return NextResponse.json({ countries: supportedCountries() });
}

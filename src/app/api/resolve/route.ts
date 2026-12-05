import { NextResponse } from "next/server";
import { resolve, supportedCountries } from "@/core/registry";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const postcode = params.get("postcode") ?? "";
  const country = params.get("country") ?? "dk";

  const outcome = await resolve(postcode, country);
  return NextResponse.json(outcome, { status: outcome.ok ? 200 : 400 });
}

export async function POST(request: Request) {
  return GET(request);
}

export function OPTIONS() {
  return NextResponse.json({ countries: supportedCountries() });
}

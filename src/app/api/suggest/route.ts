import { NextResponse } from "next/server";
import { getCountry } from "@/core/registry";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const country = params.get("country") ?? "dk";
  const query = params.get("q") ?? "";

  const module = await getCountry(country);
  if (!module) {
    return NextResponse.json({ suggestions: [] }, { status: 400 });
  }

  return NextResponse.json({ suggestions: module.suggest(query) });
}

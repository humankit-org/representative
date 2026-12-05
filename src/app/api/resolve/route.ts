import { NextResponse } from "next/server";
import { resolve, supportedCountries } from "@/core/registry";
import type { ResolveOutcome } from "@/core/types";

export const dynamic = "force-dynamic";

async function withLocal(
  outcome: ResolveOutcome,
  country: string,
): Promise<ResolveOutcome> {
  if (!outcome.ok || country !== "us") return outcome;

  try {
    const { localGroup } = await import("@/countries/us/officials/local");
    const local = await localGroup(outcome.result.geography.postcode);
    if (local) {
      outcome.result.groups = [local, ...outcome.result.groups];
      const source = local.officials[0]?.source;
      if (source && !outcome.result.meta.sources.includes(source)) {
        outcome.result.meta.sources.push(source);
      }
    }
  } catch {
    // Best-effort: a local lookup failure must never block the main result.
  }

  return outcome;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const postcode = params.get("postcode") ?? "";
  const country = params.get("country") ?? "dk";

  const outcome = await withLocal(await resolve(postcode, country), country);
  return NextResponse.json(outcome, { status: outcome.ok ? 200 : 400 });
}

export async function POST(request: Request) {
  return GET(request);
}

export function OPTIONS() {
  return NextResponse.json({ countries: supportedCountries() });
}

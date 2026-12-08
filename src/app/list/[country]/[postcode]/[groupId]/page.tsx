"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { ResolveOutcome, ResolveResult } from "@/core/types";
import { OfficialPanel } from "@/components/OfficialPanel";
import { ResultsHeader } from "@/components/ResultsHeader";

type SortMode = "default" | "party";

function param(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default function ListPage() {
  const params = useParams();
  const pathname = usePathname();
  const country = param(params.country);
  const postcode = decode(param(params.postcode));
  const groupId = param(params.groupId);

  const [result, setResult] = useState<ResolveResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<SortMode>("default");

  useEffect(() => {
    let cancelled = false;
    setResult(null);
    setError(null);
    setSort("default");

    if (!country || !postcode) {
      setError("This list link is incomplete.");
      return;
    }

    (async () => {
      try {
        const response = await fetch(
          `/api/resolve?postcode=${encodeURIComponent(postcode)}&country=${encodeURIComponent(
            country,
          )}`,
        );
        const data = (await response.json()) as ResolveOutcome;
        if (!data.ok) {
          if (!cancelled) setError(data.message);
          return;
        }
        if (!cancelled) setResult(data.result);
      } catch {
        if (!cancelled) setError("Could not reach the server. Try again.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [country, postcode]);

  const group = result?.groups.find((entry) => entry.id === groupId) ?? null;

  const officials = useMemo(() => {
    if (!group) return [];
    if (sort === "default") return group.officials;
    return [...group.officials].sort(
      (a, b) =>
        (a.party ?? "\uffff").localeCompare(b.party ?? "\uffff", "en") ||
        a.name.localeCompare(b.name, "en"),
    );
  }, [group, sort]);

  const officialsWithFrom = useMemo(
    () =>
      officials.map((official) =>
        official.votesHref
          ? {
              ...official,
              votesHref: `${official.votesHref}${
                official.votesHref.includes("?") ? "&" : "?"
              }from=${encodeURIComponent(pathname)}`,
            }
          : official,
      ),
    [officials, pathname],
  );

  if (error) {
    return (
      <main className="app app-landing">
        <div className="landing">
          <h1>List unavailable</h1>
          <p>{error}</p>
          <p>
            <Link className="text-link" href="/">
              Back to search
            </Link>
          </p>
        </div>
      </main>
    );
  }

  if (result && !group) {
    return (
      <main className="app app-landing">
        <div className="landing">
          <h1>List unavailable</h1>
          <p>This list is not part of the result for {result.geography.postcode}.</p>
          <p>
            <Link
              className="text-link"
              href={`/?postcode=${encodeURIComponent(
                result.geography.postcode,
              )}&country=${encodeURIComponent(result.country)}`}
            >
              Back to representatives
            </Link>
          </p>
        </div>
      </main>
    );
  }

  if (!result || !group) {
    return (
      <main className="app app-landing">
        <div className="landing">
          <p>Loading list…</p>
        </div>
      </main>
    );
  }

  const facts = [...result.geography.areas, ...result.geography.districts];
  const resultsHref = `/?postcode=${encodeURIComponent(
    result.geography.postcode,
  )}&country=${encodeURIComponent(result.country)}`;

  return (
    <main className="app app-results">
      <ResultsHeader
        postcode={result.geography.postcode}
        locality={result.geography.locality}
        facts={facts}
        meta={result.meta}
        backHref={resultsHref}
      />

      <div className="panels">
        <OfficialPanel
          group={group}
          variant="wide"
          officials={officialsWithFrom}
          action={
            group.officials.length > 1 ? (
              <div className="sort-bar">
                <span className="sort-label">Sort</span>
                <div className="sort-control" role="group" aria-label="Sort order">
                  <button
                    type="button"
                    className="sort-option"
                    aria-pressed={sort === "default"}
                    onClick={() => setSort("default")}
                  >
                    Default
                  </button>
                  <button
                    type="button"
                    className="sort-option"
                    aria-pressed={sort === "party"}
                    onClick={() => setSort("party")}
                  >
                    By party
                  </button>
                </div>
              </div>
            ) : undefined
          }
        />
      </div>
    </main>
  );
}

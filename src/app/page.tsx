"use client";

import { useEffect, useState } from "react";
import type { ResolveOutcome, ResolveResult } from "@/core/types";
import { OfficialGroupSection } from "@/components/OfficialGroupSection";

interface CountryMeta {
  code: string;
  label: string;
  postcodePlaceholder: string;
  postcodeHint: string;
  examples: string[];
}

function Results({ result }: { result: ResolveResult }) {
  const { geography, groups, meta } = result;
  const facts = [...geography.areas, ...geography.districts];

  return (
    <>
      <section className="geo" aria-label="Resolved area">
        <p className="geo-title">
          {geography.postcode}
          {geography.locality ? ` · ${geography.locality}` : ""}
        </p>
        <dl className="geo-grid">
          {facts.map((fact) => (
            <div key={`${fact.label}-${fact.value}`}>
              <dt>{fact.label}</dt>
              <dd>
                {fact.value}
                {fact.detail ? <span className="fact-detail"> · {fact.detail}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {groups.map((group) => (
        <OfficialGroupSection key={group.category} group={group} />
      ))}

      <footer className="provenance">
        <h2>Where this comes from</h2>
        <p>
          Snapshots generated {meta.generatedAt}. Nothing here is fetched live while you browse,
          so a stale record is possible — every card links to its source.
        </p>
        <ul>
          {meta.sources.map((source) => (
            <li key={source}>{source}</li>
          ))}
        </ul>
        {meta.notes.map((note) => (
          <p className="note" key={note}>
            {note}
          </p>
        ))}
      </footer>
    </>
  );
}

export default function Home() {
  const [countries, setCountries] = useState<CountryMeta[]>([]);
  const [country, setCountry] = useState("dk");
  const [postcode, setPostcode] = useState("");
  const [outcome, setOutcome] = useState<ResolveOutcome | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/countries")
      .then((response) => response.json() as Promise<{ countries: CountryMeta[] }>)
      .then((data) => {
        if (!cancelled) setCountries(data.countries);
      })
      .catch(() => {
        // the form still works with the default country
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const current = countries.find((entry) => entry.code === country);

  async function search(value: string, code: string) {
    setPending(true);
    try {
      const response = await fetch(
        `/api/resolve?postcode=${encodeURIComponent(value)}&country=${encodeURIComponent(code)}`,
      );
      setOutcome((await response.json()) as ResolveOutcome);
    } catch {
      setOutcome({
        ok: false,
        reason: "unknown_postcode",
        message: "Could not reach the server. Try again.",
      });
    } finally {
      setPending(false);
    }
  }

  const result = outcome?.ok ? outcome.result : null;

  return (
    <main>
      <header className="hero">
        <p className="eyebrow">{current?.label ?? "Denmark"}</p>
        <h1>Who represents you?</h1>
        <p className="lede">
          Enter your postcode to see the people elected to represent your area, your government,
          and your MEPs.
        </p>

        <form
          className="search"
          onSubmit={(event) => {
            event.preventDefault();
            void search(postcode, country);
          }}
        >
          <label className="sr-only" htmlFor="country">
            Country
          </label>
          <select
            id="country"
            className="country"
            value={country}
            onChange={(event) => {
              setCountry(event.target.value);
              setPostcode("");
              setOutcome(null);
            }}
          >
            {(countries.length ? countries : [{ code: "dk", label: "Denmark" }]).map((entry) => (
              <option key={entry.code} value={entry.code}>
                {entry.label}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="postcode">
            Postcode
          </label>
          <input
            id="postcode"
            name="postcode"
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder={current?.postcodePlaceholder ?? "Postcode"}
            value={postcode}
            onChange={(event) => setPostcode(event.target.value)}
          />
          <button type="submit" disabled={pending}>
            {pending ? "Searching…" : "Find"}
          </button>
        </form>

        {current?.examples.length ? (
          <div className="examples">
            <span>Try</span>
            {current.examples.map((example) => (
              <button
                key={example}
                type="button"
                className="chip"
                onClick={() => {
                  setPostcode(example);
                  void search(example, country);
                }}
              >
                {example}
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {outcome && !outcome.ok ? (
        <p className="error" role="alert">
          {outcome.message}
        </p>
      ) : null}

      {result ? <Results result={result} /> : null}
    </main>
  );
}

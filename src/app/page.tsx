"use client";

import { useState } from "react";
import type { ResolveOutcome, ResolveResult } from "@/core/types";
import { OfficialGroupSection } from "@/components/OfficialGroupSection";

const EXAMPLES = ["2100", "8000", "5000", "9000"];

function Results({ result }: { result: ResolveResult }) {
  const { geography, groups, meta } = result;

  return (
    <>
      <section className="geo" aria-label="Resolved area">
        <p className="geo-title">
          {geography.postcode} {geography.city}
        </p>
        <dl className="geo-grid">
          <div>
            <dt>Municipality</dt>
            <dd>{geography.kommune}</dd>
          </div>
          <div>
            <dt>Region</dt>
            <dd>{geography.region}</dd>
          </div>
          <div>
            <dt>Storkreds</dt>
            <dd>{geography.storkreds ?? "Outside the Danish storkredse"}</dd>
          </div>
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
  const [postcode, setPostcode] = useState("");
  const [outcome, setOutcome] = useState<ResolveOutcome | null>(null);
  const [pending, setPending] = useState(false);

  async function search(value: string) {
    setPending(true);
    try {
      const response = await fetch(
        `/api/resolve?postcode=${encodeURIComponent(value)}&country=dk`,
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
        <p className="eyebrow">Denmark</p>
        <h1>Who represents you?</h1>
        <p className="lede">
          Enter your postcode to see your mayor, the MPs elected in your storkreds, the
          government, and Denmark&apos;s MEPs.
        </p>

        <form
          className="search"
          onSubmit={(event) => {
            event.preventDefault();
            void search(postcode);
          }}
        >
          <label className="sr-only" htmlFor="postcode">
            Postcode
          </label>
          <input
            id="postcode"
            name="postcode"
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="Postcode, e.g. 2100"
            value={postcode}
            onChange={(event) => setPostcode(event.target.value)}
          />
          <button type="submit" disabled={pending}>
            {pending ? "Searching…" : "Find"}
          </button>
        </form>

        <div className="examples">
          <span>Try</span>
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              className="chip"
              onClick={() => {
                setPostcode(example);
                void search(example);
              }}
            >
              {example}
            </button>
          ))}
        </div>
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

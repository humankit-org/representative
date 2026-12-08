"use client";

import Link from "next/link";
import { useState } from "react";
import type { GeoFact, ResolveMeta } from "@/core/types";

interface ResultsHeaderProps {
  postcode: string;
  locality?: string;
  facts: GeoFact[];
  meta: ResolveMeta;
  backHref?: string;
  onBack?: () => void;
}

function BackArrow() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        d="M15 18l-6-6 6-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ResultsHeader({
  postcode,
  locality,
  facts,
  meta,
  backHref,
  onBack,
}: ResultsHeaderProps) {
  const [showInfo, setShowInfo] = useState(false);

  const back = backHref ? (
    <Link className="back-button" href={backHref} aria-label="Go back">
      <BackArrow />
    </Link>
  ) : (
    <button
      type="button"
      className="back-button"
      onClick={onBack}
      aria-label="Go back"
    >
      <BackArrow />
    </button>
  );

  return (
    <header className="results-header">
      {back}

      <button
        type="button"
        className="data-button"
        aria-expanded={showInfo}
        onClick={() => setShowInfo((value) => !value)}
      >
        Data
      </button>

      <div className="results-heading">
        <h1 className="results-title">
          {postcode}
          {locality ? (
            <span className="results-city"> · {locality}</span>
          ) : null}
        </h1>
        <dl className="results-facts">
          {facts.map((fact) => (
            <div key={`${fact.label}-${fact.value}`}>
              <dt>{fact.label}</dt>
              <dd>
                {fact.value}
                {fact.detail ? (
                  <span className="fact-detail"> · {fact.detail}</span>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      {meta.warning ? <p className="results-warning">{meta.warning}</p> : null}

      {showInfo ? (
        <div
          className="info-popover results-info"
          role="dialog"
          aria-label="Data sources"
        >
          {/* <p>
            Snapshot {meta.generatedAt}. Each profile links to its source.
          </p> */}
          <p>Sources:</p>
          <ul>
            {meta.sources.map((source) => (
              <li key={source}>{source}</li>
            ))}
          </ul>
          {meta.notes.length ? (
            <>
              <p>Notes:</p>
              <ul>
                {meta.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}

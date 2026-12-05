"use client";

import { useEffect, useRef, useState } from "react";
import type { CountryMeta, ResolveOutcome, Suggestion } from "@/core/types";
import { OfficialPanel } from "@/components/OfficialPanel";

export default function Home() {
  const [countries, setCountries] = useState<CountryMeta[]>([]);
  const [country, setCountry] = useState("dk");
  const [input, setInput] = useState("");
  const [committed, setCommitted] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [outcome, setOutcome] = useState<ResolveOutcome | null>(null);
  const [pending, setPending] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  useEffect(() => {
    if (input === committed || input.trim().length < 2) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/suggest?country=${encodeURIComponent(country)}&q=${encodeURIComponent(input)}`,
        );
        const data = (await response.json()) as { suggestions?: Suggestion[] };
        const next = data.suggestions ?? [];
        setSuggestions(next);
        setOpen(next.length > 0);
        setActive(-1);
      } catch {
        // suggestions are optional; typing still works
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [input, committed, country]);

  async function search(value: string, code = country) {
    setPending(true);
    try {
      const response = await fetch(
        `/api/resolve?postcode=${encodeURIComponent(value)}&country=${encodeURIComponent(code)}`,
      );
      const data = (await response.json()) as ResolveOutcome;
      setOutcome(data);

      if (data.ok) {
        window.history.replaceState(
          {},
          "",
          `?postcode=${encodeURIComponent(data.result.geography.postcode)}&country=${code}`,
        );
      }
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

  function choose(suggestion: Suggestion) {
    setInput(suggestion.postcode);
    setCommitted(suggestion.postcode);
    setOpen(false);
    setSuggestions([]);
    void search(suggestion.postcode);
  }

  function submit() {
    if (open && active >= 0 && suggestions[active]) {
      choose(suggestions[active]);
      return;
    }
    setCommitted(input);
    setOpen(false);
    void search(input);
  }

  function reset() {
    setOutcome(null);
    setInput("");
    setCommitted(null);
    setShowInfo(false);
    window.history.replaceState({}, "", window.location.pathname);
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const postcode = params.get("postcode");
    const code = params.get("country");

    if (code) setCountry(code);
    if (postcode) {
      setInput(postcode);
      setCommitted(postcode);
      void search(postcode, code ?? "dk");
    }
    // Runs once on mount to honour a shared link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = countries.find((entry) => entry.code === country);

  if (outcome?.ok) {
    const { geography, groups, meta } = outcome.result;
    const facts = [...geography.areas, ...geography.districts];

    return (
      <main className="app app-results">
        <header className="topbar">
          <div className="topbar-main">
            <p className="topbar-title">
              {geography.postcode}
              {geography.locality ? ` · ${geography.locality}` : ""}
            </p>
            <dl className="topbar-facts">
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
          </div>

          <div className="topbar-actions">
            <button type="button" className="ghost" onClick={reset}>
              Change
            </button>
            <button
              type="button"
              className="ghost"
              aria-expanded={showInfo}
              onClick={() => setShowInfo((value) => !value)}
            >
              Data
            </button>
          </div>

          {showInfo ? (
            <div className="info-popover" role="dialog" aria-label="Data sources">
              <p>
                Snapshot {meta.generatedAt}. Nothing is fetched live while you browse; each card
                links to its source.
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
            </div>
          ) : null}
        </header>

        <div className="panels">
          {groups.map((group) => (
            <OfficialPanel key={group.id} group={group} />
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="app app-landing">
      <div className="landing">
        <h1>Who represents you?</h1>

        <form
          className="search"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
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
              setInput("");
              setCommitted(null);
              setOutcome(null);
              window.history.replaceState({}, "", window.location.pathname);
            }}
          >
            {(countries.length ? countries : [{ code: "dk", label: "Denmark" }]).map((entry) => (
              <option key={entry.code} value={entry.code}>
                {entry.label}
              </option>
            ))}
          </select>

          <div className="autocomplete">
            <label className="sr-only" htmlFor="postcode">
              Postcode
            </label>
            <input
              id="postcode"
              name="postcode"
              inputMode="numeric"
              autoComplete="postal-code"
              autoFocus
              placeholder={current?.postcodePlaceholder ?? "Postcode"}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onFocus={() => {
                if (input !== committed && suggestions.length) setOpen(true);
              }}
              onBlur={() => {
                blurTimer.current = setTimeout(() => setOpen(false), 120);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setOpen(true);
                  setActive((index) => Math.min(index + 1, suggestions.length - 1));
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setActive((index) => Math.max(index - 1, -1));
                } else if (event.key === "Escape") {
                  setOpen(false);
                }
              }}
            />

            {open && suggestions.length ? (
              <ul className="suggestions" role="listbox" aria-label="Postcode suggestions">
                {suggestions.map((suggestion, index) => (
                  <li key={suggestion.postcode} role="option" aria-selected={index === active}>
                    <button
                      type="button"
                      className={index === active ? "suggestion active" : "suggestion"}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        if (blurTimer.current) clearTimeout(blurTimer.current);
                        choose(suggestion);
                      }}
                      onMouseEnter={() => setActive(index)}
                    >
                      <span className="suggestion-label">{suggestion.label}</span>
                      {suggestion.detail ? (
                        <span className="suggestion-detail">{suggestion.detail}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <button type="submit" disabled={pending}>
            {pending ? "Searching…" : "Find"}
          </button>
        </form>

        {outcome && !outcome.ok ? (
          <p className="error" role="alert">
            {outcome.message}
          </p>
        ) : null}
      </div>
    </main>
  );
}

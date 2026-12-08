"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { CountryMeta, Official, ResolveOutcome, Suggestion } from "@/core/types";
import { CountrySelect } from "@/components/CountrySelect";
import { OfficialPanel } from "@/components/OfficialPanel";
import { ResultsHeader } from "@/components/ResultsHeader";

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
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/countries")
      .then((response) => response.json() as Promise<{ countries: CountryMeta[] }>)
      .then((data) => {
        if (!cancelled) {
          setCountries(
            [...data.countries].sort((a, b) => a.label.localeCompare(b.label, "en")),
          );
        }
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
  const alphanumericPostcode =
    country === "ca" || country === "gb" || country === "nl";

  if (outcome?.ok) {
    const { geography, groups, meta } = outcome.result;
    const facts = [...geography.areas, ...geography.districts];
    const from = `/?postcode=${encodeURIComponent(
      geography.postcode,
    )}&country=${encodeURIComponent(outcome.result.country)}`;
    const withFrom = (official: Official): Official =>
      official.votesHref
        ? {
            ...official,
            votesHref: `${official.votesHref}${
              official.votesHref.includes("?") ? "&" : "?"
            }from=${encodeURIComponent(from)}`,
          }
        : official;

    return (
      <main className="app app-results">
        <ResultsHeader
          postcode={geography.postcode}
          locality={geography.locality}
          facts={facts}
          meta={meta}
          onBack={reset}
        />

        {outcome.result.country !== "tw" ? (
          <div className="un-votes-link">
            <Link
              className="text-link"
              href={`/un/${encodeURIComponent(outcome.result.country)}?from=${encodeURIComponent(
                from,
              )}`}
            >
              How{" "}
              {countries.find((entry) => entry.code === outcome.result.country)?.label ??
                outcome.result.country.toUpperCase()}{" "}
              voted at the UN →
            </Link>
          </div>
        ) : null}

        <div className="panels">
          {groups.map((group) => (
            <OfficialPanel
              key={group.id}
              group={group}
              officials={group.officials.map(withFrom)}
              href={`/list/${encodeURIComponent(outcome.result.country)}/${encodeURIComponent(
                geography.postcode,
              )}/${encodeURIComponent(group.id)}`}
            />
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="app app-landing">
      <a
        className="brand-link"
        href="https://humankit.org"
        title="Back to HumanKit"
      >
        <span className="brand-mark" aria-hidden="true">
          HK
        </span>
        <span>HumanKit</span>
        <span className="brand-arrow" aria-hidden="true">
          ↗
        </span>
      </a>

      <div className="landing">
        <h1>Who represents you?</h1>

        <form
          className="search"
          role="search"
          autoComplete="off"
          data-form-type="other"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <label className="sr-only" htmlFor="country">
            Country
          </label>
          <CountrySelect
            countries={
              countries.length
                ? countries
                : [{ code: "dk", label: "Denmark" } as CountryMeta]
            }
            value={country}
            onChange={(code) => {
              setCountry(code);
              setInput("");
              setCommitted(null);
              setOutcome(null);
              window.history.replaceState({}, "", window.location.pathname);
            }}
          />

          <div className="autocomplete">
            <label className="sr-only" htmlFor="postcode">
              Postcode
            </label>
            <input
              id="postcode"
              type="text"
              inputMode={alphanumericPostcode ? "text" : "numeric"}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              enterKeyHint="search"
              data-1p-ignore="true"
              data-lpignore="true"
              data-bwignore="true"
              data-form-type="other"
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

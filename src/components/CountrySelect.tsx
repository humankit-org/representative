"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CountryMeta } from "@/core/types";

interface CountrySelectProps {
  countries: CountryMeta[];
  value: string;
  onChange: (code: string) => void;
}

export function CountrySelect({ countries, value, onChange }: CountrySelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const selected = countries.find((entry) => entry.code === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    if (!q) return countries;
    const starts = countries.filter((entry) =>
      entry.label.toLocaleLowerCase().startsWith(q),
    );
    const contains = countries.filter(
      (entry) =>
        !entry.label.toLocaleLowerCase().startsWith(q) &&
        entry.label.toLocaleLowerCase().includes(q),
    );
    return [...starts, ...contains];
  }, [countries, query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    setActive(filtered.length ? 0 : -1);
    // Reset the active option only when the popover opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function openSelect() {
    setQuery("");
    setActive(0);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setQuery("");
    triggerRef.current?.focus();
  }

  function choose(code: string) {
    onChange(code);
    setOpen(false);
    setQuery("");
    triggerRef.current?.focus();
  }

  function onSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, filtered.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const entry = filtered[active];
      if (entry) choose(entry.code);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }

  return (
    <div className="country-select" ref={rootRef}>
      <button
        ref={triggerRef}
        id="country"
        type="button"
        className="country-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => (open ? close() : openSelect())}
      >
        <span>{selected?.label ?? "Country"}</span>
        <span className="country-chevron" aria-hidden="true">
          <svg viewBox="0 0 12 8" width="10" height="7">
            <path
              d="M1 1l5 5 5-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </button>

      {open ? (
        <div className="country-popover">
          <input
            ref={searchRef}
            type="text"
            className="country-search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onSearchKeyDown}
            placeholder="Search countries"
            aria-label="Search countries"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={
              active >= 0 && filtered[active]
                ? `${listboxId}-${filtered[active].code}`
                : undefined
            }
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            data-1p-ignore="true"
            data-lpignore="true"
            data-bwignore="true"
            data-form-type="other"
          />
          <ul id={listboxId} className="country-options" role="listbox">
            {filtered.length ? (
              filtered.map((entry, index) => (
                <li
                  key={entry.code}
                  id={`${listboxId}-${entry.code}`}
                  role="option"
                  aria-selected={entry.code === value}
                  className={
                    index === active ? "country-option active" : "country-option"
                  }
                  onMouseEnter={() => setActive(index)}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    choose(entry.code);
                  }}
                >
                  {entry.label}
                </li>
              ))
            ) : (
              <li className="country-empty">No countries found</li>
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

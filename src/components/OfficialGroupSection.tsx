"use client";

import { useState } from "react";
import type { OfficialGroup } from "@/core/types";
import { VISIBLE_LIMIT } from "@/core/groups";
import { OfficialCard } from "./OfficialCard";

export function OfficialGroupSection({ group }: { group: OfficialGroup }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? group.officials : group.officials.slice(0, VISIBLE_LIMIT);
  const hidden = group.officials.length - visible.length;

  return (
    <section className="group">
      <header className="group-head">
        <h2>{group.title}</h2>
        <p>{group.blurb}</p>
      </header>

      <div className="cards">
        {visible.map((official) => (
          <OfficialCard key={official.id} official={official} />
        ))}
      </div>

      {group.officials.length > VISIBLE_LIMIT ? (
        <button
          type="button"
          className="ghost"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
        >
          {expanded ? "Show fewer" : `Show all ${group.officials.length} (${hidden} more)`}
        </button>
      ) : null}
    </section>
  );
}

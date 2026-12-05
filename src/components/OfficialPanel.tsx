import type { OfficialGroup } from "@/core/types";
import { OfficialRow } from "./OfficialRow";

export function OfficialPanel({ group }: { group: OfficialGroup }) {
  const headingId = `panel-${group.id}`;

  return (
    <section className="panel" aria-labelledby={headingId}>
      <header className="panel-head" title={group.blurb}>
        <h2 id={headingId}>{group.title}</h2>
        <span className="panel-count">{group.officials.length}</span>
      </header>
      <ul className="panel-body">
        {group.officials.map((official) => (
          <OfficialRow key={official.id} official={official} />
        ))}
      </ul>
    </section>
  );
}

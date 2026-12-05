import type { Official } from "@/core/types";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function OfficialCard({ official }: { official: Official }) {
  const where =
    official.constituency ?? (official.scope === "at-large" ? "All of Denmark" : undefined);

  return (
    <article className="card">
      <div className="avatar" aria-hidden="true">
        {official.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={official.photoUrl}
            alt=""
            loading="lazy"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        ) : null}
        <span>{initials(official.name)}</span>
      </div>

      <div className="card-body">
        <h3>{official.name}</h3>
        <p className="role">{official.role}</p>
        {official.party ? <p className="party">{official.party}</p> : null}
        {where ? <p className="where">{where}</p> : null}

        <div className="card-links">
          {official.contact?.email ? (
            <a href={`mailto:${official.contact.email}`}>Email</a>
          ) : null}
          {official.sourceUrl ? (
            <a href={official.sourceUrl} target="_blank" rel="noreferrer">
              Verify
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}

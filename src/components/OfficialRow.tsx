import type { Official } from "@/core/types";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function Body({ official }: { official: Official }) {
  return (
    <>
      <span className="avatar" aria-hidden="true">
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
      </span>

      <span className="official-main">
        <span className="official-name">{official.name}</span>
        <span className="official-role">{official.role}</span>
        <span className="official-meta">
          {official.partyLogoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="party-logo" src={official.partyLogoUrl} alt="" loading="lazy" />
          ) : null}
          {official.party ? <span className="official-party">{official.party}</span> : null}
          {official.constituency ? (
            <span className="official-where">{official.constituency}</span>
          ) : null}
        </span>
      </span>
    </>
  );
}

export function OfficialRow({ official }: { official: Official }) {
  if (official.sourceUrl) {
    return (
      <li>
        <a
          className="official"
          href={official.sourceUrl}
          target="_blank"
          rel="noreferrer"
          title="Open source"
        >
          <Body official={official} />
        </a>
      </li>
    );
  }

  return (
    <li>
      <span className="official">
        <Body official={official} />
      </span>
    </li>
  );
}

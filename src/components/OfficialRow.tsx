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
      <span className="profile-avatar" aria-hidden="true">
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

      <span className="profile-name">{official.name}</span>
      <span className="profile-role">{official.role}</span>

      {official.party ? (
        <span className="profile-affiliation">
          {official.partyLogoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="party-logo" src={official.partyLogoUrl} alt="" loading="lazy" />
          ) : null}
          <span className="profile-party">{official.party}</span>
        </span>
      ) : null}

      {official.constituency ? (
        <span className="profile-where">{official.constituency}</span>
      ) : null}
    </>
  );
}

export function OfficialRow({ official }: { official: Official }) {
  if (official.sourceUrl) {
    return (
      <li className="profile-item">
        <a
          className="profile"
          href={official.sourceUrl}
          target="_blank"
          rel="noreferrer"
          title={`Open source for ${official.name}`}
        >
          <Body official={official} />
        </a>
      </li>
    );
  }

  return (
    <li className="profile-item">
      <span className="profile">
        <Body official={official} />
      </span>
    </li>
  );
}

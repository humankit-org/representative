import Link from "next/link";
import { notFound } from "next/navigation";
import { findOfficial } from "@/core/official";
import { getRecentVotes, getVotesLabel } from "@/core/votes";
import { votesAvailable } from "@/core/votes-config";
import type { VotePosition, VoteRecord } from "@/core/votes-config";

const POSITION_LABELS: Record<VotePosition, string> = {
  yes: "Yes",
  no: "No",
  abstain: "Abstain",
  obstruction: "Obstruction",
  absent: "Not recorded",
  unknown: "Unknown",
};

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function resultLabel(result: VoteRecord["result"]): string {
  if (result === "passed") return "Passed";
  if (result === "failed") return "Failed";
  if (result === "tied") return "Tied";
  return "Result unknown";
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default async function OfficialPage({
  params,
}: {
  params: Promise<{ country: string; officialId: string }>;
}) {
  const { country, officialId } = await params;
  const official = await findOfficial(country, decode(officialId));
  if (!official) notFound();

  let votes: VoteRecord[] = [];
  let votesError: string | null = null;
  let sourceLabel: string | null = null;
  if (votesAvailable(country)) {
    try {
      [votes, sourceLabel] = await Promise.all([
        getRecentVotes(country, official.id, 10),
        getVotesLabel(country),
      ]);
    } catch {
      votesError = "Voting records are temporarily unavailable. Try again later.";
    }
  }

  return (
    <main className="app app-official">
      <div className="official-page">
        <Link className="text-link" href="/">
          ← Back to search
        </Link>

        <header className="official-hero">
          <span className="official-avatar" aria-hidden="true">
            {official.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={official.photoUrl}
                alt=""
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            ) : null}
            <span>{initials(official.name)}</span>
          </span>

          <div>
            <p className="official-kicker">{official.role}</p>
            <h1>{official.name}</h1>
            <p className="official-meta">
              {[official.party, official.constituency].filter(Boolean).join(" · ")}
            </p>
            {official.sourceUrl ? (
              <a
                className="text-link"
                href={official.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Official source ↗
              </a>
            ) : null}
          </div>
        </header>

        <section className="votes-section" aria-labelledby="recent-votes">
          <h2 id="recent-votes">Recent votes</h2>
          {votesAvailable(country) ? (
            <p className="votes-note">
              Recorded votes in the {sourceLabel ?? "chamber"}, most recent first.
              &ldquo;Not recorded&rdquo; means the official does not appear in the
              yes or no lists; it is not necessarily an abstention.
            </p>
          ) : (
            <p className="votes-note">
              Voting records are not yet available for this country.
            </p>
          )}

          {votesError ? <p className="votes-error">{votesError}</p> : null}

          {!votesError && votes.length === 0 && votesAvailable(country) ? (
            <p className="votes-empty">No recent recorded votes were found.</p>
          ) : null}

          {votes.length > 0 ? (
            <ol className="vote-list">
              {votes.map((vote) => (
                <li className="vote-item" key={vote.id}>
                  <div>
                    <span className={`vote-position vote-position--${vote.position}`}>
                      {POSITION_LABELS[vote.position]}
                    </span>
                    <h3 className="vote-title">{vote.title}</h3>
                    <p className="vote-meta">
                      {formatDate(vote.date)}
                      {vote.ayes !== null && vote.noes !== null
                        ? ` · Ayes ${vote.ayes} · Noes ${vote.noes}`
                        : ""}
                      {" · "}
                      {resultLabel(vote.result)}
                    </p>
                  </div>
                  <a
                    className="vote-link"
                    href={vote.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Division ↗
                  </a>
                </li>
              ))}
            </ol>
          ) : null}
        </section>
      </div>
    </main>
  );
}

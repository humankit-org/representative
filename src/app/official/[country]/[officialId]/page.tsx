import Link from "next/link";
import { notFound } from "next/navigation";
import { AvatarImage } from "@/components/AvatarImage";
import { findOfficial } from "@/core/official";
import { getRecentVotes, getVotesLabel, getVotesNote } from "@/core/votes";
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
  searchParams,
}: {
  params: Promise<{ country: string; officialId: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const [{ country, officialId }, query] = await Promise.all([
    params,
    searchParams,
  ]);
  const from = Array.isArray(query.from) ? query.from[0] : query.from;
  const backHref =
    from && (from.startsWith("/list/") || from.startsWith("/?postcode="))
      ? from
      : "/";
  const backLabel =
    backHref === "/"
      ? "Back to search"
      : backHref.startsWith("/list/")
        ? "Back to representatives"
        : "Back to results";
  const official = await findOfficial(country, decode(officialId));
  if (!official) notFound();

  let votes: VoteRecord[] = [];
  let votesError: string | null = null;
  let sourceLabel: string | null = null;
  let votesNote: string | null = null;
  if (votesAvailable(country)) {
    try {
      [votes, sourceLabel, votesNote] = await Promise.all([
        getRecentVotes(country, official.id, 10),
        getVotesLabel(country),
        getVotesNote(country),
      ]);
    } catch {
      votesError =
        "Voting records are temporarily unavailable. Try again later.";
    }
  }

  return (
    <main className="app app-official">
      <div className="official-page">
        <Link className="text-link" href={backHref}>
          ← {backLabel}
        </Link>

        <header className="official-hero">
          <span className="official-avatar" aria-hidden="true">
            {official.photoUrl ? <AvatarImage src={official.photoUrl} /> : null}
            <span>{initials(official.name)}</span>
          </span>

          <div>
            <p className="official-kicker">{official.role}</p>
            <h1>{official.name}</h1>
            <p className="official-meta">
              {[official.party, official.constituency]
                .filter(Boolean)
                .join(" · ")}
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
              {
                //votesNote ??
                `Recorded votes in the ${sourceLabel ?? "chamber"}. "Not recorded" means the official does not appear in the yes or no lists, it is not necessarily an abstention.`
              }
            </p>
          ) : (
            <p className="votes-note">
              Voting records are not yet available for this country.
            </p>
          )}

          {/* {official.votesNote ? (
            <p className="votes-note votes-note--official">{official.votesNote}</p>
          ) : null} */}

          {votesError ? <p className="votes-error">{votesError}</p> : null}

          {!votesError && votes.length === 0 && votesAvailable(country) ? (
            <p className="votes-empty">No recent recorded votes were found.</p>
          ) : null}

          {votes.length > 0 ? (
            <ol className="vote-list">
              {votes.map((vote) => (
                <li className="vote-item" key={vote.id}>
                  <div>
                    <span
                      className={`vote-position vote-position--${vote.position}`}
                    >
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

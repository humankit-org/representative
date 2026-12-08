import Link from "next/link";
import { notFound } from "next/navigation";
import { getUnVotes, UN_VOTES } from "@/core/un-votes";
import type { UnVotePosition } from "@/core/un-votes";

const POSITION_LABELS: Record<UnVotePosition, string> = {
  yes: "Yes",
  no: "No",
  abstain: "Abstain",
  absent: "Not voting",
  unknown: "Unknown",
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default async function UnVotesPage({
  params,
}: {
  params: Promise<{ country: string }>;
}) {
  const { country } = await params;
  const data = getUnVotes(country.toLowerCase());
  if (!data) notFound();

  return (
    <main className="app app-official">
      <div className="official-page">
        <Link className="text-link" href="/">
          ← Back to search
        </Link>

        <header className="official-hero">
          <div>
            <p className="official-kicker">United Nations General Assembly</p>
            <h1>UN votes: {data.name}</h1>
            <p className="official-meta">
              These are member-state votes. The UN does not record votes by
              individual government officials.
            </p>
          </div>
        </header>

        <section className="votes-section" aria-labelledby="un-votes">
          <h2 id="un-votes">Recent recorded votes</h2>
          <p className="votes-note">
            How {data.name} voted on resolutions adopted by recorded vote. This is
            separate from the individual officials shown for the country.
          </p>

          <ol className="vote-list">
            {data.votes.map((vote) => (
              <li className="vote-item" key={vote.id}>
                <div>
                  <span className={`vote-position vote-position--${vote.vote}`}>
                    {POSITION_LABELS[vote.vote]}
                  </span>
                  <h3 className="vote-title">
                    {vote.resolution} — {vote.title}
                  </h3>
                  <p className="vote-meta">
                    {formatDate(vote.date)}
                    {vote.ayes !== null && vote.noes !== null
                      ? ` · Ayes ${vote.ayes} · Noes ${vote.noes}`
                      : ""}
                    {vote.abstentions !== null
                      ? ` · Abstentions ${vote.abstentions}`
                      : ""}
                  </p>
                </div>
                <a
                  className="vote-link"
                  href={vote.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  UN record ↗
                </a>
              </li>
            ))}
          </ol>

          <p className="votes-note">
            Source: {UN_VOTES.source}. Non-commercial use, with attribution.
          </p>
        </section>
      </div>
    </main>
  );
}

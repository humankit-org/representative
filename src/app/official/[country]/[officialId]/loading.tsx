export default function Loading() {
  return (
    <main className="app app-official">
      <div className="official-page">
        <span className="text-link loading-back">Loading representative…</span>

        <header className="official-hero">
          <span className="official-avatar loading-avatar" aria-hidden="true" />
          <div className="loading-hero-copy">
            <span className="loading-block loading-kicker" />
            <span className="loading-block loading-title" />
            <span className="loading-block loading-meta" />
          </div>
        </header>

        <section className="votes-section" aria-busy="true">
          <div
            className="loading-progress"
            role="progressbar"
            aria-label="Loading voting records"
          />
          <h2>Recent votes</h2>
          <p className="votes-note">Loading voting records…</p>

          <div className="loading-vote-list">
            {Array.from({ length: 5 }).map((_, index) => (
              <div className="loading-vote" key={index}>
                <span className="loading-block loading-pill" />
                <span className="loading-block loading-line" />
                <span className="loading-block loading-line loading-line--short" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

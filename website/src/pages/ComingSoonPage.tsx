const COPY: Record<string, { title: string; text: string; when: string }> = {
  characters: { title: 'Characters', text: 'The character directory — Aaron, Aerin, Kael, Nyra and any characters you add later, with portraits, descriptions and editable abilities.', when: 'Milestone 3' },
  progress: { title: 'Progress', text: 'Your saved journey: completed levels, current level, unlocked regions and region completion — calculated from saved player data.', when: 'Milestone 2' },
  lore: { title: 'Lore', text: 'The story of the Chronari and the Chrono Engine, as it is written.', when: 'a later milestone' },
  archives: { title: 'Archives', text: 'Memory fragments, relics and data logs found in the game.', when: 'a later milestone' },
};

export function ComingSoonPage({ page }: { page: string }) {
  const c = COPY[page] ?? { title: page, text: '', when: 'a later milestone' };
  return (
    <main className="page">
      <section className="soon frame" data-soon={page}>
        <h1 className="page-title">{c.title}</h1>
        <p className="soon-tag">Coming soon — {c.when}</p>
        <p>{c.text}</p>
        <p className="muted">This section isn't built yet. Nothing here is pretending to work.</p>
        <a className="cta" href="#/">Back to the Lobby</a>
      </section>
    </main>
  );
}

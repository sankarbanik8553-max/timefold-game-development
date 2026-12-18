import type { CharacterRecord } from '../../characters/CharacterData';

export function CharacterStory({ c }: { c: CharacterRecord }) {
  return (
    <div className="story" data-testid="story">
      {c.biography.map((p, i) => <p key={i}>{p}</p>)}
      <h4>Joining the party</h4>
      <p>{c.recruitmentStory}</p>
      {c.devStatus === 'designed' && <p className="muted small">Biography written for this site; editable until the story design is final.</p>}
    </div>
  );
}

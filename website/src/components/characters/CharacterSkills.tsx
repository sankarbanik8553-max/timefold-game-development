import type { CharacterRecord } from '../../characters/CharacterData';

export function CharacterSkills({ c }: { c: CharacterRecord }) {
  return (
    <ul className="skills" data-testid="skills">
      {c.abilities.map((a) => (
        <li key={a.id} className="skill">
          <span className="skill-gem"><img src={a.icon} alt="" width={44} height={44} /></span>
          <div><h4>{a.name}</h4><p>{a.description}</p></div>
        </li>
      ))}
    </ul>
  );
}

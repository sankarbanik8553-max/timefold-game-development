import type { CharacterRecord } from '../../characters/CharacterData';

export function CharacterSkills({ c }: { c: CharacterRecord }) {
  return (
    <ul className="skills" data-testid="skills">
      {c.abilities.map((a) => (
        <li key={a.id} className="skill">
          <img src={a.icon} alt="" width={52} height={52} />
          <div><h4>{a.name}</h4><p>{a.description}</p></div>
        </li>
      ))}
    </ul>
  );
}

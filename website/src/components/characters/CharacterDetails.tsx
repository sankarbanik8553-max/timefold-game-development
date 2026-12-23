import { useState, type ReactNode } from 'react';
import type { CharacterRecord } from '../../characters/CharacterData';
import type { PlayerCharacterState } from '../../characters/CharacterUnlockSystem';
import { TierBadge, Ruby } from './TierBadge';
import { CharacterSkills } from './CharacterSkills';
import { CharacterStory } from './CharacterStory';
import { CharacterVoiceLines } from './CharacterVoiceLines';
import { CharacterRecruitment } from './CharacterRecruitment';
import { play } from '../../services/audio/sfx';

const TABS = ['Overview', 'Skills', 'Story', 'Voice Lines'] as const;
/** Recruitment has its own tab only where the screen is short; elsewhere it stays below the tabs. */
const RECRUIT = 'Recruit';
type Tab = (typeof TABS)[number] | string;

/** `extra` adds one more tab (the lobby adds Animations, played on the character in the 3D scene). */
export function CharacterDetails({ c, state, extra }: { c: CharacterRecord; state: PlayerCharacterState; extra?: { label: string; content: ReactNode } }) {
  const [tab, setTab] = useState<Tab>('Overview');
  const r = c.recruitment;
  const cost = r.kind === 'ruby' ? <Ruby n={`${r.cost} ${r.cost === 1 ? 'Ruby' : 'Rubies'}`} /> : r.kind === 'start' ? 'Starting character' : `Free · Level ${r.level}`;
  return (
    <section className="panel frame details" data-now={tab} style={{ ['--accent' as string]: c.accent }} aria-label={`${c.name} details`} data-testid="details">
      <header className="det-head">
        <img className="det-portrait" src={c.portrait} alt="" width={84} height={84} />
        <div>
          <h2>{c.name}</h2>
          <p className="det-title">{c.title}</p>
          <div className="det-badges"><TierBadge tier={c.tier} /><span className="cost-badge">{cost}</span></div>
        </div>
      </header>
      <div className="rule" aria-hidden="true" />
      <div className="tabs" role="tablist" aria-label="Character information">
        {[...TABS, ...(extra ? [extra.label] : [RECRUIT])].map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} data-tab={t}
            onClick={() => { play('tap'); setTab(t); }}>{t}</button>
        ))}
      </div>
      <div className="tab-body" role="tabpanel" aria-label={tab}>
        {tab === 'Overview' && (
          <div data-testid="overview">
            <p className="desc">{c.overview}</p>
            <dl className="det-facts">
              <div><dt>Element</dt><dd>{c.element}</dd></div>
              <div><dt>Role</dt><dd>{c.role}</dd></div>
              <div><dt>Tier</dt><dd>{c.tier === 'story' ? 'Story companion' : <TierBadge tier={c.tier} small />}</dd></div>
              <div><dt>Recruitment</dt><dd>{r.kind === 'ruby' ? `${r.cost} ${r.cost === 1 ? 'Ruby' : 'Rubies'} (from Level 12)` : r.kind === 'start' ? 'From the start' : `Story, Level ${r.level}${r.provisional ? ' (proposed)' : ''}`}</dd></div>
              <div><dt>In the game</dt><dd>{c.devStatus === 'inGame' ? 'Playable in the current build' : 'Designed — not in the game yet'}</dd></div>
            </dl>
            <div className="ov-skills"><h4 className="mini-h">Core skills</h4><CharacterSkills c={c} /></div>
          </div>
        )}
        {tab === 'Skills' && <CharacterSkills c={c} />}
        {tab === 'Story' && <CharacterStory c={c} />}
        {tab === 'Voice Lines' && <CharacterVoiceLines c={c} />}
        {extra && tab === extra.label && extra.content}
      </div>
      <CharacterRecruitment c={c} state={state} />
    </section>
  );
}

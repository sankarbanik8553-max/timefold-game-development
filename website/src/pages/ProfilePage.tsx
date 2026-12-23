import { useEffect, useState } from 'react';
import { CHARACTERS, characterById } from '../characters/CharacterRegistry';
import { isOwned, stateFromSave } from '../characters/CharacterUnlockSystem';
import { RUBY_INTRO_LEVEL } from '../characters/CharacterData';
import { REGIONS } from '../data/regions';
import { BADGES } from '../data/badges';
import { MISSIONS, rank, starCount } from '../data/missions';
import { useGameSave } from '../services/game/useGameSave';
import { journey, NAME_MAX, saveProfile, useProfile } from '../services/profile/profile';
import { ArtIcon, CloseIcon, LockIcon } from '../components/navigation/icons';
import { navigate } from '../utils/router';
import { play } from '../services/audio/sfx';

/** The player's card, progress, party and badges. All numbers come from the game's save on this device. */
export function ProfilePage() {
  const { view } = useGameSave();
  const profile = useProfile();
  const [name, setName] = useState(profile.name);
  const [status, setStatus] = useState('');
  useEffect(() => setName(profile.name), [profile.name]);

  const party = CHARACTERS.filter((c) => isOwned(c, stateFromSave(view)));
  const avatar = party.find((c) => c.id === profile.avatar) ?? characterById('aaron')!;
  const j = journey(view);
  const stars = starCount(view.records);
  const chaptersDone = REGIONS.filter((r) => {
    for (let n = r.firstLevel; n <= r.lastLevel; n++) if (!view.completedLevels.includes(n)) return false;
    return true;
  }).length;

  const store = (patch: Parameters<typeof saveProfile>[0]) => {
    play('tap');
    setStatus(saveProfile(patch) ? 'Saved on this device.' : 'This browser is blocking storage, so it lasts for this visit only.');
  };

  return (
    <main className="page profile-page" data-testid="profile">
      <div className="pf-head">
        <h1 className="page-title">Profile</h1>
        <button type="button" className="lp-close" aria-label="Close profile, back to the lobby" data-testid="profile-close"
          onClick={() => { play('tap'); navigate({ page: 'lobby' }); }}><CloseIcon /></button>
      </div>

      <div className="pf-grid">
        <section className="set-group frame pf-card" aria-label="Player card">
          <img className="pf-avatar" src={avatar.portrait} alt={`Your picture: ${avatar.name}`} width={320} height={320} />
          <form className="pf-name" onSubmit={(e) => { e.preventDefault(); store({ name }); }}>
            <label htmlFor="pf-name">Name</label>
            <div>
              <input id="pf-name" value={name} maxLength={NAME_MAX} autoComplete="off" spellCheck={false}
                onChange={(e) => { setName(e.target.value); setStatus(''); }} />
              <button type="submit" className="lp-btn" disabled={name.trim() === profile.name}>Save</button>
            </div>
          </form>
          <p className="set-status" role="status" data-testid="profile-status">{status}</p>
          {party.length > 1 && (
            <div className="pf-pick" role="group" aria-label="Choose your picture">
              {party.map((c) => (
                <button key={c.id} type="button" aria-pressed={c.id === avatar.id} aria-label={c.name} data-avatar={c.id}
                  onClick={() => store({ avatar: c.id })}><img src={c.portrait} alt="" width={48} height={48} /></button>
              ))}
            </div>
          )}
        </section>

        <section className="set-group frame" aria-labelledby="pf-journey">
          <h2 id="pf-journey">Journey</h2>
          <div className="stat"><span>Rank</span><strong data-testid="pf-rank">{rank(stars).name}</strong></div>
          <div className="stat"><span><ArtIcon name="star" size={20} /> Stars</span><strong>{stars} of {j.built * MISSIONS.length}</strong></div>
          <div className="stat"><span>Levels completed</span><strong data-testid="pf-levels">{j.done} of {j.built}</strong></div>
          <div className="bar"><i style={{ width: `${(j.done / j.built) * 100}%` }} /></div>
          <div className="stat"><span>Chapters completed</span><strong>{chaptersDone} of {REGIONS.length}</strong></div>
          <div className="stat"><span>Party</span><strong>{party.map((c) => c.name).join(', ')}</strong></div>
          <div className="stat"><span><ArtIcon name="shard" size={20} /> Time Shards</span><strong>{view.timeShards}</strong></div>
          <div className="stat"><span><ArtIcon name="discoveries" size={20} /> Discoveries</span><strong>{view.discoveries}</strong></div>
          <div className="stat muted" data-testid="ruby-badge"><span>Rubies</span><strong><LockIcon /> From Level {RUBY_INTRO_LEVEL}</strong></div>
        </section>

        <section className="set-group frame pf-badges" aria-labelledby="pf-badges">
          <h2 id="pf-badges">Badges</h2>
          <ul>
            {BADGES.map((b) => {
              const got = view.achievements.includes(b.id);
              return (
                <li key={b.id} className={got ? 'got' : ''} data-badge={b.id}>
                  <ArtIcon name={`badge-${b.id}`} size={44} />
                  <span><strong>{b.name}</strong><small>{got ? b.text : 'Not earned yet'}</small></span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <p className="muted small">Your name, picture and progress stay on this device only. There is no account, and nothing is sent anywhere.</p>
    </main>
  );
}

import { useEffect, useState } from 'react';
import { play, setSound, soundOn, onSoundChange } from '../../services/audio/sfx';
import { ArtIcon } from './icons';
import { fullscreenSupported, isFullscreen, onFullscreenChange, toggleFullscreen } from '../../services/display/fullscreen';

/** Full screen (where the browser has it) and sound: used by the page header and by the lobby's top bar. */
export function SystemButtons() {
  const [sound, setSoundState] = useState(soundOn());
  useEffect(() => onSoundChange(setSoundState), []);
  const [full, setFull] = useState(isFullscreen());
  useEffect(() => onFullscreenChange(setFull), []);
  return (
    <>
      {fullscreenSupported() && (
        <button
          type="button"
          className="sound-toggle fs-toggle"
          data-testid="fullscreen-toggle"
          aria-pressed={full}
          aria-label={full ? 'Leave full screen' : 'Full screen'}
          title={full ? 'Leave full screen' : 'Full screen'}
          onClick={() => { play('tap'); void toggleFullscreen(); }}
        >
          <ArtIcon name="fullscreen" />
        </button>
      )}
      <button
        type="button"
        className="sound-toggle"
        data-testid="sound-toggle"
        aria-pressed={sound}
        aria-label={sound ? 'Sound on — turn off' : 'Sound off — turn on'}
        onClick={() => { setSound(!sound); if (!sound) setTimeout(() => play('tap'), 0); }}
      >
        <ArtIcon name={sound ? 'sound-on' : 'sound-off'} />
      </button>
    </>
  );
}

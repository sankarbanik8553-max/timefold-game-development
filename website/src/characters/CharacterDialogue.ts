/**
 * Dialogue scripts for the five Ruby / Pathfinder characters, one line per voice category
 * (two for "Ability activation": one per skill). Written for this project from each character's
 * abilities and story; voiced with ElevenLabs (see docs/ELEVENLABS_VOICE_GUIDE.md).
 * Audio lives at public/audio/characters/<id>/<id>_<key>.mp3.
 */
import type { VoiceCategory } from './CharacterData';

export interface DialogueLine {
  /** File key: audio/characters/<id>/<id>_<key>.mp3 */
  key: string;
  category: VoiceCategory;
  text: string;
}

const L = (key: string, category: VoiceCategory, text: string): DialogueLine => ({ key, category, text });

export const DIALOGUE: Record<string, DialogueLine[]> = {
  solaris: [
    L('intro', 'First introduction', 'I am Solaris. Where the Fracture left only darkness, I bring the light back — and light always remembers the way.'),
    L('select', 'Character selection', 'The light is ready. Lead on.'),
    L('confirm', 'Character confirmation', 'Then let us shine. Stay close to me.'),
    L('reject', 'Character rejection', 'Another path, then. The light will wait for you.'),
    L('level_start', 'Level start', 'Every shadow here is hiding something. Let us find out what.'),
    L('puzzle_found', 'Puzzle discovery', 'This mechanism was built to drink the light. Watch.'),
    L('puzzle_done', 'Puzzle completion', 'Precise. The Chronari would have approved.'),
    L('treasure', 'Hidden treasure discovery', 'Something glints where no light should reach. A hidden treasure.'),
    L('ruby', 'Ruby discovery', 'A Ruby. Chronari fire, frozen in crystal. Keep it safe.'),
    L('ability_1', 'Ability activation', 'Radiant Burst! Clear the way!'),
    L('ability_2', 'Ability activation', 'Light Dominion. Stand on what I build.'),
    L('switch', 'Character switching', 'I have this, Aaron. Step into my light.'),
    L('story', 'Story events', 'The Keeper wants one fixed timeline, one endless noon. But light was never meant to stand still.'),
    L('idle', 'Idle remarks', 'Even the stars here flicker out of time. Beautiful, in a broken way.'),
    L('level_done', 'Level completion', 'The way is lit. On to the next.'),
  ],
  vexa: [
    L('intro', 'First introduction', "Vexa. I walk where the light forgets to look. You won't hear me coming. That's rather the point."),
    L('select', 'Character selection', 'The shadows are listening.'),
    L('confirm', 'Character confirmation', 'Quietly, then. Follow my lead.'),
    L('reject', 'Character rejection', 'Hm. Another time.'),
    L('level_start', 'Level start', 'Too much light in here. But the corners are mine.'),
    L('puzzle_found', 'Puzzle discovery', 'This lock moves too fast for you. Not for me.'),
    L('puzzle_done', 'Puzzle completion', 'Done. No one even noticed.'),
    L('treasure', 'Hidden treasure discovery', 'Someone hid this in the dark. Careless of them.'),
    L('ruby', 'Ruby discovery', 'A Ruby. Even in the shadows, it burns.'),
    L('ability_1', 'Ability activation', 'Shadow Step.'),
    L('ability_2', 'Ability activation', 'Umbral Bind. Hold still.'),
    L('switch', 'Character switching', "I'll take it from here. Stay out of sight."),
    L('story', 'Story events', "Some shadows came loose in the Fracture. I've been sewing them back ever since."),
    L('idle', 'Idle remarks', 'Quiet. I like it when the world holds its breath.'),
    L('level_done', 'Level completion', "We're through. Leave no trace."),
  ],
  orion: [
    L('intro', 'First introduction', "Orion, Storm Caller! If something needs a spark, a jump, or a really big bolt of lightning, I'm your guy."),
    L('select', 'Character selection', "Storm's rolling in!"),
    L('confirm', 'Character confirmation', "Yes! Let's make some thunder!"),
    L('reject', 'Character rejection', 'Aw, really? Fine. Next storm, then.'),
    L('level_start', 'Level start', 'Feel that charge in the air? This is going to be fun.'),
    L('puzzle_found', 'Puzzle discovery', "That conductor's dead. Nothing a little lightning can't fix."),
    L('puzzle_done', 'Puzzle completion', 'Ha! Powered up and good to go!'),
    L('treasure', 'Hidden treasure discovery', "Whoa, hold on. There's treasure up there! Race you!"),
    L('ruby', 'Ruby discovery', "A Ruby! It's practically crackling!"),
    L('ability_1', 'Ability activation', 'Tempest Strike!'),
    L('ability_2', 'Ability activation', 'Stormstride! Catch me if you can!'),
    L('switch', 'Character switching', 'My turn! Hang on to something.'),
    L('story', 'Story events', 'The Chronari ran whole cities on storms. I grew up climbing their towers. I know exactly what they were for.'),
    L('idle', 'Idle remarks', "Is it just me, or is it way too quiet? I miss the thunder."),
    L('level_done', 'Level completion', "Another one done! Where's the next storm?"),
  ],
  lyra: [
    L('intro', 'First introduction', "I'm Lyra. The past still speaks in places like this. Most people just never stop to listen. I do."),
    L('select', 'Character selection', 'Let me look a little closer.'),
    L('confirm', 'Character confirmation', "Of course. I'll read the echoes for you."),
    L('reject', 'Character rejection', "That's alright. I'll keep watching from here."),
    L('level_start', 'Level start', 'So many echoes in this place. Someone lived here, once.'),
    L('puzzle_found', 'Puzzle discovery', 'Wait. This was moved. Recently... or three hundred years ago.'),
    L('puzzle_done', 'Puzzle completion', 'There. It remembered exactly how it used to be.'),
    L('treasure', 'Hidden treasure discovery', "There's something hidden here. I can see the echo of the hands that placed it."),
    L('ruby', 'Ruby discovery', "A Ruby. It's humming with old memories."),
    L('ability_1', 'Ability activation', 'Echo Vision. Show me what was here.'),
    L('ability_2', 'Ability activation', 'Memory Link. Remember.'),
    L('switch', 'Character switching', "Let me try. I think I've seen this before, in the echoes."),
    L('story', 'Story events', 'The Chronari wrote everything down. Everything, except why the Engine broke.'),
    L('idle', 'Idle remarks', 'Did you hear that? No... just an echo of someone laughing, long ago.'),
    L('level_done', 'Level completion', "We did it. I'll remember this one."),
  ],
  darius: [
    L('intro', 'First introduction', "Name's Darius. I've mapped more of these floating rocks than anyone alive, and fallen off most of them."),
    L('select', 'Character selection', "Ready when you are. Got my rope."),
    L('confirm', 'Character confirmation', "Right! Let's find the way across."),
    L('reject', 'Character rejection', "No worries. I'll scout ahead anyway."),
    L('level_start', 'Level start', 'Alright. Ledges on the left, wind from the east. We can do this.'),
    L('puzzle_found', 'Puzzle discovery', "See those scratches? Somebody climbed here before. That's our route."),
    L('puzzle_done', 'Puzzle completion', 'Solid. Nice work, team.'),
    L('treasure', 'Hidden treasure discovery', "Hold on, loose stone. Bet there's something behind it. There it is!"),
    L('ruby', 'Ruby discovery', "Now that's a Ruby. Worth the climb."),
    L('ability_1', 'Ability activation', "Terrain Scan. Let's see what we're working with."),
    L('ability_2', 'Ability activation', 'Field Support! Bridge is up. Go, go!'),
    L('switch', 'Character switching', 'Swap me in. I know a shortcut.'),
    L('story', 'Story events', "Every map I draw changes when the Fracture shifts. If the Keeper wins, they'll never change again. Somehow, that's worse."),
    L('idle', 'Idle remarks', "Should've brought a snack. Always bring a snack."),
    L('level_done', 'Level completion', "That's another island on the map. Onward!"),
  ],
};

export const dialogueFor = (id: string): DialogueLine[] => DIALOGUE[id] ?? [];
export const audioSrc = (id: string, key: string) => `audio/characters/${id}/${id}_${key}.mp3`;
/** Lines played from the profile: the introduction first, then a random one of these. */
export const PROFILE_KEYS = ['intro', 'select', 'story', 'idle', 'ability_1', 'ability_2'];

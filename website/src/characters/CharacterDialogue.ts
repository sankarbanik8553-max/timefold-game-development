/**
 * What each hero says when tapped, in the order they say it: who they are, their power, their story.
 * Short on purpose (nine words at most). Written for this project from each hero's own skills and
 * story, voiced with ElevenLabs (docs/ELEVENLABS_VOICE_GUIDE.md).
 * Audio: public/audio/characters/<id>/<id>_<key>.mp3.
 */
export type LineKey = 'intro' | 'ability_1' | 'ability_2' | 'story' | 'idle' | 'select';

export interface DialogueLine { key: LineKey; text: string }

const L = (key: LineKey, text: string): DialogueLine => ({ key, text });

export const DIALOGUE: Record<string, DialogueLine[]> = {
  aaron: [
    L('intro', "I'm Aaron. Time broke. I didn't."),
    L('ability_1', 'Time Shift! The past opens the way.'),
    L('story', 'One light in the forest changed everything.'),
    L('ability_2', 'Echo Sight. Show me what was.'),
    L('idle', 'Two worlds. One step apart.'),
    L('select', 'Every second counts.'),
  ],
  aerin: [
    L('intro', "I'm Aerin. My grove refused to die."),
    L('ability_1', 'Wake, little seed. Build our bridge.'),
    L('story', 'I kept this forest alive. Alone.'),
    L('idle', 'Roots remember what people forget.'),
    L('select', 'Let the wild lead us.'),
  ],
  kael: [
    L('intro', 'I am Kael. Time forgot me.'),
    L('ability_1', 'Be still. This moment is mine.'),
    L('story', 'They sealed me away. Time set me free.'),
    L('idle', 'Time waits for no one. Except me.'),
    L('select', 'Stay close. Time slips here.'),
  ],
  nyra: [
    L('intro', "Nyra. If it's broken, it's mine."),
    L('ability_1', 'One spark. Full power!'),
    L('story', 'Every machine has a secret. I find it.'),
    L('idle', 'Even the Chrono Engine can be fixed.'),
    L('select', 'Give me one minute. And a wrench.'),
  ],
  solaris: [
    L('intro', 'I am Solaris. Darkness ends here.'),
    L('ability_1', 'Radiant Burst! Burn the dark away!'),
    L('story', 'A thousand broken beams. I will gather them all.'),
    L('ability_2', 'Light Dominion. Stand on my light.'),
    L('idle', 'What is lit is never lost.'),
    L('select', 'Walk in the light.'),
  ],
  vexa: [
    L('intro', "Vexa. You'll never hear me coming."),
    L('ability_1', 'Shadow Step. Already gone.'),
    L('story', 'The shadows broke loose. I bind them back.'),
    L('ability_2', 'Umbral Bind. Hold still.'),
    L('idle', 'I trust few. I leave no one.'),
    L('select', 'The dark is on our side.'),
  ],
  orion: [
    L('intro', 'Orion! I bring the storm!'),
    L('ability_1', 'Tempest Strike! Light it up!'),
    L('story', 'I grew up climbing lightning towers!'),
    L('ability_2', 'Stormstride! Catch me if you can!'),
    L('idle', "Too quiet. Where's my thunder?"),
    L('select', 'Jump first. Land later!'),
  ],
  lyra: [
    L('intro', "I'm Lyra. The past speaks to me."),
    L('ability_1', 'Echo Vision. Nothing stays hidden.'),
    L('story', "Everyone walked past it. I didn't."),
    L('ability_2', 'Memory Link. Remember.'),
    L('idle', 'Listen. The past is whispering.'),
    L('select', 'No secret stays buried.'),
  ],
  darius: [
    L('intro', 'Darius. I know the way.'),
    L('ability_1', 'Terrain Scan. Found our path.'),
    L('story', 'I mapped this broken world. Fall by fall.'),
    L('ability_2', 'Field Support! Bridge is up. Go!'),
    L('idle', 'No road? We build one.'),
    L('select', "Rope's ready. So am I."),
  ],
};

export const dialogueFor = (id: string): DialogueLine[] => DIALOGUE[id] ?? [];
export const audioSrc = (id: string, key: string) => `audio/characters/${id}/${id}_${key}.mp3`;
/** Naming themselves or their power, a hero shows it; the other lines get a talking gesture. */
export const moveFor = (key: LineKey): 'power' | 'talk' => (key === 'intro' || key.startsWith('ability') ? 'power' : 'talk');

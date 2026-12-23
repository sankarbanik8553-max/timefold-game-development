import { useEffect } from 'react';
import { NavBar } from './components/navigation/NavBar';
import { MiniMap } from './components/navigation/MiniMap';
import { MapPage } from './pages/MapPage';
import { ChaptersPage } from './pages/ChaptersPage';
import { ComingSoonPage } from './pages/ComingSoonPage';
import { SettingsPage } from './pages/SettingsPage';
import { MissionsPage } from './pages/MissionsPage';
import { ProfilePage } from './pages/ProfilePage';
import { finishBoot } from './services/boot/bootScreen';
import { LobbyPage } from './pages/LobbyPage';
import { CharacterScreen } from './components/characters/CharacterScreen';
import { useRoute } from './utils/router';
import { resumeAfterGesture } from './services/audio/sfx';
import { setMusicVolume } from './services/audio/lobbyMusic';
import { readGameSave } from './services/game/gameSave';

export function App() {
  const route = useRoute();
  useEffect(() => {
    const once = () => { resumeAfterGesture(); window.removeEventListener('pointerdown', once); };
    window.addEventListener('pointerdown', once);
    void readGameSave().then((v) => setMusicVolume(v.settings.musicVolume));
    return () => window.removeEventListener('pointerdown', once);
  }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [route.page]);
  // The opening screen belongs to the lobby; a link straight to another page shows that page.
  useEffect(() => { if (route.page !== 'lobby') finishBoot(); }, [route.page]);
  return (
    <div className={`app${route.page === 'lobby' ? ' is-lobby' : ''}`}>
      <div className="sky" aria-hidden="true" />
      {route.page !== 'lobby' && <NavBar route={route} />}
      {route.page === 'lobby' && <LobbyPage />}
      {route.page === 'map' && <MapPage region={route.region} level={route.level} />}
      {route.page === 'chapters' && <ChaptersPage />}
      {route.page === 'settings' && <SettingsPage />}
      {route.page === 'profile' && <ProfilePage />}
      {route.page === 'missions' && <MissionsPage />}
      {route.page === 'characters' && <CharacterScreen id={route.id} />}
      {(route.page === 'progress' || route.page === 'lore' || route.page === 'archives') && <ComingSoonPage page={route.page} />}
      {route.page !== 'lobby' && route.page !== 'profile' && route.page !== 'missions' && <MiniMap route={route} />}
      {route.page !== 'lobby' && <footer className="foot">TIMEFOLD website · Map art, portraits, icons and voices by ElevenLabs, 3D characters by Meshy (AI-generated) · Progress comes from the game's save in this browser</footer>}
    </div>
  );
}

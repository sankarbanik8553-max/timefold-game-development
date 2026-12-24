/** Which of the player's heroes stands in the lobby. Kept on this device. */
const KEY = 'timefold:lobby-hero';

export const lobbyHero = (): string => { try { return localStorage.getItem(KEY) ?? 'aaron'; } catch { return 'aaron'; } };
export const setLobbyHero = (id: string): void => { try { localStorage.setItem(KEY, id); } catch { /* storage blocked: this visit only */ } };

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { bindAndroidBack, isNativeApp } from './services/display/native';
import { bindPageScale } from './services/display/scale';
import { bindReturn, prepareTitle, setBoot, STAGE, startTips } from './services/boot/bootScreen';
import './styles/global.css';
import './styles/characters.css';
import './styles/lobby.css';

if (isNativeApp()) document.documentElement.classList.add('native-app');
bindAndroidBack();
bindPageScale();
(window as unknown as { __bootAlive?: boolean }).__bootAlive = true;
bindReturn();
startTips();
prepareTitle();
setBoot(STAGE.script, 'Starting');
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

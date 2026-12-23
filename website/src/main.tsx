import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { bindAndroidBack, isNativeApp } from './services/display/native';
import './styles/global.css';
import './styles/characters.css';
import './styles/lobby.css';

if (isNativeApp()) document.documentElement.classList.add('native-app');
bindAndroidBack();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

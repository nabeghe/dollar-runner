import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/700.css';
import '@fontsource/vazirmatn/800.css';
import '@fontsource/vazirmatn/900.css';
import './styles/main.css';

import { GameEngine } from './game/GameEngine';
import { UIManager } from './ui/UIManager';

const canvasHost = document.getElementById('canvas-host')!;
const uiRoot = document.getElementById('ui-root')!;

const ui = new UIManager(uiRoot, canvasHost);
const engine = new GameEngine(
  canvasHost,
  (snap) => ui.updateHud(snap),
  (text, color) => ui.showPopup(text, color)
);
ui.attachEngine(engine);

// Disable browser context menu (right-click) across the game page
window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

// Expose for debugging/testing in DevTools console
(window as unknown as { __DOLLAR_GAME__: GameEngine }).__DOLLAR_GAME__ = engine;

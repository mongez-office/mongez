import { initTheme, initKeyboardSafety } from './ui/core.js';
import { initNav, home } from './nav.js';
import { Capacitor } from '@capacitor/core';

initTheme(); initKeyboardSafety(); initNav();
if (!window.__nohome) home();
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !Capacitor.isNativePlatform()) navigator.serviceWorker.register('sw.js').catch(() => {});

import { useEffect, useState } from 'react';

/** True when running inside the Tauri shell (vs. a plain browser during dev). */
export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/**
 * Whether the app is actually on screen.
 *
 * WebView2 keeps `document.visibilityState === 'visible'` when the Tauri
 * window is minimised (measured: rendering continued at full rate, ~75% GPU),
 * so in the desktop shell we also track the native minimised state.
 */
export function useAppVisible(): boolean {
  const [docVisible, setDocVisible] = useState(() => !document.hidden);
  const [minimized, setMinimized] = useState(false);

  useEffect(() => {
    const onChange = () => setDocVisible(!document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  useEffect(() => {
    if (!isTauri()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void import('@tauri-apps/api/window').then(async ({ getCurrentWindow }) => {
      const win = getCurrentWindow();
      const check = () => win.isMinimized().then((m) => !disposed && setMinimized(m));
      // Minimise/restore both arrive as resize events on Windows.
      const off = await win.onResized(() => void check());
      if (disposed) off();
      else unlisten = off;
      void check();
    });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  // The live wallpaper is never minimised; the host reports when another window covers the desktop.
  const [desktopVisible, setDesktopVisible] = useState(true);
  useEffect(() => {
    if (!isTauri()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void Promise.all([import('@tauri-apps/api/core'), import('@tauri-apps/api/event'), import('@tauri-apps/api/window')]).then(
      async ([{ invoke }, { listen }, { getCurrentWindow }]) => {
        if (getCurrentWindow().label !== 'wallpaper') return;
        let heard = false;
        const off = await listen<boolean>('wallpaper-visibility', (e) => {
          heard = true;
          if (!disposed) setDesktopVisible(e.payload);
        });
        if (disposed) off();
        else unlisten = off;
        // Only for a page that loaded after the last change; an event is always newer than this reply.
        const shown = await invoke<boolean>('wallpaper_desktop_visible');
        if (!disposed && !heard) setDesktopVisible(shown);
      },
    );
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  return docVisible && !minimized && desktopVisible;
}

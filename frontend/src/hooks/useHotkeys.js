import { useEffect } from 'react';

export function useHotkey(combo, callback, deps = []) {
  useEffect(() => {
    const handler = (e) => {
      const wantMod = combo.mod;
      const isMod = e.metaKey || e.ctrlKey;
      if (wantMod && !isMod) return;
      if (combo.shift && !e.shiftKey) return;
      if (e.key.toLowerCase() !== combo.key.toLowerCase()) return;
      e.preventDefault();
      callback(e);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, deps);
}

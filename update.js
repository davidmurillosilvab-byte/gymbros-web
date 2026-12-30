// Actualizaciones de la app de Android. Se descargan en silencio y se ponen al abrir, nunca en mitad de una carrera o un entreno.
// Si la versión nueva no logra abrir, el celular vuelve solo a la anterior y no la intenta otra vez.
const UPDATE = (() => {
  const X = self.capacitorExports, C = X?.Capacitor || self.Capacitor, KEY = 'actualizacion', V = self.VERSION || '0';
  let on = false; try { on = !!C?.isNativePlatform?.() && C.getPlatform() === 'android' && C.isPluginAvailable('CapacitorUpdater'); } catch { }
  const U = on ? (X?.registerPlugin || C.registerPlugin)('CapacitorUpdater') : null;
  let st = {}, busy = false, last = 0; try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
  const keep = x => { st = { ...st, ...x }; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { } };
  const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), ms))]);
  const older = (a, b) => { const p = s => String(s).split('.').map(n => parseInt(n) || 0), x = p(a), y = p(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); return false; };
  // Antes de dibujar nada: si hay una versión descargada, se pone. `tried` recuerda cuál, por si no llega a abrir.
  async function boot(hold) {
    if (!U) return; const r = st.ready; if (!r) return; if (r.v <= V || r.v === st.tried) return keep({ ready: null }); if (hold) return;
    keep({ ready: null, tried: r.v }); try { await soon(U.set({ id: r.id }), 6000); await new Promise(ok => setTimeout(ok, 4000)); } catch { }
  }
  const alive = () => { if (U) U.notifyAppReady().catch(() => { }); }; // la app abrió bien: esta versión se queda
  async function check(tell) {
    if (!U || busy || !navigator.onLine || Date.now() - last < 3600000) return; busy = true; last = Date.now();
    try {
      const j = await (await fetch(self.OTA + '?t=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(12000) })).json();
      if (!/^\d{12}$/.test(j.v) || j.v <= V || j.v === st.tried || !/^https:\/\/github\.com\/davidmurillosilvab-byte\//.test(j.url) || !/^[0-9a-f]{64}$/.test(j.sum)) return;
      if (st.ready?.v === j.v) return tell('lista');
      if (older((await U.current()).native, j.min)) { if (st.asked !== j.min) { keep({ asked: j.min }); tell('apk'); } return; }
      const b = await U.download({ url: j.url, version: j.v, checksum: j.sum }); keep({ ready: { v: j.v, id: b.id } }); tell('lista');
    } catch { last = Date.now() - 3000000; } finally { busy = false; }
  }
  return { boot, alive, check, get ready() { return !!st.ready; }, now: () => boot(false), on, label: V.length === 12 ? `Versión ${V.slice(6, 8)}/${V.slice(4, 6)}/${V.slice(2, 4)}, ${V.slice(8, 10)}:${V.slice(10)}` : '' };
})();

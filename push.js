// Notificaciones con la app cerrada en la versión web (iPhone con la app agregada a inicio).
// Un servidor pequeño guarda las horas de tus avisos y los envía. Mientras URL esté vacía, la app no muestra esta opción.
const PUSH = (() => {
  const URL_ = 'https://gymbros-avisos.davidmurillosilvab.workers.dev', STORE = 'gymbros-push', base = () => self.PUSH_TEST || URL_;
  const native = !!(self.capacitorExports?.Capacitor || self.Capacitor)?.isNativePlatform?.();
  const fail = m => Object.assign(new Error(m), { say: m });
  let on = null, last = ''; try { on = JSON.parse(localStorage.getItem(STORE)); } catch { }
  const keep = v => { on = v; try { v ? localStorage.setItem(STORE, JSON.stringify(v)) : localStorage.removeItem(STORE); } catch { } };
  const call = async (path, body) => { let r; try { r = await fetch(base() + path, { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : undefined, body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000) }); } catch { throw fail('No hay conexión con el servidor de avisos.'); } if (!r.ok) throw fail('El servidor de avisos no respondió bien. Intenta más tarde.'); return r.json(); };
  const pack = l => l.map(x => ({ t: x.name, b: x.body, m: x.times, d: x.days }));
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function send(l, test) { const j = JSON.stringify(l), tz = Intl.DateTimeFormat().resolvedOptions().timeZone; if (!test && j + tz === last) return; await call('/guardar', { sub: on.sub, tz, l, test: !!test }); last = j + tz; }
  return {
    get can() { return !native && !!base() && 'serviceWorker' in navigator && 'PushManager' in self && 'Notification' in self; },
    get active() { return !!on && self.Notification?.permission === 'granted'; },
    async on(list) {
      if (await Notification.requestPermission() !== 'granted') throw fail('Permite las notificaciones de Gymbros en los ajustes de tu celular.');
      const { clave } = await call('/clave'); await navigator.serviceWorker.register('sw.js'); const reg = await navigator.serviceWorker.ready;
      const old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(clave) }); keep({ sub: sub.toJSON() }); await send(pack(list), true);
    },
    sync(list) { if (on && base() && !native) send(pack(list)).catch(() => { }); },
    async off() { if (!on) return; const s = on.sub; keep(null); last = ''; const reg = await navigator.serviceWorker?.getRegistration(); (await reg?.pushManager.getSubscription())?.unsubscribe(); await call('/quitar', { endpoint: s.endpoint }); }
  };
})();

// Puente con el celular: notificaciones, pasos, vibración, copia de seguridad y fotos. En el navegador usa lo que haya.
const KIT = (() => {
  const X = self.capacitorExports, C = X?.Capacitor || self.Capacitor, native = !!C?.isNativePlatform?.(), os = native ? C.getPlatform() : 'web';
  const plug = n => native ? (X?.registerPlugin || C.registerPlugin)(n) : null;
  const NOTE = plug('LocalNotifications'), HAP = plug('Haptics'), PREF = plug('Preferences'), HEALTH = os === 'android' ? plug('Health') : null;
  const buzz = p => { if (HAP) return void HAP.vibrate({ duration: Array.isArray(p) ? 300 : Math.max(20, p) }).catch(() => { }); try { navigator.vibrate?.(p); } catch { } };
  const backup = (k, v) => { PREF?.set({ key: k, value: v }).catch(() => { }); };
  const restore = async k => { try { return (await PREF?.get({ key: k }))?.value || null; } catch { return null; } };

  /* Alarmas que suenan con la app cerrada. l = [{ name, body, times: [minutos], days: [0 = lunes] }] */
  const askNotes = async () => { try { return !!NOTE && (await NOTE.requestPermissions()).display === 'granted'; } catch { return false; } };
  let line = Promise.resolve();
  const setNotes = l => NOTE && (line = line.then(async () => {
    const old = (await NOTE.getPending()).notifications; if (old.length) await NOTE.cancel({ notifications: old.map(n => ({ id: n.id })) });
    if (!l.length) return; if (os === 'android') await NOTE.createChannel({ id: 'avisos', name: 'Recordatorios', importance: 5, visibility: 1, vibration: true });
    let id = 0; const out = []; for (const r of l) for (const m of r.times) for (const d of r.days.length === 7 ? [null] : r.days) out.push({ id: ++id, title: r.name, body: r.body, channelId: 'avisos', schedule: { on: { hour: Math.floor(m / 60), minute: m % 60, ...(d == null ? {} : { weekday: (d + 1) % 7 + 1 }) }, allowWhileIdle: true } });
    await NOTE.schedule({ notifications: out.slice(0, os === 'android' ? 250 : 60) }); // iPhone admite 64
  }).catch(() => { }));

  /* Pasos del celular (Health Connect en Android) */
  const canSteps = async () => { try { return !!(await HEALTH?.isAvailable())?.available; } catch { return false; } };
  const askSteps = async () => { try { await HEALTH.requestAuthorization({ read: ['steps'], write: [] }); return true; } catch { return false; } };
  async function steps(from, to) { try { const { samples } = await HEALTH.queryAggregated({ dataType: 'steps', startDate: from.toISOString(), endDate: to.toISOString(), bucket: 'day', aggregation: 'sum' }); return Math.round(samples.reduce((t, s) => t + (+s.value || 0), 0)); } catch { return 0; } }

  /* Fotos: se quedan en este celular */
  const idb = new Promise(ok => { try { const q = indexedDB.open('gymbros-fotos', 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch { ok(null); } });
  const db = async (mode, f) => { const d = await idb; if (!d) throw new Error('fotos'); return new Promise((ok, no) => { const q = f(d.transaction('f', mode).objectStore('f')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); };
  const urls = new Map(); let ready = () => { };
  const photos = {
    async add(b) { const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); await db('readwrite', s => s.put(b, id)); urls.set(id, URL.createObjectURL(b)); return id; },
    del: id => { const u = urls.get(id); if (u) URL.revokeObjectURL(u); urls.delete(id); return db('readwrite', s => s.delete(id)).catch(() => { }); },
    url(id) { if (urls.has(id)) return urls.get(id); urls.set(id, ''); db('readonly', s => s.get(id)).then(b => { if (b) { urls.set(id, URL.createObjectURL(b)); ready(); } }).catch(() => { }); return ''; },
    clear: () => db('readwrite', s => s.clear()).catch(() => { }), set ready(f) { ready = f; }
  };
  async function saveFile(name, text, type) {
    const f = new File([text], name, { type }); if (navigator.canShare?.({ files: [f] }) && navigator.maxTouchPoints) return navigator.share({ files: [f] });
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  }
  navigator.storage?.persist?.().catch(() => { });
  return { native, os, buzz, backup, restore, askNotes, setNotes, canSteps, askSteps, steps, photos, saveFile };
})();

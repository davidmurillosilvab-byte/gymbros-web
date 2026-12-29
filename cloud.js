// Datos del proyecto de Firebase. No son contraseñas: lo que protege la información son las reglas de firestore.rules.
const FIREBASE = { projectId: 'gymbros-run', apiKey: 'AIzaSyCXOsBK3_Rstcj7Pdk_QgV4xyJOYNdYtcg' };

const CLOUD = (() => {
  const conf = () => self.FIREBASE_TEST || FIREBASE, on = () => !!(conf().projectId && conf().apiKey);
  const http = self.capacitorExports?.Capacitor?.isNativePlatform?.() ? self.capacitorExports.CapacitorHttp : null;
  // En la app usa la red nativa: Android frena la del navegador interno con la pantalla apagada
  async function call(method, url, body, headers = {}) {
    let status, data;
    if (http) { const r = await http.request({ method, url, headers: { 'Content-Type': 'application/json', ...headers }, data: body, connectTimeout: 12000, readTimeout: 12000 }); status = r.status; data = typeof r.data === 'string' && r.data ? JSON.parse(r.data) : r.data; }
    else { const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(12000) }); status = r.status; data = await r.json().catch(() => null); }
    if (status >= 400) throw Object.assign(new Error('nube'), { status, info: data?.error?.message || data?.[0]?.error?.message }); return data;
  }
  /* Cuenta anónima: una por instalación, sin correo ni contraseña */
  let auth = null, keep = () => { }, going = null;
  const init = (a, f) => { auth = a || null; keep = f; };
  async function token() {
    if (auth && auth.exp > Date.now() + 60000) return auth.id;
    return going ||= (async () => {
      try {
        const k = conf().apiKey;
        if (auth) { const r = await call('POST', `https://securetoken.googleapis.com/v1/token?key=${k}`, { grant_type: 'refresh_token', refresh_token: auth.refresh }); auth = { uid: r.user_id, id: r.id_token, refresh: r.refresh_token, exp: Date.now() + r.expires_in * 1000 }; }
        else { const r = await call('POST', `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${k}`, { returnSecureToken: true }); auth = { uid: r.localId, id: r.idToken, refresh: r.refreshToken, exp: Date.now() + r.expiresIn * 1000 }; }
        keep(auth); return auth.id;
      } finally { going = null; }
    })();
  }
  const enc = v => v === null || v === undefined ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v } : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: fields(v) } };
  const fields = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, enc(v)]));
  const dec = v => 'integerValue' in v ? +v.integerValue : 'doubleValue' in v ? +v.doubleValue : 'stringValue' in v ? v.stringValue : 'booleanValue' in v ? v.booleanValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(dec) : 'mapValue' in v ? open(v.mapValue.fields) : null;
  const open = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, dec(v)])), doc = d => ({ ...open(d.fields), id: d.name.split('/').pop() });
  const base = () => `https://firestore.googleapis.com/v1/projects/${conf().projectId}/databases/(default)/documents`;
  const req = async (m, p, b) => call(m, base() + p, b, { Authorization: 'Bearer ' + await token() });
  return {
    on, init, token, call, conf, get uid() { return auth?.uid; },
    set: (p, o) => req('PATCH', '/' + p, { fields: fields(o) }), del: p => req('DELETE', '/' + p),
    get: async p => { try { return doc(await req('GET', '/' + p)); } catch (e) { if (e.status === 404 || e.status === 403) return null; throw e; } },
    list: async p => ((await req('GET', `/${p}?pageSize=30`))?.documents || []).map(doc),
    // Documentos cuya lista `m` me incluye
    mine: async (c, limit = 40) => (await req('POST', ':runQuery', { structuredQuery: { from: [{ collectionId: c }], where: { fieldFilter: { field: { fieldPath: 'm' }, op: 'ARRAY_CONTAINS', value: { stringValue: auth.uid } } }, limit } })).filter(x => x.document).map(x => doc(x.document))
  };
})();

/* Pasos de la app Salud del iPhone. Un atajo escribe el total de hoy en pasos/{código}, sin sesión: el código secreto es la única llave. */
const SALUD = (() => {
  const url = code => `https://firestore.googleapis.com/v1/projects/${CLOUD.conf().projectId}/databases/(default)/documents/pasos/${code}?key=${CLOUD.conf().apiKey}`;
  // "8.342", "8342,0" y "8342" son lo mismo: depende del idioma del iPhone
  const whole = s => { s = String(s || '').trim(); const n = Math.round(+(/^\d{1,3}([., \u00a0\u202f]\d{3})+$/.test(s) ? s.replace(/\D/g, '') : s.replace(',', '.'))); return n >= 0 && s ? Math.min(100000, n) : null; };
  return {
    url, whole, body: '{"fields":{"v":{"stringValue":"PASOS"}}}',
    make() { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; let s = ''; while (s.length < 32) for (const x of crypto.getRandomValues(new Uint8Array(48))) if (x < 224 && s.length < 32) s += L[x % 56]; return s; },
    // La fecha es la hora en que la nube recibió el dato
    async read(code) { try { const d = await CLOUD.call('GET', url(code)), n = whole(d.fields?.v?.stringValue); return { at: Date.parse(d.updateTime), steps: n }; } catch (e) { if (e.status === 404) return null; throw e; } },
    drop: code => CLOUD.call('DELETE', url(code))
  };
})();

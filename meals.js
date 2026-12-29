// Comida sin IA: entiende descripciones, propone ideas y busca productos en Open Food Facts.
const MEALS = (() => {
  const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Alimento de la lista → formas de llamarlo (expresiones sin tildes)
  const WORDS = {
    'Pechuga de pollo cocida': 'pechugas?( de pollo)?|pollo( a la plancha| asado| cocido| desmechado)?', 'Muslo de pollo cocido': '(muslos?|contramuslos?|piernas?|perniles?)( de pollo)?|alitas?( de pollo)?',
    'Carne de res magra': 'carne( de res| asada| a la plancha| desmechada)?|bistec|bistek|filete( de res)?|res', 'Carne molida cocida': 'carne molida|albondigas?|boloñesa', 'Lomo de cerdo': 'lomo( de cerdo)?|cerdo|chuletas?( de cerdo)?',
    'Jamón de pavo': 'jamon( de pavo)?|pavo', 'Tocino': 'tocinos?|tocinetas?|bacon|beicon', 'Salmón cocido': 'salmon', 'Tilapia cocida': 'tilapia|mojarra|pescado( frito| asado)?|merluza', 'Atún en agua': 'atun( en agua)?', 'Camarones cocidos': 'camaron(es)?|langostinos?|gambas?',
    'Huevo entero': 'huevos?( enteros?| revueltos?| fritos?| cocidos?| duros?| pericos?)?', 'Clara de huevo': 'claras?( de huevo)?', 'Tofu firme': 'tofu', 'Proteína whey': '(proteina )?whey|scoops?( de)? proteina|batido de proteina|proteina en polvo|proteina',
    'Leche entera': 'leche( entera)?', 'Leche descremada': 'leche (descremada|deslactosada|light)', 'Yogur griego natural': 'yogurt?( griego)?( natural)?', 'Queso fresco': 'queso( fresco| campesino| costeño| blanco)?|cuajada', 'Queso mozzarella': 'queso mozz?arell?a|mozz?arell?a|queso (doble crema|amarillo|cheddar)', 'Requesón': 'requeson|queso cottage|ricotta',
    'Arroz blanco cocido': 'arroz( blanco)?', 'Arroz integral cocido': 'arroz integral', 'Pasta cocida': 'pastas?|espaguetis?|spaghetti|macarrones|fideos', 'Quinoa cocida': 'quinua|quinoa', 'Avena en hojuelas': 'avena( en hojuelas)?', 'Granola': 'granola|cereal(es)?|muesli',
    'Pan blanco': 'pan(es)?( blanco| tajado| frances)?|tostadas?', 'Pan integral': 'pan(es)? integral(es)?|tostadas? integral(es)?', 'Tortilla de maíz': 'tortillas?( de maiz)?', 'Tortilla de harina': 'tortillas? de (harina|trigo)|wraps?', 'Arepa de maíz': 'arepas?( de maiz| blancas?)?', 'Empanada de carne': 'empanadas?( de (carne|pollo))?', 'Tamal': 'tamal(es)?',
    'Papa cocida': 'papas?( cocidas?| criollas?| saladas?)?|patatas?|pure( de papa)?', 'Papas fritas': '(papas?|patatas?) (fritas?|a la francesa)', 'Camote cocido': 'camotes?|batatas?|boniatos?', 'Yuca cocida': 'yucas?|mandioca', 'Plátano maduro frito': 'platanos?( maduros?)?( fritos?)?|maduros?|tajadas de (platano|maduro)', 'Patacones': 'patacon(es)?|tostones|platanos? verdes?( fritos?)?',
    'Frijoles cocidos': 'frijol(es)?|frejoles|porotos|judias|caraotas', 'Lentejas cocidas': 'lentejas?', 'Garbanzos cocidos': 'garbanzos?|hummus', 'Banano': 'bananos?|bananas?|guineos?', 'Manzana': 'manzanas?|peras?', 'Naranja': 'naranjas?|mandarinas?', 'Fresas': 'fresas?|frutillas?|moras?|arandanos?', 'Mango': 'mangos?', 'Papaya': 'papayas?', 'Piña': 'piñas?|pinas?|melon|sandia', 'Uvas': 'uvas?',
    'Aguacate': 'aguacates?|paltas?|guacamole', 'Ensalada verde': 'ensaladas?( verde)?|lechuga|espinacas?|pepino', 'Brócoli cocido': 'brocoli|coliflor|verduras?|vegetales', 'Tomate': 'tomates?', 'Zanahoria': 'zanahorias?', 'Almendras': 'almendras?|nueces|nuez|marañon(es)?|frutos secos', 'Maní': 'mani(es)?|cacahuates?|cacahuetes?',
    'Crema de cacahuate': '(crema|mantequilla|manteca) de (cacahuate|cacahuete|mani)', 'Aceite de oliva': 'aceites?( de oliva| vegetal)?', 'Mantequilla': 'mantequilla|margarina', 'Pizza de queso': 'pizzas?', 'Hamburguesa con queso': 'hamburguesas?( con queso)?', 'Hot dog': 'hot ?dogs?|perros? calientes?|salchichas?', 'Sushi': 'sushi|makis?', 'Taco de carne': 'tacos?( de (carne|pollo|pastor))?', 'Burrito': 'burritos?', 'Ceviche de pescado': 'ceviches?( de (pescado|camaron))?',
    'Chocolate negro': 'chocolates?( negro| amargo)?', 'Helado de vainilla': 'helados?( de \\w+)?', 'Galletas dulces': 'galletas?( dulces)?', 'Café con leche': 'cafe con leche|capuchino|cappuccino|latte', 'Jugo de naranja': 'jugos?( de \\w+)?|zumos?( de \\w+)?', 'Gaseosa': 'gaseosas?|refrescos?|coca ?cola|sodas?', 'Cerveza': 'cervezas?'
  };
  const FREE = /\b(cafe( negro| tinto)?|tinto|te( verde)?|agua|sal|pimienta|limon|aromatica)\b/g;
  const N = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, medio: .5, media: .5 };
  const val = t => N[t] ?? (/^\d+\/\d+$/.test(t) ? t.split('/')[0] / t.split('/')[1] : parseFloat(t.replace(',', '.')));
  const QTY = /(?:^|[\s,;+.])(\d+\/\d+|\d+(?:[.,]\d+)?|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|medio|media)?\s*(?:y (media|medio)\s*)?(g|gr|grs|gramos|kg|kilos?|ml|libras?|tazas?|pocillos?|vasos?|cucharaditas?|cucharadas?|platos?|porcion(?:es)?|tajadas?|lonjas?|rebanadas?|unidad(?:es)?|scoops?|puñados?|pedazos?|trozos?|latas?|filetes?|bolas?)?\s*(?:de |del )?$/;
  // Cuánto representa una "porción" de la lista: "1/2 unidad", "3 unidades", "1 taza"
  const unitOf = f => { const m = f.u.match(/^(\d+\/\d+|\d+)\s+(.+)$/); return m ? { n: val(m[1]), w: plain(m[2]).replace(/(es|s)$/, '') } : { n: 1, w: '' }; };
  function grams(f, q, half, u) {
    const o = unitOf(f), n = (q ? val(q) : null), k = (n ?? 1) + (half ? .5 : 0); if (!q && !u) return f.g; if (!u) return k * f.g / o.n;
    if (/^(g|gr|grs|gramos|ml)$/.test(u)) return n ?? f.g; if (/^(kg|kilos?)$/.test(u)) return k * 1000; if (/^libra/.test(u)) return k * 500;
    if (/^cucharadita/.test(u)) return k * 5; if (/^cucharada/.test(u)) return k * (o.w === 'cucharada' ? f.g / o.n : 15); if (/^puñado/.test(u)) return k * 28;
    if (/^(taza|pocillo|vaso)/.test(u)) return k * (/taza|vaso/.test(o.w) ? f.g / o.n : 200); if (/^(plato|porcion|filete|lata|bola)/.test(u)) return k * f.g; return k * f.g / o.n;
  }
  function parse(text, own = []) { // → { items, miss }
    let t = plain(text).replace(/[()¡!¿?"]/g, ' ').replace(/\s+/g, ' ').trim(); const all = [], hits = [];
    own.forEach(f => { const w = plain(f.n).replace(/[^a-z0-9ñ ]/g, '').trim(); if (w.length > 3) all.push([f, w]); });
    FOODS.forEach(f => { if (WORDS[f.n]) all.push([f, plain(WORDS[f.n].replace(/ñ/g, '\u0001')).replace(/\u0001/g, 'n')]); });
    for (const [f, w] of all) for (const m of t.matchAll(new RegExp(`(?<![a-z0-9])(?:${w})(?![a-z0-9])`, 'g'))) hits.push({ f, a: m.index, b: m.index + m[0].length });
    hits.sort((x, y) => (y.b - y.a) - (x.b - x.a)); const use = []; for (const h of hits) if (!use.some(u => h.a < u.b && u.a < h.b)) use.push(h);
    use.sort((x, y) => x.a - y.a); let rest = '', at = 0; const items = [];
    for (const h of use) {
      const before = t.slice(at, h.a); let q = before.match(QTY); if (!(q?.[1] || q?.[3])) { const z = t.slice(h.b).match(/^\s*(?:x\s*|: ?)?(\d+\/\d+|\d+(?:[.,]\d+)?)()\s*(g|gr|grs|gramos|kg|ml|tazas?|vasos?|cucharadas?|porcion(?:es)?|unidad(?:es)?|tajadas?|rebanadas?)?(?=\s*(?:,|;|\+|\.|$| y | con ))/); if (z) { q = z; q.after = z[0].length; } }
      const g = Math.max(1, Math.min(3000, Math.round(grams(h.f, q?.[1], q?.[2], q?.[3])))), k = g / 100, same = items.find(x => x.n === h.f.n);
      rest += (q && !q.after && (q[1] || q[3]) ? before.slice(0, q.index) : before) + ' , '; at = h.b + (q?.after || 0); const it = { n: h.f.n, g, kcal: h.f.kcal * k, p: h.f.p * k, c: h.f.c * k, f: h.f.f * k };
      if (same) for (const p of ['g', 'kcal', 'p', 'c', 'f']) same[p] += it[p]; else items.push(it);
    }
    rest += t.slice(at); const miss = [...new Set(rest.replace(FREE, ' ').split(/[,;+.\n]| y | con | mas /).map(s => s.replace(/\b(\d+\S*|un|una|unos|unas|el|la|los|las|de|del|con|y|e|a|al|en|me|comi|almorce|desayune|cene|tome|poco|poquito|algo|mas|g|gr|gramos|taza|vaso|plato|porcion|pequeñ[oa]|pequen[oa]|grande|median[oa]|sin|azucar|rebanadas?|tajadas?)\b/g, ' ').replace(/\s+/g, ' ').trim()).filter(s => s.length > 2))];
    return { items, miss };
  }

  /* Ideas con lo que queda del día: [nombre, momento, [alimento, porciones]…] */
  const IDEAS = [
    ['Huevos con arepa y queso', 'desayuno', ['Huevo entero', 2], ['Arepa de maíz', 1], ['Queso fresco', 1]], ['Avena con banano y maní', 'desayuno', ['Avena en hojuelas', 1], ['Leche descremada', 1], ['Banano', 1], ['Crema de cacahuate', .5]], ['Yogur griego con fruta y granola', 'desayuno', ['Yogur griego natural', 1], ['Fresas', 1], ['Granola', .7]], ['Tostadas integrales con aguacate y huevo', 'desayuno', ['Pan integral', 2], ['Aguacate', 1], ['Huevo entero', 2]], ['Omelette de claras con jamón', 'desayuno', ['Clara de huevo', 4], ['Huevo entero', 1], ['Jamón de pavo', 1], ['Pan integral', 1]],
    ['Pollo con arroz y ensalada', 'almuerzo', ['Pechuga de pollo cocida', 1], ['Arroz blanco cocido', 1], ['Ensalada verde', 1], ['Aguacate', .7]], ['Carne con papa y brócoli', 'almuerzo', ['Carne de res magra', 1], ['Papa cocida', 1], ['Brócoli cocido', 1]], ['Lentejas con arroz y huevo', 'almuerzo', ['Lentejas cocidas', 1], ['Arroz blanco cocido', .7], ['Huevo entero', 1], ['Tomate', .7]], ['Frijoles con carne molida y maduro', 'almuerzo', ['Frijoles cocidos', 1], ['Carne molida cocida', .8], ['Plátano maduro frito', .6], ['Arroz blanco cocido', .6]], ['Pasta con atún y tomate', 'almuerzo', ['Pasta cocida', 1], ['Atún en agua', 1], ['Tomate', 1], ['Aceite de oliva', .5]], ['Tilapia con patacones y ensalada', 'almuerzo', ['Tilapia cocida', 1], ['Patacones', .7], ['Ensalada verde', 1]],
    ['Tacos de carne con aguacate', 'cena', ['Taco de carne', 2], ['Aguacate', .5]], ['Salmón con quinua y brócoli', 'cena', ['Salmón cocido', .8], ['Quinoa cocida', .8], ['Brócoli cocido', 1]], ['Ensalada de atún con garbanzos', 'cena', ['Atún en agua', 1], ['Garbanzos cocidos', .7], ['Ensalada verde', 1], ['Aceite de oliva', .5]], ['Wrap de pollo', 'cena', ['Tortilla de harina', 1], ['Pechuga de pollo cocida', .7], ['Tomate', .5], ['Queso mozzarella', .7]], ['Ceviche con aguacate', 'cena', ['Ceviche de pescado', 1], ['Aguacate', .7], ['Camote cocido', .7]],
    ['Batido de proteína con banano', 'snack', ['Proteína whey', 1], ['Leche descremada', 1], ['Banano', 1]], ['Yogur griego con almendras', 'snack', ['Yogur griego natural', 1], ['Almendras', .5]], ['Manzana con crema de maní', 'snack', ['Manzana', 1], ['Crema de cacahuate', .5]], ['Requesón con piña', 'snack', ['Requesón', 1], ['Piña', .8]], ['Fruta con yogur', 'snack', ['Papaya', 1], ['Yogur griego natural', .6]]
  ];
  const itemsOf = (l, k) => l.map(([n, x]) => { const f = FOODS.find(q => q.n === n), g = Math.max(5, Math.round(f.g * x * k / 5) * 5); return { n, g, kcal: f.kcal * g / 100, p: f.p * g / 100, c: f.c * g / 100, f: f.f * g / 100 }; });
  const add = (l, p) => l.reduce((t, x) => t + x[p], 0);
  function ideas(left, slot, skip = []) { // left = { kcal, p }
    const light = left.kcal < 260, want = light ? 180 : Math.min(left.kcal, slot === 'snack' ? 320 : 850), pool = IDEAS.filter(i => light ? i[1] === 'snack' : i[1] === slot || (slot === 'cena' || slot === 'almuerzo') && (i[1] === 'almuerzo' || i[1] === 'cena'));
    const fit = pool.map(([name, , ...l]) => { const k = Math.min(1.6, Math.max(.6, want / add(itemsOf(l, 1), 'kcal'))), items = itemsOf(l, k), kcal = add(items, 'kcal'), p = add(items, 'p'); return { name, items, kcal, p, s: Math.abs(kcal - want) / want - Math.min(p, Math.max(15, left.p)) / 60 + (skip.includes(name) ? 5 : 0) + Math.random() * .35 }; });
    return fit.sort((a, b) => a.s - b.s).slice(0, 3);
  }

  /* Productos de marca: Open Food Facts */
  const OFF = 'code,product_name,product_name_es,brands,serving_size,serving_quantity,nutriments';
  const brandOf = b => { const s = String(Array.isArray(b) ? b[0] || '' : b || '').split(',')[0].replace(/^[a-z]{2}:/, '').replace(/-/g, ' ').trim(); return s && s === s.toLowerCase() ? s.replace(/(^|\s)\S/g, c => c.toUpperCase()) : s; };
  const toProd = p => { const n = p.nutriments || {}, kcal = n['energy-kcal_100g'] ?? (n['energy-kj_100g'] ?? n.energy_100g) / 4.184; return { nombre: String(p.product_name_es || p.product_name || '').trim(), marca: brandOf(p.brands), porcion: p.serving_size || '1 porción', gramos: +p.serving_quantity || 100, kcal, proteina: n.proteins_100g, carbos: n.carbohydrates_100g, grasa: n.fat_100g, fuente: /^\d+$/.test(p.code) ? `https://world.openfoodfacts.org/product/${p.code}` : '' }; };
  const get = async (u, signal) => { const r = await fetch(u, { signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : signal }); if (r.status === 404) return null; if (!r.ok) throw new Error('off'); return r.json(); };
  async function brands(q, signal) {
    const w = plain(q).split(/\s+/).filter(x => x.length > 2), j = await get(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=es,en&page_size=40&fields=${OFF}`, signal), seen = new Set();
    return (j?.hits || []).map(p => { const x = toProd(p), t = plain(x.nombre + ' ' + x.marca + ' ' + p.brands); return { x, code: String(p.code || ''), s: w.filter(k => t.includes(k)).length }; }).sort((a, b) => b.s - a.s).filter(r => { const k = plain(r.x.nombre + r.x.marca) + Math.round(r.x.kcal); return r.x.nombre && r.s && !seen.has(k) && seen.add(k); });
  }
  const barcode = async (code, signal) => { for (const c of code[0] === '0' ? [code, code.slice(1)] : [code]) { const j = await get(`https://world.openfoodfacts.org/api/v2/product/${c}.json?fields=${OFF}`, signal); if (j?.product) return toProd(j.product); } return null; };
  return { parse, ideas, brands, barcode, WORDS };
})();

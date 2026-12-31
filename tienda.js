// Compras de la semana: productos con su tabla nutricional, recetas y el generador que arma el menú dentro del presupuesto.
const TIENDA = (() => {
  // Ara no publica precios en internet: se estima a partir de D1, su competidor directo.
  const STORES = { d1: ['D1', '#e2231a'], ara: ['Ara', '#f07d00'], exito: ['Éxito', '#e0b400'], jumbo: ['Jumbo', '#1f9d3a'], olim: ['Olímpica', '#1c5fd1'] }, ARA = 1.03;

  // id | nombre | pasillo | kcal | proteína | carbos | grasa. Por 100 g tal como se compra (crudo, con cáscara o hueso)
  const P = {};
  `arroz|Arroz|Granos|360|7|79|0.6
pasta|Espagueti|Granos|360|12|73|1.5
avena|Avena en hojuelas|Granos|380|13|66|7
lenteja|Lentejas|Granos|345|24|60|1
frijol|Fríjoles|Granos|335|22|61|1.2
garbanzo|Garbanzos|Granos|365|20|61|6
harina|Harina de maíz|Granos|355|7|78|1.5
granola|Granola|Granos|440|9|68|15
pan|Pan tajado blanco|Panadería|265|8|50|3.2
panint|Pan tajado integral|Panadería|245|10|42|3.5
arepa|Arepas|Panadería|200|4|43|1
tortilla|Tortillas de harina|Panadería|300|8|50|7.5
huevo|Huevos|Proteínas|126|11|0.6|8.6
pechuga|Pechuga de pollo|Proteínas|115|22|0|2.5
muslo|Muslos de pollo|Proteínas|150|12|0|11
molpollo|Molida de pollo|Proteínas|150|17|0|9
molida|Carne molida|Proteínas|230|18|0|17
res|Carne de res|Proteínas|150|21|0|7
cerdo|Lomo de cerdo|Proteínas|145|21|0|6
atun|Atún en agua|Proteínas|116|26|0|1
tilapia|Tilapia|Proteínas|96|20|0|1.7
leche|Leche entera|Lácteos|61|3.1|4.7|3.2
yogur|Yogur griego|Lácteos|85|8|5|3.5
queso|Queso campesino|Lácteos|265|18|3|20
mozza|Queso mozzarella|Lácteos|290|21|3|22
papa|Papa|Verduras|68|1.7|15|0.1
yuca|Yuca|Verduras|130|1.1|31|0.2
platano|Plátano maduro|Verduras|80|0.8|21|0.2
tomate|Tomate|Verduras|18|0.9|3.9|0.2
cebolla|Cebolla|Verduras|36|1|8|0.1
zanahoria|Zanahoria|Verduras|36|0.8|8.5|0.2
lechuga|Lechuga|Verduras|14|1.2|2.7|0.2
brocoli|Brócoli|Verduras|28|2.3|5.5|0.3
habichuela|Habichuela|Verduras|29|1.7|6.5|0.2
arveja|Arveja|Verduras|78|5|14|0.4
maiz|Maíz tierno|Verduras|86|3|18|1.2
aguacate|Aguacate|Frutas|110|1.4|6|10.5
limon|Limón|Frutas|14|0.3|5|0.1
banano|Banano|Frutas|60|0.7|15|0.2
papaya|Papaya|Frutas|28|0.3|7|0.2
manzana|Manzana|Frutas|48|0.2|13|0.2
naranja|Naranja|Frutas|34|0.7|8.5|0.1
fresa|Fresas|Frutas|31|0.6|7.3|0.3
aceite|Aceite|Despensa|880|0|0|100
mani|Crema de maní|Despensa|590|24|20|50
pastatom|Pasta de tomate|Despensa|80|4|17|0.5`.split('\n').forEach(l => { const [id, n, cat, ...v] = l.split('|'); P[id] = { id, n, cat, kcal: +v[0], p: +v[1], c: +v[2], f: +v[3] }; });

  /* Recetas: [nombre, momentos, minutos, ingredientes en gramos comprados por persona, pasos, foto de Wikimedia Commons, autor, licencia] */
  const D = 'desayuno', AC = 'almuerzo cena', A = 'almuerzo', C = 'cena', R = {
    pericos: ['Huevos pericos con arepa', D, 15, 'huevo 110 tomate 60 cebolla 30 arepa 100 aceite 5', ['Pica el tomate y la cebolla en cuadritos.', 'Sofríelos en el aceite 4 minutos, con una pizca de sal.', 'Agrega los huevos y revuelve a fuego bajo hasta que cuajen, pero sigan jugosos.', 'Asa la arepa 4 minutos por lado y sirve.'], '1/11/Huevos_pericos.jpg', 'Bertahan Luxing', 'CC BY 2.0'],
    avena: ['Avena con banano y crema de maní', D, 10, 'avena 60 leche 250 banano 130 mani 15', ['Pon la avena y la leche en una olla a fuego medio.', 'Revuelve 5 minutos, hasta que espese.', 'Sirve con el banano en rodajas y la crema de maní encima. Con canela queda mejor.'], '0/04/Banana_oatmeal.jpg', 'Shisma', 'CC BY 4.0'],
    tostadas: ['Tostadas con aguacate y huevo', D, 10, 'panint 60 aguacate 75 huevo 110 aceite 3 limon 10', ['Tuesta el pan.', 'Machaca el aguacate con limón, sal y pimienta, y úntalo en el pan.', 'Fríe los huevos con muy poco aceite y ponlos encima.'], 'd/db/Skinny-Fried-Egg-and-Avocado-Toast-Perfect-breakfast_%2835555668870%29.jpg', 'Meg H', 'CC BY 2.0'],
    omelette: ['Omelette de queso con pan', D, 10, 'huevo 165 mozza 30 pan 50 tomate 50 aceite 5', ['Bate los huevos con sal.', 'Viértelos en un sartén caliente con el aceite y baja el fuego.', 'Cuando el borde esté firme, pon el queso y el tomate en una mitad y dobla.', 'Déjalo 1 minuto más y sirve con el pan.'], '7/7e/Omelet_With_Fixings.jpg', 'Stripey the crab', 'CC BY-SA 3.0'],
    calentado: ['Calentado con huevo y arepa', D, 15, 'arroz 45 frijol 35 huevo 55 arepa 60 cebolla 25 aceite 5', ['Usa arroz y fríjoles que te hayan sobrado de otra comida.', 'Sofríe la cebolla picada en el aceite 3 minutos.', 'Agrega los fríjoles y el arroz, y revuelve hasta que todo esté bien caliente.', 'Sirve con el huevo frito y la arepa asada.'], '2/20/Calentado.jpg', 'Xaymacan', 'CC BY-SA 4.0'],
    yogur: ['Yogur griego con granola y fresas', D, 5, 'yogur 200 granola 45 fresa 80 banano 65', ['Sirve el yogur en un tazón.', 'Pon encima las fresas y el banano en rodajas.', 'Termina con la granola justo antes de comer, para que quede crocante.'], '4/4c/Seattle_in_July_2024_-_08.jpg', 'Another Believer', 'CC BY-SA 4.0'],
    pancakes: ['Pancakes de avena y banano', D, 15, 'avena 60 huevo 110 banano 130 leche 60 aceite 3', ['Licúa la avena, los huevos, la leche y la mitad del banano.', 'Vierte porciones pequeñas en un sartén engrasado, a fuego bajo.', 'Voltea cuando salgan burbujas, a los 2 minutos.', 'Sirve con el resto del banano en rodajas.'], 'd/d7/Banana_on_pancake.jpg', 'Brandon Martin-Anderson', 'CC BY-SA 2.0'],
    arepaqueso: ['Arepa con queso y huevo', D, 15, 'arepa 100 queso 45 huevo 110 aceite 3', ['Asa la arepa 4 minutos por lado.', 'Ábrela, rellénala con el queso y déjala 1 minuto más para que se derrita.', 'Haz los huevos a tu gusto y acompaña.'], 'e/e4/Arepa_de_harina_de_trigo.jpg', 'Raymvc97', 'CC BY-SA 4.0'],
    arrozpollo: ['Arroz con pollo', AC, 40, 'arroz 80 pechuga 130 zanahoria 50 arveja 40 cebolla 30 pastatom 10 aceite 8', ['Cocina el pollo en agua con sal 15 minutos y desméchalo. Guarda el caldo.', 'Sofríe la cebolla y la zanahoria picadas en el aceite, con la pasta de tomate.', 'Agrega el arroz, revuelve 1 minuto y cúbrelo con el doble de caldo.', 'Cuando seque, pon el pollo y la arveja, tapa y deja 12 minutos a fuego bajo.'], '3/39/Arroz-con-Pollo.jpg', 'Kobako', 'CC BY-SA 2.5'],
    lentejas: ['Lentejas con arroz y huevo', AC, 40, 'lenteja 70 arroz 55 huevo 55 zanahoria 40 papa 80 cebolla 30 aceite 6', ['Cocina las lentejas con la papa y la zanahoria en cubos, 25 minutos.', 'Sofríe la cebolla en el aceite y échala a la olla con sal y comino.', 'Deja espesar 8 minutos sin tapa.', 'Sirve con el arroz y el huevo cocido o frito.'], '2/23/Lentejas_con_arroz_servido_en_plato_hondo%2C_preparado_con_lentejas_cocidas_y_arroz_blanco%2C_combinado_con_cebolla%2C_ajo_y_condimentos%2C_t%C3%ADpico_de_la_cocina_casera_argentina_y_nutritiva.jpg', 'Horacio Cambeiro', 'CC BY-SA 4.0'],
    frijoles: ['Fríjoles con arroz, carne y maduro', A, 50, 'frijol 55 arroz 55 molida 80 platano 100 cebolla 30 tomate 40 aceite 8', ['Deja los fríjoles en agua desde la noche anterior.', 'Cocínalos en olla a presión 35 minutos con sal.', 'Haz un guiso con la cebolla y el tomate: la mitad va a los fríjoles y la otra mitad a la carne molida.', 'Fríe el maduro en tajadas y sirve todo con el arroz.'], 'd/d2/Prato_com_arroz_e_feij%C3%A3o%2C_frango_grelhado%2C_batata_frita%2C_salada_e_ovo_frito_como_adicionais.jpg', 'Tet', 'CC0'],
    bolonesa: ['Espagueti a la boloñesa', AC, 30, 'pasta 90 molida 100 pastatom 40 cebolla 30 zanahoria 30 aceite 5', ['Sofríe la cebolla y la zanahoria ralladas en el aceite.', 'Agrega la carne y dórala, separándola con la cuchara.', 'Echa la pasta de tomate con media taza de agua, sal y orégano. Déjala 12 minutos a fuego bajo.', 'Cocina el espagueti en agua con sal y mézclalo con la salsa.'], '8/8d/Spaghetti_Bolognese_von_Unico_Tauberbischofsheim.jpg', 'Triplec85', 'CC BY-SA 4.0'],
    sudado: ['Sudado de pollo con papa y yuca', A, 45, 'muslo 220 papa 150 yuca 80 tomate 80 cebolla 40 arroz 45 aceite 4', ['Dora los muslos en el aceite, 3 minutos por lado.', 'Agrega la cebolla y el tomate picados, sal y comino.', 'Pon la papa y la yuca en trozos con una taza de agua.', 'Tapa y cocina 30 minutos a fuego medio. Sirve con arroz.'], '6/62/Jamoncitos_de_pollo_guisados_al_lim%C3%B3n.jpg', 'Juan Emilio Prades Bel', 'CC BY-SA 4.0'],
    carne: ['Carne asada con papa y ensalada', AC, 30, 'res 150 papa 260 lechuga 40 tomate 70 limon 15 aceite 8', ['Corta la papa en bastones y hornéala o fríela con poco aceite.', 'Sala la carne y ásala en un sartén muy caliente, 3 minutos por lado.', 'Déjala reposar 3 minutos antes de cortarla.', 'Sirve con la lechuga y el tomate, con limón y sal.'], '7/7a/Steak_and_chips_at_The_Red_Lyon_in_Slinfold%2C_West_Sussex%2C_England_02.jpg', 'Acabashi', 'CC BY-SA 4.0'],
    cerdo: ['Lomo de cerdo con arroz y habichuelas', AC, 30, 'cerdo 150 arroz 70 habichuela 80 zanahoria 40 cebolla 20 aceite 7', ['Adoba el cerdo con sal, pimienta y ajo.', 'Ásalo 4 minutos por lado, hasta que no quede rosado por dentro.', 'Cocina las habichuelas y la zanahoria 5 minutos en agua, y saltéalas con la cebolla.', 'Sirve con el arroz.'], 'a/a6/A_Pork_Chop_with_green_beans_and_onions_and_vegetables_with_rice.jpg', 'Peachyeung316', 'CC BY-SA 4.0'],
    tilapia: ['Tilapia con arroz, maduro y ensalada', AC, 25, 'tilapia 160 platano 120 arroz 50 lechuga 40 tomate 60 limon 25 aceite 8', ['Seca la tilapia y adóbala con sal, ajo y limón.', 'Dórala en el sartén 4 minutos por lado.', 'Fríe el maduro en tajadas.', 'Sirve con el arroz y la ensalada de lechuga y tomate.'], '6/61/Typical_Cartagena_Food.jpg', 'Luz Adriana Villa', 'CC BY 2.0'],
    atunpasta: ['Pasta con atún y tomate', AC, 20, 'pasta 85 atun 110 tomate 100 maiz 40 cebolla 20 aceite 7', ['Cocina la pasta en agua con sal. Guarda media taza del agua.', 'Sofríe la cebolla y el tomate en el aceite 6 minutos.', 'Agrega el atún escurrido y el maíz.', 'Mezcla con la pasta y un poco del agua que guardaste.'], '3/3f/Pasta_with_tuna_%26_vegetables_%285746832862%29.jpg', 'Luca Nebuloni', 'CC BY 2.0'],
    garbanzos: ['Garbanzos guisados con arroz y huevo', AC, 45, 'garbanzo 65 arroz 45 tomate 80 cebolla 30 pastatom 15 huevo 55 aceite 6', ['Deja los garbanzos en agua desde la noche anterior.', 'Cocínalos en olla a presión 30 minutos.', 'Haz un guiso con la cebolla, el tomate y la pasta de tomate. Mézclalo con los garbanzos y deja 10 minutos.', 'Sirve con el arroz y el huevo cocido.'], 'd/d0/Nohut_yahni.jpg', 'E4024', 'CC BY-SA 4.0'],
    pollobrocoli: ['Pollo con brócoli y arroz', AC, 25, 'pechuga 160 arroz 75 brocoli 100 zanahoria 30 aceite 7', ['Corta el pollo en tiras y sálalo.', 'Dóralo en el aceite 6 minutos, sin moverlo mucho.', 'Agrega la zanahoria en láminas y el brócoli con dos cucharadas de agua. Tapa 4 minutos.', 'Sirve con el arroz.'], '9/95/Chicken_And_Broccoli_%40_Bamboo_Asian_Cuisine.jpg', 'Discover Lehigh Valley', 'CC BY 2.0'],
    wrap: ['Wrap de pollo', C, 20, 'tortilla 60 pechuga 120 lechuga 30 tomate 50 mozza 25 aceite 4', ['Corta el pollo en tiras, sálalo y dóralo en el aceite.', 'Calienta las tortillas 20 segundos por lado.', 'Rellénalas con el queso, el pollo, la lechuga y el tomate.', 'Enróllalas bien apretadas.'], '9/96/Chicken_roll_with_vegetables_%26_goat_cheese_%285742199145%29.jpg', 'Luca Nebuloni', 'CC BY 2.0'],
    ensalada: ['Ensalada de atún, huevo y aguacate', C, 10, 'atun 110 aguacate 75 huevo 55 lechuga 60 tomate 80 maiz 50 limon 15 panint 30', ['Cocina el huevo 9 minutos.', 'Parte la lechuga, el tomate y el aguacate.', 'Mezcla con el atún escurrido y el maíz. Aliña con limón y sal.', 'Sirve con el huevo y el pan tostado.'], 'a/a6/Salat_%284228278270%29.jpg', 'Katrin Gilger', 'CC BY-SA 2.0'],
    hamburguesa: ['Hamburguesa casera con papas', C, 30, 'pan 60 molida 110 mozza 20 lechuga 20 tomate 40 papa 180 aceite 6', ['Mezcla la carne con sal y pimienta y forma una torta delgada.', 'Corta la papa en bastones y hornéala o fríela con poco aceite.', 'Asa la carne 3 minutos por lado y pon el queso al final.', 'Arma con el pan tostado, la lechuga y el tomate.'], 'c/c4/Homemade_Argentine_hamburger_with_fried_potatoes.jpg', 'Horacio Cambeiro', 'CC BY-SA 3.0'],
    arrozhuevo: ['Arroz salteado con verduras y huevo', C, 20, 'arroz 75 huevo 110 zanahoria 40 arveja 40 cebolla 30 aceite 8', ['Usa arroz ya cocido, mejor si es del día anterior.', 'Saltea la cebolla, la zanahoria y la arveja en el aceite, 5 minutos a fuego alto.', 'Agrega el arroz y revuelve 3 minutos.', 'Sirve con los huevos fritos encima.'], 'f/f0/Fried_rice_with_egg.jpg', 'ProjectManhattan', 'CC BY-SA 3.0'],
    arepapollo: ['Arepa rellena de pollo', C, 20, 'arepa 120 molpollo 120 tomate 50 cebolla 30 mozza 20 aceite 4', ['Sofríe la cebolla y el tomate picados en el aceite.', 'Agrega la molida de pollo con sal y comino, y cocina 8 minutos.', 'Asa las arepas y ábrelas por un lado.', 'Rellénalas con el pollo y el queso.'], 'a/a7/Bacon_%26_Fried_Onion_Arepa.jpg', 'markni123', 'CC BY 2.0'],
    albondigas: ['Albóndigas de pollo con arroz', AC, 35, 'molpollo 150 arroz 65 pastatom 40 cebolla 30 zanahoria 40 aceite 5', ['Mezcla la molida con la mitad de la cebolla picada y sal. Forma bolitas.', 'Dóralas en el aceite por todos lados.', 'Agrega el resto de la cebolla, la zanahoria rallada, la pasta de tomate y una taza de agua.', 'Cocina 15 minutos a fuego bajo y sirve con el arroz.'], '9/95/MyPlate_gov_Cultural_Food_%2820241025-USDA-FNS-UNK-0057%29.jpg', 'USDA', 'dominio público'],
    sancocho: ['Sancocho de pollo', A, 50, 'muslo 200 papa 140 yuca 100 platano 80 zanahoria 40 cebolla 30 arroz 35', ['Pon el pollo y la cebolla en litro y medio de agua con sal. Cocina 20 minutos.', 'Agrega el plátano y la yuca en trozos, y cocina 15 minutos.', 'Suma la papa y la zanahoria, y deja 15 minutos más.', 'Sirve con cilantro, si tienes, y el arroz aparte.'], '7/7e/Sancocho_de_gallina_criolla.jpg', 'WIKIRAICES', 'CC BY-SA 4.0']
  };
  for (const id in R) { const [n, at, min, ing, steps, img, by, lic] = R[id], w = ing.split(' '), l = []; for (let i = 0; i < w.length; i += 2) l.push([w[i], +w[i + 1]]); R[id] = { id, n, at: at.split(' '), min, ing: l, steps, by, lic, img: `https://upload.wikimedia.org/wikipedia/commons/thumb/${img}/500px-${id === 'lentejas' ? 'thumbnail.jpg' : img.split('/')[2]}`, src: `https://commons.wikimedia.org/wiki/File:${img.split('/')[2]}`, m: macros(l, 1) }; }
  function macros(l, k) { const t = { kcal: 0, p: 0, c: 0, f: 0 }; for (const [id, g] of l) for (const x in t) t[x] += P[id][x] * g * k / 100; return t; }

  /* Precios */
  let T, at = {};
  function load(d) {
    const t = {}; for (const [id, s, price, g, , name] of d.l) if (P[id] && STORES[s] && price > 0 && g > 0) ((t[id] ||= {})[s] ||= []).push({ price, g, name });
    for (const id in t) if (t[id].d1) t[id].ara = t[id].d1.map(x => ({ price: Math.round(x.price * ARA / 50) * 50, g: x.g, name: P[id].n, est: true }));
    T = t; at = { ...d.at, ara: d.at.d1 };
  }
  load(self.PRECIOS);
  // Los precios nuevos llegan solos cada semana. Sin internet se usan los que trae la app.
  async function refresh() {
    try { const r = await fetch('https://raw.githubusercontent.com/davidmurillosilvab-byte/gymbros-web/main/precios.json', { signal: AbortSignal.timeout(9000) }); if (!r.ok) return false; const d = await r.json(); if (!Array.isArray(d.l) || d.l.length < 100 || !(d.at?.d1 > at.d1)) return false; load(d); return true; } catch { return false; }
  }
  // Los empaques más baratos que cubren `need` gramos: combina grande y pequeño
  function packs(list, need) {
    let best = null;
    for (const a of list) for (const b of list) for (let n = Math.ceil(need / a.g); n >= 0; n--) {
      const rest = need - n * a.g, m = rest > 0 ? Math.ceil(rest / b.g) : 0, cost = n * a.price + m * b.price;
      if (!best || cost < best.cost) best = { cost, buy: a === b ? [[n + m, a]] : [[n, a], [m, b]].filter(x => x[0]) }; if (a === b) break;
    }
    return best;
  }
  const memo = new Map();
  function buy(id, need, store) { // store = 'mix' busca la tienda más barata
    const k = `${id}|${Math.ceil(need / 5)}|${store}`; if (memo.T !== T) { memo.clear(); memo.T = T; } if (memo.has(k)) return memo.get(k);
    const by = T[id], from = store !== 'mix' && by[store] ? [store] : Object.keys(by).filter(s => s !== 'ara'); let best = null;
    for (const s of from) { const x = packs(by[s], need); if (!best || x.cost < best.cost) best = { ...x, store: s }; }
    memo.set(k, best); return best;
  }

  /* Generador */
  const SHARE = { desayuno: .25, almuerzo: .4, cena: .3 }, ROOM = 1.02;
  const factor = (r, slot, goal) => Math.min(1.5, Math.max(.7, Math.round(goal.kcal * SHARE[slot] / r.m.kcal * 20) / 20));
  function needs(plan, people) { const t = {}; for (const x of plan) for (const [id, g] of R[x.r].ing) t[id] = (t[id] || 0) + g * x.k * people; return t; }
  function total(plan, o) { let t = 0; const n = needs(plan, o.people); for (const id in n) if (!o.have?.includes(id)) t += buy(id, n[id], o.store).cost; return t; }
  function rate(plan, o, thrift = 0) {
    const cost = total(plan, o), seen = {}; let over = cost / o.budget - 1, s = (over > 0 ? 6 + over * 90 : 0) + cost / o.budget * (1 + thrift), p = 0, want = 0;
    plan.forEach((x, i) => { (seen[x.r] ||= []).push(x.d); p += R[x.r].m.p * x.k; want += o.goal.p * SHARE[x.s]; });
    for (const r in seen) { const d = seen[r]; s += (d.length - 1) ** 1.7 * .8; for (let i = 1; i < d.length; i++) if (d[i] - d[i - 1] < 1) s += 4; else if (d[i] - d[i - 1] === 1) s += 1; }
    return s + Math.max(0, 1 - p / want) * 16;
  }
  function solve(o, thrift = 0) {
    const pool = Object.fromEntries(o.meals.map(s => [s, Object.values(R).filter(r => r.at.includes(s)).map(r => r.id)])), pick = s => pool[s][Math.floor(Math.random() * pool[s].length)], mk = (d, s, r) => ({ d, s, r, k: factor(R[r], s, o.goal) });
    let best = null;
    for (let run = 0; run < 4; run++) {
      let cur = []; for (let d = 0; d < o.days; d++) for (const s of o.meals) cur.push(mk(d, s, pick(s))); let v = rate(cur, o, thrift);
      const N = 3200; for (let i = 0; i < N; i++) {
        const next = cur.slice(), j = Math.floor(Math.random() * next.length), x = next[j]; next[j] = mk(x.d, x.s, pick(x.s)); const w = rate(next, o, thrift), heat = 2.2 * (1 - i / N) ** 2 + .01;
        if (w < v || Math.random() < Math.exp((v - w) / heat)) { cur = next; v = w; } if (!best || v < best.v) best = { v, plan: cur.slice() };
      }
    }
    return best.plan;
  }
  // o = { budget, meals, days, people, store, have, goal: { kcal, p } } → { plan } o, si no alcanza, { min }
  function make(o) {
    let plan, t; for (const thrift of [0, 12, 60]) { plan = solve(o, thrift); t = total(plan, o); if (t <= o.budget) return { plan }; }
    for (let i = 0; i < 9; i++) { const q = solve(o, 90), v = total(q, o); if (v < t) { plan = q; t = v; } if (t <= o.budget) return { plan }; }
    return { min: Math.ceil(t * ROOM / 1000) * 1000, plan };
  }
  // Otra receta para un puesto del menú, sin pasarse del presupuesto
  function swap(plan, i, o) {
    const x = plan[i], was = total(plan, o), l = Object.values(R).filter(r => r.at.includes(x.s) && r.id !== x.r && !x.no?.includes(r.id)).map(r => { const n = plan.slice(); n[i] = { ...x, r: r.id, k: factor(r, x.s, o.goal), no: [...(x.no || []), x.r] }; return { n, t: total(n, o), v: rate(n, o) }; }).filter(y => y.t <= Math.max(o.budget, was)).sort((a, b) => a.v - b.v);
    return l[0]?.n || null;
  }
  const list = (plan, o) => { const n = needs(plan, o.people); return Object.keys(n).map(id => ({ id, need: n[id], ...buy(id, n[id], o.store) })).sort((a, b) => Object.keys(P).indexOf(a.id) - Object.keys(P).indexOf(b.id)); };
  const unit = id => { let b = null; for (const s in T[id]) if (s !== 'ara') for (const x of T[id][s]) { const v = x.price / x.g * 100; if (!b || v < b.v) b = { v, store: s, ...x }; } return b; };
  return { STORES, P, R, make, swap, list, total, macros, refresh, unit, prices: id => T[id] || {}, get at() { return at; } };
})();

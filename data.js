// Datos fijos de Gymbros: músculos, rangos, ejercicios, alimentos e iconos.

const MUSCLES = {
  pecho: 'Pecho', espalda: 'Espalda', trapecio: 'Trapecio', hombros: 'Hombros',
  biceps: 'Bíceps', triceps: 'Tríceps', antebrazo: 'Antebrazo', abdomen: 'Abdomen',
  gluteos: 'Glúteos', cuadriceps: 'Cuádriceps', femoral: 'Femoral', pantorrilla: 'Pantorrilla'
};

// id | nombre | músculos principales | secundarios | equipo | 1RM de élite ÷ peso corporal | parte del peso corporal que se mueve
const EXERCISES = {};
`press-banca|Press de banca|pecho|triceps,hombros|Barra|2
press-inclinado|Press inclinado con barra|pecho|hombros,triceps|Barra|1.65
press-mancuernas|Press con mancuernas|pecho|triceps,hombros|Mancuernas|0.85
press-inc-manc|Press inclinado con mancuernas|pecho|hombros,triceps|Mancuernas|0.75
aperturas|Aperturas en polea|pecho|hombros|Polea|0.55
pec-deck|Pec deck|pecho||Máquina|1.4
press-maquina|Press de pecho en máquina|pecho|triceps|Máquina|1.9
flexiones|Flexiones|pecho|triceps,hombros|Peso corporal|1.25|0.64
fondos|Fondos en paralelas|triceps,pecho|hombros|Peso corporal|1.95|0.95
dominadas|Dominadas|espalda|biceps,antebrazo|Peso corporal|1.85|0.95
jalon|Jalón al pecho|espalda|biceps|Polea|1.5
remo-barra|Remo con barra|espalda|biceps,trapecio|Barra|1.6
remo-mancuerna|Remo con mancuerna|espalda|biceps|Mancuernas|0.9
remo-polea|Remo sentado en polea|espalda|biceps,trapecio|Polea|1.6
pullover|Pullover en polea|espalda|triceps|Polea|0.8
peso-muerto|Peso muerto|espalda,gluteos,femoral|trapecio,antebrazo,cuadriceps|Barra|3
encogimientos|Encogimientos|trapecio|antebrazo|Barra|2.4
encog-manc|Encogimientos con mancuernas|trapecio|antebrazo|Mancuernas|0.95
face-pull|Face pull|hombros,trapecio||Polea|0.8
press-militar|Press militar|hombros|triceps|Barra|1.3
press-hombro-manc|Press de hombro con mancuernas|hombros|triceps|Mancuernas|0.6
elev-laterales|Elevaciones laterales|hombros||Mancuernas|0.3
elev-lat-polea|Elevación lateral en polea|hombros||Polea|0.28
pajaros|Pájaros|hombros|trapecio|Mancuernas|0.3
curl-barra|Curl con barra|biceps|antebrazo|Barra|0.9
curl-manc|Curl con mancuernas|biceps|antebrazo|Mancuernas|0.42
curl-martillo|Curl martillo|biceps,antebrazo||Mancuernas|0.45
curl-predicador|Curl predicador|biceps|antebrazo|Barra|0.75
curl-polea|Curl en polea|biceps|antebrazo|Polea|0.85
triceps-polea|Extensión de tríceps en polea|triceps||Polea|0.8
press-frances|Press francés|triceps||Barra|0.8
triceps-cabeza|Extensión sobre la cabeza|triceps||Mancuernas|0.55
press-cerrado|Press de banca cerrado|triceps|pecho|Barra|1.7
curl-muneca|Curl de muñeca|antebrazo||Barra|0.7
crunch-polea|Crunch en polea|abdomen||Polea|1.2
elev-piernas|Elevación de piernas|abdomen||Peso corporal|0.62|0.35
crunch|Crunch|abdomen||Peso corporal|0.55|0.3
rueda-abdominal|Rueda abdominal|abdomen|espalda|Peso corporal|0.9|0.5
sentadilla|Sentadilla|cuadriceps,gluteos|femoral|Barra|2.6
sentadilla-frontal|Sentadilla frontal|cuadriceps|gluteos,abdomen|Barra|2.1
prensa|Prensa de piernas|cuadriceps|gluteos,femoral|Máquina|5
hack|Hack squat|cuadriceps|gluteos|Máquina|3
extension-cuad|Extensión de cuádriceps|cuadriceps||Máquina|1.6
zancadas|Zancadas con mancuernas|cuadriceps,gluteos|femoral|Mancuernas|0.7
bulgara|Sentadilla búlgara|cuadriceps,gluteos|femoral|Mancuernas|0.65
rumano|Peso muerto rumano|femoral|gluteos,espalda|Barra|2.3
curl-femoral|Curl femoral|femoral||Máquina|1.2
hip-thrust|Hip thrust|gluteos|femoral|Barra|3.2
patada-gluteo|Patada de glúteo en polea|gluteos||Polea|0.6
abduccion|Abducción de cadera|gluteos||Máquina|1.7
pantorrilla-pie|Elevación de pantorrilla de pie|pantorrilla||Máquina|2.4
pantorrilla-sentado|Elevación de pantorrilla sentado|pantorrilla||Máquina|1.6`
  .split('\n').forEach(l => {
    const [id, name, m, s, eq, std, bw] = l.split('|');
    EXERCISES[id] = { id, name, m: m.split(','), s: s ? s.split(',') : [], eq, std: +std, bw: +(bw || 0) };
  });

const TEMPLATES = [
  { name: 'Empuje', ex: [['press-banca', 4, 8], ['press-inc-manc', 3, 10], ['press-militar', 3, 8], ['elev-laterales', 4, 15], ['triceps-polea', 3, 12]] },
  { name: 'Tirón', ex: [['dominadas', 4, 8], ['remo-barra', 4, 8], ['jalon', 3, 10], ['face-pull', 3, 15], ['curl-barra', 3, 10], ['curl-martillo', 3, 12]] },
  { name: 'Pierna', ex: [['sentadilla', 4, 6], ['rumano', 3, 8], ['prensa', 3, 12], ['curl-femoral', 3, 12], ['pantorrilla-pie', 4, 15]] },
  { name: 'Cuerpo completo', ex: [['sentadilla', 3, 8], ['press-banca', 3, 8], ['remo-polea', 3, 10], ['press-hombro-manc', 3, 10], ['hip-thrust', 3, 10], ['crunch-polea', 3, 15]] }
];

// nombre | kcal | proteína | carbos | grasa (por 100 g) | gramos por porción | porción. Valores aproximados.
const FOODS = `Pechuga de pollo cocida|165|31|0|3.6|150|1 pechuga
Muslo de pollo cocido|209|26|0|10.9|120|1 muslo
Carne de res magra|217|26|0|12|150|1 filete
Carne molida cocida|250|26|0|15|120|1 porción
Lomo de cerdo|196|27|0|9|150|1 porción
Jamón de pavo|104|17|4|2|40|2 lonjas
Tocino|541|37|1.4|42|16|2 tiras
Salmón cocido|206|22|0|12|150|1 filete
Tilapia cocida|128|26|0|2.7|150|1 filete
Atún en agua|116|26|0|0.8|120|1 lata
Camarones cocidos|99|24|0.2|0.3|100|1 porción
Huevo entero|155|13|1.1|11|50|1 unidad
Clara de huevo|52|11|0.7|0.2|33|1 clara
Tofu firme|144|17|3|9|100|1 porción
Proteína whey|400|78|8|6|30|1 scoop
Leche entera|61|3.2|4.8|3.3|250|1 vaso
Leche descremada|34|3.4|5|0.1|250|1 vaso
Yogur griego natural|73|10|3.6|2|170|1 envase
Queso fresco|264|18|3|20|30|1 tajada
Queso mozzarella|280|28|3|17|30|1 tajada
Requesón|98|11|3.4|4.3|100|1/2 taza
Arroz blanco cocido|130|2.7|28|0.3|160|1 taza
Arroz integral cocido|112|2.3|24|0.8|160|1 taza
Pasta cocida|158|5.8|31|0.9|180|1 plato
Quinoa cocida|120|4.4|21|1.9|160|1 taza
Avena en hojuelas|389|17|66|7|40|1/2 taza
Granola|471|10|64|20|50|1/2 taza
Pan blanco|265|9|49|3.2|30|1 rebanada
Pan integral|247|13|41|3.4|35|1 rebanada
Tortilla de maíz|218|5.7|45|2.9|28|1 unidad
Tortilla de harina|312|8|52|8|45|1 unidad
Arepa de maíz|219|5|46|1.5|100|1 unidad
Empanada de carne|290|9|28|16|100|1 unidad
Tamal|180|6|20|8|180|1 unidad
Papa cocida|87|1.9|20|0.1|170|1 mediana
Papas fritas|312|3.4|41|15|120|1 porción
Camote cocido|90|2|21|0.1|150|1 mediano
Yuca cocida|160|1.4|38|0.3|150|1 porción
Plátano maduro frito|236|1.4|36|11|100|1 porción
Patacones|280|1.5|40|13|100|3 unidades
Frijoles cocidos|127|8.7|23|0.5|130|3/4 taza
Lentejas cocidas|116|9|20|0.4|150|3/4 taza
Garbanzos cocidos|164|8.9|27|2.6|130|3/4 taza
Banano|89|1.1|23|0.3|118|1 unidad
Manzana|52|0.3|14|0.2|180|1 unidad
Naranja|47|0.9|12|0.1|140|1 unidad
Fresas|32|0.7|7.7|0.3|150|1 taza
Mango|60|0.8|15|0.4|165|1 taza
Papaya|43|0.5|11|0.3|145|1 taza
Piña|50|0.5|13|0.1|165|1 taza
Uvas|69|0.7|18|0.2|150|1 taza
Aguacate|160|2|8.5|15|70|1/2 unidad
Ensalada verde|20|1.4|3.6|0.2|100|1 plato
Brócoli cocido|35|2.4|7|0.4|100|1 taza
Tomate|18|0.9|3.9|0.2|120|1 unidad
Zanahoria|41|0.9|10|0.2|60|1 unidad
Almendras|579|21|22|50|28|1 puñado
Maní|567|26|16|49|28|1 puñado
Crema de cacahuate|588|25|20|50|32|2 cucharadas
Aceite de oliva|884|0|0|100|14|1 cucharada
Mantequilla|717|0.9|0.1|81|10|1 cucharadita
Pizza de queso|266|11|33|10|107|1 porción
Hamburguesa con queso|263|14|23|13|200|1 unidad
Hot dog|290|10|24|17|100|1 unidad
Sushi|145|5.5|24|3|180|6 piezas
Taco de carne|210|11|18|10|100|1 unidad
Burrito|206|9|25|8|250|1 unidad
Ceviche de pescado|85|13|5|1.2|200|1 plato
Chocolate negro|546|4.9|61|31|20|2 cuadros
Helado de vainilla|207|3.5|24|11|70|1 bola
Galletas dulces|480|6|68|20|30|3 unidades
Café con leche|40|2.2|3.5|2|240|1 taza
Jugo de naranja|45|0.7|10|0.2|250|1 vaso
Gaseosa|42|0|10.6|0|355|1 lata
Cerveza|43|0.5|3.6|0|355|1 lata`.split('\n').map(l => {
  const [n, kcal, p, c, f, g, u] = l.split('|');
  return { n, kcal: +kcal, p: +p, c: +c, f: +f, g: +g, u };
});

const HABITS = { creatina: ['pill', 'Creatina'], sueno: ['moon', 'Dormí 7 h o más'], pasos: ['walk', '10 000 pasos'], movilidad: ['stretch', 'Estiré'] };

const ICONS = {
  home: '<path d="M4 11.2 12 4l8 7.200V19a1.500 1.500 0 0 1-1.500 1.500H15v-5.500H9v5.500H5.500A1.500 1.500 0 0 1 4 19z"/>',
  fork: '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2 0-3-2-3-5.500S15.500 3 17 3z"/>',
  gym: '<path d="M8 12h8M6 6.500h2v11H6zM16 6.500h2v11h-2zM3 9.500v5M21 9.500v5"/>',
  people: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.3-3.800 3-6 6.500-6s6.200 2.200 6.500 6M16 4.800a3.300 3.300 0 0 1 0 6.400M18 14.300c2 .8 3.300 2.700 3.500 5.700"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  camera: '<path d="M4 7.500h3.500L9 5h6l1.500 2.500H20A1.500 1.500 0 0 1 21.500 9v9a1.500 1.500 0 0 1-1.500 1.500H4A1.500 1.500 0 0 1 2.500 18V9A1.500 1.500 0 0 1 4 7.500z"/><circle cx="12" cy="13" r="3.600"/>',
  text: '<path d="M4 6h16M4 12h16M4 18h9"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
  left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  drop: '<path d="M12 3c4 4.800 6.500 8 6.500 11.200a6.500 6.500 0 0 1-13 0C5.500 11 8 7.800 12 3z"/>',
  flame: '<path d="M12 3c.6 3.500 5.800 5.500 5.800 11A5.800 5.800 0 0 1 12 20.500 5.800 5.800 0 0 1 6.200 14c0-2.300 1.200-4 2.300-5 .2 1.700.8 2.700 1.800 3.200C10 8.500 10.300 5.500 12 3z"/>',
  trash: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 13h9.400l.8-13M10 11v5.500M14 11v5.500"/>',
  timer: '<circle cx="12" cy="13.500" r="7"/><path d="M12 13.500V9.500M9.500 3h5"/>',
  moon: '<path d="M20 14.500A8.300 8.300 0 0 1 9.500 4 8.300 8.300 0 1 0 20 14.500z"/>',
  pill: '<path d="M5.300 12.300 12.300 5.300a4.500 4.500 0 0 1 6.400 6.400l-7 7a4.500 4.500 0 0 1-6.400-6.400zM8.800 8.800l6.400 6.400"/>',
  walk: '<circle cx="13" cy="4.500" r="1.700"/><path d="m8 21 3-6-1.500-3 1-4.500L14 9l1 3 3 1M10.500 7.500 7.500 9.500 7 13M11 15l3 2 1 4"/>',
  stretch: '<circle cx="12" cy="5" r="2"/><path d="M4 8.500 12 10l8-1.500M12 10v5M7 21l5-6 5 6"/>',
  scale: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.500 11a4 4 0 0 1 7 0zM12 11l1-2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  spark: '<path d="M11 4c.8 4.500 2.500 6.200 7 7-4.500.8-6.200 2.500-7 7-.8-4.500-2.500-6.200-7-7 4.500-.8 6.200-2.500 7-7zM18.500 15.500c.3 1.700 1 2.300 2.500 2.500-1.500.3-2.200 1-2.500 2.500-.3-1.500-1-2.200-2.500-2.500 1.500-.2 2.200-.8 2.500-2.500z"/>',
  bolt: '<path d="M13 3 5.500 13.500H11L10 21l8-11h-5.500z"/>',
  trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 5.500H4.500c0 3 1.300 4.700 3.600 5M16 5.500h3.500c0 3-1.300 4.700-3.600 5M12 14v3.500M8.500 20.500h7"/>'
};

// Deportes: nombre, intensidad suave/media/fuerte en MET (aprox.), pasos por minuto y palabras que lo reconocen.
const SPORTS = {
  correr: ['Correr', [7, 9.8, 12], 160, 'corr|troté|trote|trot|running'],
  caminar: ['Caminar', [2.8, 3.8, 5], 105, 'camin|pase'],
  tenis: ['Tenis', [5, 7.3, 8.5], 60, 'tenis|tennis'],
  padel: ['Pádel', [4.5, 6, 8], 55, 'padel'],
  futbol: ['Fútbol', [5, 7, 10], 90, 'futbol|fulbito|futsal|soccer'],
  basquet: ['Básquet', [4.5, 6.5, 8], 80, 'basquet|basket|baloncesto'],
  voley: ['Vóley', [3, 4, 6], 0, 'voley|volley|voleibol'],
  bici: ['Bicicleta', [5, 7.5, 10], 0, 'bici|cicl|spinning|pedale'],
  nadar: ['Natación', [5, 7, 9.8], 0, 'nad|natacion|piscina'],
  boxeo: ['Boxeo', [5.5, 7.8, 10.5], 0, 'box|kick|muay|mma|karate|judo|jiu'],
  hiit: ['HIIT', [6, 8, 10], 0, 'hiit|crossfit|funcional'],
  cuerda: ['Saltar cuerda', [8.3, 11, 12], 0, 'cuerda|soga|comba'],
  eliptica: ['Elíptica', [4, 5, 7], 0, 'eliptica'],
  escaladora: ['Escaladora', [5, 8, 9.5], 0, 'escaladora|escaleras'],
  remo: ['Remo', [4.8, 7, 8.5], 0, 'remo|reme|kayak'],
  baile: ['Baile', [3.5, 5.5, 7.5], 0, 'bail|zumba|danza'],
  senderismo: ['Senderismo', [4.5, 6, 7.5], 95, 'sender|hiking|trek|montan'],
  escalada: ['Escalada', [5, 7, 8], 0, 'escalada|escale|boulder'],
  patinaje: ['Patinaje', [5, 7, 9], 0, 'patin|skate'],
  yoga: ['Yoga o pilates', [2.3, 3, 4], 0, 'yoga|pilates'],
  golf: ['Golf', [3.5, 4.3, 5], 60, 'golf'],
  otro: ['Otro deporte', [3.5, 5.5, 8], 0, '$^']
};
ICONS.pulse = '<path d="M3 12h4l2.500-6.500 4.500 13 2.500-6.500H21"/>';
ICONS.bell = '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4M12 5V3"/>';

ICONS.barcode = '<path d="M3.500 8V5.500A1.500 1.500 0 0 1 5 4h2.500M16.500 4H19a1.500 1.500 0 0 1 1.500 1.500V8M20.500 16v2.500A1.500 1.500 0 0 1 19 20h-2.500M7.500 20H5a1.500 1.500 0 0 1-1.500-1.500V16M7.500 8.500v7M10.500 8.500v7M13.500 8.500v7M16.500 8.500v7"/>';

ICONS.cart = '<path d="M3 4h2.500l2.300 11h10.400L20.500 7.500H6.300"/><circle cx="9" cy="19" r="1.500"/><circle cx="17" cy="19" r="1.500"/>';
ICONS.target = '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><circle cx="12" cy="12" r=".8"/>';
ICONS.sun = '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>';
ICONS.swap = '<path d="M4 8.500h14l-3.500-4M20 15.500H6l3.500 4"/>';
ICONS.pen = '<path d="M4 20l1-4.500L16.500 4a2 2 0 0 1 3 3L8 18.500z"/>';

// Recordatorios: icono, nombre, color y texto del botón al cumplirlo
const KINDS = {
  desayuno: ['sun', 'Desayuno', '#f0a500', 'Registrar'],
  almuerzo: ['fork', 'Almuerzo', '#18a874', 'Registrar'],
  cena: ['fork', 'Cena', '#2f8fff', 'Registrar'],
  creatina: ['pill', 'Creatina', '#8a5cf6', 'Ya la tomé'],
  agua: ['drop', 'Tomar agua', '#1fa8e8', 'Un vaso'],
  proteina: ['fork', 'Proteína', '#ff2d55', 'Listo'],
  vitaminas: ['pill', 'Vitaminas', '#f0a500', 'Listo'],
  entrenar: ['gym', 'Entrenar', '#2f8fff', 'Listo'],
  dormir: ['moon', 'Ir a dormir', '#7a7aff', 'Listo'],
  motivacion: ['spark', 'Motivación', '#ff2d55', 'Listo'],
  propositos: ['target', 'Propósitos de la semana', '#ff5a1f', 'Ponerlos'],
  otro: ['bell', 'Recordatorio', '#ff5a1f', 'Listo']
};
// Lo que se activa con "Activar todas": tipo → horas y días (0 = lunes)
const PACK = { desayuno: ['07:30'], almuerzo: ['12:30'], cena: ['19:00'], creatina: ['09:00'], agua: null, entrenar: ['17:00', [0, 1, 2, 3, 4]], motivacion: ['10:00'], dormir: ['22:00'], propositos: ['08:00', [0]] };

const MOTIVA = ['Nadie se arrepiente de haber entrenado. Hoy también cuenta.', 'No necesitas ganas, necesitas empezar. Diez minutos y ya estás dentro.', 'Lo que hagas hoy lo vas a ver en el espejo en un mes.', 'Una serie más que la semana pasada. Con eso basta para crecer.', 'La constancia le gana al talento cuando el talento falta al gym.', 'Come bien hoy. Tu entreno de mañana te lo va a agradecer.', 'No compitas con nadie. Bueno, sí: con tus amigos en la tabla.', 'El descanso también es entrenamiento. Duerme bien hoy.', 'GYMBRO no se nace, se llega. Una sesión más cerca.', 'Si hoy está pesado, baja el peso, pero no faltes.', 'Tu proteína no se va a comer sola.', 'Cada racha empezó con un día como hoy.', 'Pequeño y todos los días le gana a perfecto y a veces.', 'Tu yo de hace seis meses estaría orgulloso de ti.', 'Hoy no tiene que ser tu mejor entreno. Solo tiene que existir.', 'Toma agua, sal a caminar y sigue. Vas bien.', 'Lo difícil es ponerse los tenis. Lo demás sale solo.', 'Un mal día no borra tres semanas buenas.', 'Sube el volumen, cuida la técnica y dale.', 'La barra pesa igual para todos. Tú decides cuánto.', 'Mira tus propósitos de la semana. ¿Cuál tachas hoy?'];

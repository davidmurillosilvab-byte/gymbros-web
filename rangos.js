// Rangos: 9 niveles. Los ocho primeros tienen tres divisiones (III, II y I); GYMBRO es el tope.
const TIERS = [
  { n: 'Hierro', min: .01, c: '#7d808c' },
  { n: 'Bronce', min: 10, c: '#c0713a' },
  { n: 'Plata', min: 21, c: '#9db0c4' },
  { n: 'Oro', min: 33, c: '#eab020' },
  { n: 'Platino', min: 45, c: '#2fc4b2' },
  { n: 'Diamante', min: 57, c: '#6db8ff' },
  { n: 'Esmeralda', min: 69, c: '#1fb863' },
  { n: 'Campeón', min: 81, c: '#9a4dff' },
  { n: 'GYMBRO', min: 93, c: '#ff2f3f' }
];
const RANK = (() => {
  const TOP = TIERS.length - 1, ROMAN = ['III', 'II', 'I'];
  // Puntaje → { i: nivel, d: división 0-2, n: nombre, lv: paso total, p: avance dentro del paso, next: { n, min } }
  function of(score) {
    let i = -1; TIERS.forEach((t, n) => { if (score >= t.min) i = n; });
    if (i < 0) return { i, d: 0, n: 'Sin rango', lv: -1, p: 0, next: { n: 'Hierro III', min: TIERS[0].min } };
    if (i === TOP) return { i, d: 2, n: 'GYMBRO', lv: TOP * 3, p: 1, next: null };
    const a = TIERS[i].min, step = (TIERS[i + 1].min - a) / 3, d = Math.min(2, Math.floor((score - a) / step + 1e-9)), end = a + step * (d + 1);
    return { i, d, n: `${TIERS[i].n} ${ROMAN[d]}`, lv: i * 3 + d, p: Math.min(1, (score - a - step * d) / step), next: { n: d < 2 ? `${TIERS[i].n} ${ROMAN[d + 1]}` : i + 1 === TOP ? 'GYMBRO' : `${TIERS[i + 1].n} III`, min: end } };
  }

  // Una gema por rango, con alas que crecen. Se generan con resources/rangos-render.html
  const pips = d => `<svg viewBox="0 0 40 12" aria-hidden="true">${[0, 1, 2].map(k => `<path transform="translate(${8 + k * 12} 6)" d="M0-5 1.500-1.600 5.200-1.300 2.400 1.100 3.200 4.700 0 2.800-3.200 4.700-2.400 1.100-5.200-1.300-1.500-1.600z" fill="${k <= d ? '#ffbe1f' : 'var(--fill)'}" stroke="${k <= d ? '#a86a00' : 'var(--ink2)'}" stroke-width=".9" stroke-linejoin="round"/>`).join('')}</svg>`;
  const logo = (i, d, plain) => `<span class="badge${i < 0 ? ' none' : ''}" aria-hidden="true"><img src="rango-${Math.max(0, i)}.webp" alt="" width="384" height="432">${plain || i < 0 || i === TOP ? '' : pips(d)}</span>`;
  return { of, logo, TOP };
})();

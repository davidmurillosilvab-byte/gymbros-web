# Actualiza precios.json con los precios de las tiendas en línea de D1, Jumbo y Olímpica.
# Parte de precios.js (lista fija de productos). Lo que no responda conserva su último precio.
import datetime, json, os, re, sys, time, urllib.request

HOST = {'d1': 'domicilios.tiendasd1.com', 'jumbo': 'www.tiendasjumbo.co', 'olim': 'www.olimpica.com'}
base = json.loads(re.search(r'self\.PRECIOS = (\{.*\});', open('precios.js', encoding='utf-8').read(), re.S).group(1))
old = {}
if os.path.exists('precios.json'):
    prev = json.load(open('precios.json', encoding='utf-8'))
    old = {(r[1], r[4], r[5]): r[2] for r in prev['l']}
    for s, d in prev['at'].items():
        base['at'][s] = max(d, base['at'].get(s, ''))


def ask(store, skus):
    q = '&'.join(f'fq=skuId:{s}' for s in skus)
    req = urllib.request.Request(f'https://{HOST[store]}/api/catalog_system/pub/products/search?{q}&_from=0&_to=49', headers={'User-Agent': 'gymbros-precios/1.0', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.load(r)
    return {int(i['itemId']): i['sellers'][0]['commertialOffer'].get('Price') or 0 for p in data for i in p['items'] if i.get('sellers')}


today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-5))).date().isoformat()
for r in base['l']:
    r[2] = old.get((r[1], r[4], r[5]), r[2])
for store in HOST:
    rows = [r for r in base['l'] if r[1] == store and r[4]]
    got = {}
    try:
        for k in range(0, len(rows), 10):
            got.update(ask(store, [r[4] for r in rows[k:k + 10]]))
            time.sleep(1.5)
    except Exception as e:
        print(store, 'no respondió:', e)
    n = 0
    for r in rows:
        v = got.get(r[4], 0) * (r[3] / 1000 if r[6] else 1)
        # Un salto de más del doble o menos de la mitad casi siempre es un error de la tienda
        if v and r[2] / 2 < v < r[2] * 2:
            r[2] = round(v)
            n += 1
    print(f'{store}: {n} de {len(rows)}')
    if n >= len(rows) * .6:
        base['at'][store] = today
if base['at']['d1'] != today:
    print('::warning::Sin precios nuevos de D1')
json.dump(base, open('precios.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

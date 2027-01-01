"""Dessine les animaux du jeu depuis leur atelier.

    python3 scripts/animals/build.py              les 175
    python3 scripts/animals/build.py nuance,ploc  seulement ceux-là
    python3 scripts/animals/build.py portraits    rien que les portraits des menus

Pour chacun, deux images dans public/assets/animals/ : <id>.webp et <id>_chroma.webp (sa version chromatique).
Une image réunit ses planches l'une sous l'autre, dans cet ordre : au repos, en marche, endormi, content ; puis en vol,
pour ceux que creatures.json dit capables de voler (« flies »).
Une planche a huit lignes, une par direction (0 : de face, 2 : tourné vers la droite, 4 : de dos, 6 : vers la gauche),
et une colonne par image. S'y ajoutent les deux planches de portraits, dans l'ordre de data/creatures.json.

Le script met aussi à jour dans creatures.json ce qui se mesure sur le dessin : « frames » et « body ».
Les textes et les goûts s'y écrivent à la main ; ceux de l'atelier ne servent qu'à la première fois."""
import json, math, os, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image
from engine import Model, render
from creatures import ROSTER

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, '..', '..', 'public', 'assets')
ANIMALS = os.path.join(ASSETS, 'animals')
REGISTRY = os.path.join(ASSETS, 'data', 'creatures.json')

# Durée de chaque image, en soixantièmes de seconde.
RHYTHM = {'idle': [34, 9, 14, 9, 22, 5], 'walk': [5]*6, 'sleep': [32, 36], 'happy': [3, 2, 2, 3, 4, 4, 3, 2, 2, 3], 'fly': [4]*6}
STATES = list(RHYTHM)
# Toile de travail, et point du sol sous le milieu de l'animal.
SIZE, GROUND = (96, 112), (48, 88)
PORTRAIT, COLUMNS = 96, 14
FLYING = {e['id'] for e in json.load(open(REGISTRY, encoding='utf-8'))['creatures'] if e.get('flies')}
sin, pi = math.sin, math.pi


def pose(state, i):
    P = dict(anim='hop' if state == 'happy' else state, ph=0, ph2=0, walk=0, br=0, eye='open', sleep=False, air=0, z=0, sq=1, lag=0, sway=0, flap=0, cl=0, vol=0)
    if state == 'idle':
        P['br'] = [0, .6, 1, .6, 0, 0][i]; P['sway'] = [0, .5, 1, .5, 0, -.3][i]; P['ph2'] = i/6; P['cl'] = P['br']
        P['eye'] = 'closed' if i == 5 else 'open'
    if state == 'walk':
        P.update(ph=i/6, ph2=i/6, walk=1, lag=.35+.35*sin(2*pi*i/6))
    if state == 'sleep':
        P.update(sleep=True, eye='closed', br=i)
    if state == 'happy':
        t = [0, 0, .18, .36, .5, .62, .76, .9, 1, 1][i]; z = 4*t*(1-t)
        P.update(z=z*17, air=min(1, z*1.25), sq=[.88, .80, 1.1, 1.06, 1, 1, 1.04, 1.08, .82, .92][i], lag=[.2, .4, .9, .6, .1, -.2, -.4, -.5, .3, .1][i],
                 flap=[0, .1, .9, .4, 1, .3, 1, .4, .1, 0][i], sway=[0, 0, .5, 1, .5, -.5, -1, -.5, 0, 0][i], eye='happy' if 2 <= i <= 8 else 'open', ph2=i/10)
    if state == 'fly':
        # Les ailes montent, puis poussent vers le bas : le corps monte à son tour.
        beat = .5+.5*math.cos(2*pi*i/6); P.update(anim='hop', vol=1, air=1, flap=.3+.85*beat, z=2*(1-beat), sway=.5*sin(2*pi*i/6), lag=.3, ph2=i/6)
    return P


def frame(c, pal, state, i, direction, k=1.0, size=SIZE, origin=GROUND):
    P = pose(state, i)
    # Ceux-là vibrent sur place ; ceux d'après battent des ailes d'un mouvement régulier.
    if c['id'] in ('bourdine', 'clarine') and state != 'sleep': P['flap'] = [1, .1][i % 2]
    if c['id'] in ('echo', 'phalene', 'voltige') and state != 'sleep':
        n = len(RHYTHM[state]); P['flap'] = .5+.5*math.cos(2*pi*(i/n*(2 if state == 'happy' else 1))); P['ph2'] = i/n
        if state == 'idle': P.update(br=0, eye='open')
    m = Model(); m.detail = 3 if k > 1.5 else 1; s = P['sq']
    with m.push(scale=(1/math.sqrt(s), 1/math.sqrt(s), s)): c['fn'](m, P)
    # À égalité, la première couleur citée l'emporte : le trait, quand l'animal n'en choisit pas, vient en dernier.
    return render(m, direction, {**pal, 'line': pal.get('line', '#2a2036')}, size, origin, k, P['z'])


def spread(mask):
    """Première et dernière ligne (ou colonne) occupées."""
    at = np.where(mask)[0]; return int(at[0]), int(at[-1])


def sheet(c, pal, state):
    """La planche d'un état, la taille de ses cases, et combien de lignes y séparent le sol du bas."""
    n = len(RHYTHM[state]); images = [[frame(c, pal, state, i, d) for i in range(n)] for d in range(8)]
    seen = np.array([[f[..., 3] for f in row] for row in images]).any((0, 1)); top, bottom = spread(seen.any(1)); left, right = spread(seen.any(0))
    half = max(GROUND[0]-left, right+1-GROUND[0]); w = int(math.ceil(2*(half+1)/8)*8)
    below = bottom+1-GROUND[1]; h = int(math.ceil((GROUND[1]-top+below+2)/8)*8); y = GROUND[1]+below+1-h; x = GROUND[0]-w//2
    out = np.zeros((h*8, w*n, 4), np.uint8)
    for d in range(8):
        for i in range(n): out[d*h:(d+1)*h, i*w:(i+1)*w] = images[d][i][y:y+h, x:x+w]
    return out, [w, h, y+h-GROUND[1]], images


def measure(image):
    """Ce que l'on voit de lui debout : largeur, hauteur, et combien de lignes descendent plus bas que le sol sous son milieu."""
    (top, bottom), (left, right) = spread(image[..., 3].any(1)), spread(image[..., 3].any(0)); return [right-left+1, bottom-top+1, bottom+1-GROUND[1]]


def portrait(c, pal):
    """Pour les menus. Un petit animal y est agrandi, sans rattraper les grands : il remplit mieux son cadre."""
    big = dict(size=(200, 200), origin=(100, 150)); k = 2.35
    shot = lambda k: (lambda im: im.crop(im.getbbox()))(Image.fromarray(frame(c, pal, 'idle', 0, 7, k=k, **big)))
    side = max(shot(k).size); k *= min((92/side)**.5, 92/side); image = shot(k)
    if max(image.size) > 92: image = shot(k*92/max(image.size))
    out = Image.new('RGBA', (PORTRAIT, PORTRAIT)); out.paste(image, ((PORTRAIT-image.width)//2, PORTRAIT-2-image.height)); return out


def faces(i):
    """Ses deux portraits, sans refaire ses planches."""
    c = ROSTER[i]; return i, {'': portrait(c, c['pal']), '_chroma': portrait(c, c['chroma'])}


def one(i):
    c = ROSTER[i]; made = {}; states = [state for state in STATES if state != 'fly' or c['id'] in FLYING]
    for name, pal in (('', c['pal']), ('_chroma', c['chroma'])):
        sheets = [sheet(c, pal, state) for state in states]
        whole = np.zeros((sum(s.shape[0] for s, _, _ in sheets), max(s.shape[1] for s, _, _ in sheets), 4), np.uint8); y = 0
        for s, _, _ in sheets: whole[y:y+s.shape[0], :s.shape[1]] = s; y += s.shape[0]
        Image.fromarray(whole).save(os.path.join(ANIMALS, f"{c['id']}{name}.webp"), 'WEBP', lossless=True, quality=100, method=6, exact=False)
        made[name] = portrait(c, pal)
        if not name:
            frames = {state: size for state, (_, size, _) in zip(states, sheets)}
            still = sheets[0][2]; body = {'front': measure(still[0][0]), 'side': measure(still[2][0]), 'back': measure(still[4][0])}
    return i, made, frames, body


def gallery(name, faces, count):
    """La planche des portraits : les nouveaux prennent la place des anciens."""
    path = os.path.join(ANIMALS, f'portraits{name}.webp'); size = (COLUMNS*PORTRAIT, math.ceil(count/COLUMNS)*PORTRAIT); out = Image.new('RGBA', size)
    if os.path.exists(path): out.paste(Image.open(path).convert('RGBA'))
    for at, face in faces.items(): out.paste(face, (at % COLUMNS*PORTRAIT, at//COLUMNS*PORTRAIT))
    out.save(path, 'WEBP', lossless=True, quality=100, method=6, exact=False)


if __name__ == '__main__':
    if sys.argv[1:] == ['portraits']:
        order = [e['id'] for e in json.load(open(REGISTRY, encoding='utf-8'))['creatures']]
        with Pool(os.cpu_count()) as pool: done = pool.map(faces, range(len(ROSTER)), chunksize=1)
        for name in ('', '_chroma'): gallery(name, {order.index(ROSTER[i]['id']): made[name] for i, made in done}, len(order))
        sys.exit(print(len(done), 'portraits dessinés'))
    only = sys.argv[1].split(',') if len(sys.argv) > 1 else None
    chosen = [i for i, c in enumerate(ROSTER) if not only or c['id'] in only]; os.makedirs(ANIMALS, exist_ok=True)
    registry = json.load(open(REGISTRY, encoding='utf-8')); entries = registry['creatures']; known = {e['id']: e for e in entries}
    with Pool(os.cpu_count()) as pool: done = pool.map(one, chosen, chunksize=1)
    for i, _, frames, body in done:
        c = ROSTER[i]
        if c['id'] not in known:
            known[c['id']] = dict(id=c['id'], name=c['name'], category=c['animal'], description=c['text'], home=c['biome'], rarity=c['rarity'], traits=c['traits'], speed=c['speed'], favoriteFood=c['food']); entries.append(known[c['id']])
        known[c['id']].update(frames=frames, body=body)
    order = [e['id'] for e in entries]
    for name in ('', '_chroma'): gallery(name, {order.index(ROSTER[i]['id']): made[name] for i, made, _, _ in done}, len(order))
    head = ''.join(f'  {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)},\n' for k, v in registry.items() if k != 'creatures')
    with open(REGISTRY, 'w', encoding='utf-8') as out: out.write('{\n'+head+'  "creatures": [\n'+',\n'.join('    '+json.dumps(e, ensure_ascii=False) for e in entries)+'\n  ]\n}\n')
    print(len(done), 'animaux dessinés')

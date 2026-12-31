"""Les portraits des familles : les petits marcheurs, affinés en double définition, chez eux, au milieu des meubles et des décors du jeu."""
import json
from pathlib import Path
import numpy as np
from PIL import Image
from marcheurs import marcheur
from pinceau import R, mix

RACINE = Path(__file__).resolve().parents[2] / 'public/assets'
L, H = 176, 88
MUR = 50  # le bas du mur
PIEDS = 82  # où se posent les pieds

def _decors():
    trouve = {}
    def fouille(o):
        for v in (o.values() if isinstance(o, dict) else o if isinstance(o, list) else ()): fouille(v)
        if isinstance(o, dict) and 'id' in o and 'file' in o: trouve[o['id']] = o
    fouille(json.loads((RACINE / 'data/items.json').read_text()))
    return trouve
DECORS = _decors()
Y, X = np.mgrid[0:H, 0:L]

def image(chemin): return Image.open(RACINE / chemin).convert('RGBA')

def objet(nom, pas=0):
    d = DECORS[nom]; im = image(d['file']); l, h = d.get('frameWidth', im.width), d.get('frameHeight', im.height)
    return im.crop((pas * l, 0, pas * l + l, h))

# ── les personnes ──

def affine(a):
    """Double la définition en arrondissant les marches d'escalier (EPX) : aucune couleur ne s'ajoute."""
    a = a.astype(np.int64); a[a[..., 3] < 255] = 0; v = (a[..., 0] << 24) | (a[..., 1] << 16) | (a[..., 2] << 8) | a[..., 3]
    p = np.pad(v, 1); haut, bas, gauche, droite = p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]; o = np.zeros((v.shape[0] * 2, v.shape[1] * 2), np.int64)
    o[::2, ::2] = np.where((gauche == haut) & (gauche != bas) & (haut != droite), haut, v)
    o[::2, 1::2] = np.where((haut == droite) & (haut != gauche) & (droite != bas), droite, v)
    o[1::2, ::2] = np.where((bas == gauche) & (bas != droite) & (gauche != haut), gauche, v)
    o[1::2, 1::2] = np.where((droite == bas) & (droite != haut) & (bas != gauche), droite, v)
    return np.stack([(o >> k) & 255 for k in (24, 16, 8, 0)], -1).astype('u1')

def personne(p, pose='S'):
    """Quelqu'un, de face (S) ou un peu tourné vers sa droite ou sa gauche (SE, SO), avec un sourire et un éclat dans les yeux."""
    d = 'S' if pose == 'S' else 'SE'; verres = p.get('lunettes'); a = affine(marcheur({**p, 'lunettes': None}, d, 0)); crane = 15 if p['corps'] == 'e' else 9
    for x in ((9, 14) if d == 'S' else (12, 16)):
        y = 2 * (crane + 9) + 1; a[y:y + 2, 2 * (4 + x) + (1 if x < 12 else 0), :3] = (255, 255, 255)
    if not p.get('barbe') and not p.get('moustache'):
        x0 = 2 * 4 + (23 if d == 'S' else 28); y = 2 * (crane + 12) + 1; levre = mix(R[p['peau']][0], (196, 64, 64), .3)
        for x in range(-1, 3): a[y, x0 + x, :3] = levre
        for x in (-2, 3): a[y - 1, x0 + x, :3] = levre
    if verres:
        # de fines montures rondes, un pont, et une branche vers l'oreille
        y = 2 * (crane + 9) - 1; fonce_, clair = R[verres][1], R[verres][2]; ronds = ((22, 30), (33, 41)) if d == 'S' else ((28, 36), (38, 44))
        for g, b in ronds:
            for x in range(g + 1, b): a[y, x, :3] = clair; a[y + 8, x, :3] = fonce_
            for k in range(y + 1, y + 8): a[k, g, :3] = clair; a[k, b, :3] = fonce_
        for x in range(ronds[0][1], ronds[1][0] + 1): a[y + 3, x, :3] = fonce_
        if d == 'SE': a[y + 3, 24:28, :3] = fonce_
    im = Image.fromarray(a); return im.transpose(Image.FLIP_LEFT_RIGHT) if pose == 'SO' else im

# ── les lieux ──

def fonce(scene, masque, k):
    a = np.array(scene); a[masque, :3] = (a[masque, :3] * k).astype('u1'); scene.paste(Image.fromarray(a))
def ombre(scene, x, y, rx, ry, k): fonce(scene, ((X + .5 - x) / rx) ** 2 + ((Y + .5 - y) / ry) ** 2 < 1, k)
def colle(scene, im, x, y):
    calque = Image.new('RGBA', scene.size); calque.paste(im, (int(x), int(y))); scene.alpha_composite(calque)
def pave(scene, nom, haut, bas, dx=0, dy=0):
    im = np.array(image(f'environment/{nom}.png'))[..., :3]; a = np.array(scene); h, l = im.shape[:2]; m = (Y >= haut) & (Y < bas); a[m, :3] = im[(Y[m] - haut + dy) % h, (X[m] + dx) % l]; scene.paste(Image.fromarray(a))

def pose(scene, nom, x, y, pas=0):
    im = objet(nom, pas)
    if DECORS[nom].get('mount') != 'wall' and not nom.startswith(('rug_', 'home_rug', 'picnic_')):
        b = im.getbbox(); ombre(scene, x + 4, y - 2, (b[2] - b[0]) / 2 + 2, 5, .7)
    colle(scene, im, round(x - im.width / 2), y - im.height)

def dedans(mur, sol):
    s = Image.new('RGBA', (L, H), (0, 0, 0, 255)); pave(s, mur, 0, MUR, 8, 32 - MUR % 32); pave(s, sol, MUR, H)
    for y in range(8): fonce(s, Y == y, .74 + .032 * y)
    a = np.array(s)
    for i, c in enumerate(((92, 54, 34), (214, 154, 96), (178, 114, 64), (160, 100, 56), (92, 54, 34))): a[MUR - 5 + i, :, :3] = c
    s = Image.fromarray(a); fonce(s, (Y >= MUR) & (Y < MUR + 3), .72); return s

def dehors(sol): s = Image.new('RGBA', (L, H), (0, 0, 0, 255)); pave(s, sol, 0, H, 20, 10); return s

def plage(horizon=40):
    s = dehors('beach_sand_tile'); eau = Image.new('RGBA', (L, H), (0, 0, 0, 255)); pave(eau, 'beach_sea_tile', 0, H, 14); a, e = np.array(s), np.array(eau)
    bord = horizon + 2.4 * np.sin(X * .11) + 1.2 * np.sin(X * .29 + 1); a[Y < bord] = e[Y < bord]; a[(Y >= bord) & (Y < bord + 2.2), :3] = (240, 252, 248); m = (Y >= bord + 2.2) & (Y < bord + 7); a[m, :3] = (a[m, :3] * .84).astype('u1'); return Image.fromarray(a)

PRE, BOIS = lambda: dehors('ground_tile'), lambda: dehors('forest_ground_tile')
FETE, ALPAGE, CAVERNE = lambda: chemin(PRE(), 58), lambda: dehors('alp_ground_tile'), lambda: dehors('cave_ground_tile')
NEIGE, CENDRE = lambda: chemin(dehors('seasons/alp_ground_winter'), 66, 'snow_path_tile'), lambda: dehors('ash_ground_tile')
def chemin(s, haut=68, nom='path_tile'):
    """Une bande de chemin au premier plan, au bord irrégulier."""
    c = Image.new('RGBA', (L, H), (0, 0, 0, 255)); pave(c, nom, 0, H, 6); a, b = np.array(s), np.array(c); bord = haut + 1.6 * np.sin(X * .13 + 1) + 1.1 * np.sin(X * .37); m = Y > bord; a[m] = b[m]; m = (Y > bord - 1.5) & (Y <= bord); a[m, :3] = (a[m, :3] * .8).astype('u1'); return Image.fromarray(a)
# pour chaque famille : le lieu, ce qui est derrière elle, ce qui est devant (objet, x, y du pied), et comment chacun se tient
FAMILLES = {
 'modest': [
  (plage, [('rowboat', 36, 58), ('buoy', 128, 26), ('barrel', 150, 64)], [('seashells', 22, 86)], 'S', 'SO'),
  (PRE, [('tree', 88, 44), ('tent_green', 30, 66), ('guitar', 154, 62)], [('campfire', 150, 87)], 'SE', 'S'),
  (PRE, [('rose_arch_pink', 88, 64), ('bush_rose_white', 28, 48), ('bush_hydrangea_blue', 148, 48)], [('bed_tulips', 26, 82), ('barrow', 152, 84)], 'S', 'S'),
  (lambda: dedans('wall_leaf', 'floor_wood'), [('home_fireplace', 34, 60), ('picture_woods', 102, 30), ('home_lamp', 136, 60), ('armchair_red', 156, 74)], [], 'SE', 'SO'),
  (lambda: dedans('wall_sky', 'floor_tiles'), [('stove', 22, 60), ('sink', 56, 60), ('home_window', 106, 40), ('fridge_mint', 152, 62)], [('toy_blocks', 150, 84)], 'S', 'SO'),
  (lambda: dedans('wall_plain', 'floor_wood'), [('home_window', 88, 40), ('home_plant', 20, 62), ('home_picture', 40, 28), ('gift_quilt', 148, 60)], [('luggage', 26, 84), ('luggage', 152, 78)], 'SE', 'S'),
 ],
 'average': [
  (lambda: dedans('wall_leaf', 'floor_wood'), [('home_shelf', 32, 60), ('home_shelf', 146, 60), ('home_window', 88, 40)], [('book_pile', 152, 84)], 'S', 'S'),
  (PRE, [('bush_lilac', 88, 40), ('bush_rose', 34, 44), ('gift_birdhouse', 22, 72), ('bench', 146, 62)], [('bed_daisies', 150, 86)], 'SE', 'SO'),
  (lambda: dedans('wall_sky', 'floor_light'), [('aquarium', 32, 62), ('picture_sea', 88, 30), ('home_plant', 154, 64), ('chair_blue', 132, 58)], [], 'S', 'SO'),
  (lambda: dedans('wall_bricks', 'floor_herringbone'), [('piano', 34, 64), ('picture_ball', 88, 32), ('gramophone', 134, 60), ('guitar', 158, 66)], [], 'SE', 'S'),
  (BOIS, [('pine', 20, 58), ('tree', 84, 34), ('pine', 164, 44), ('tent_red', 142, 66)], [('campfire', 28, 87)], 'S', 'S'),
  (lambda: dedans('wall_stars', 'floor_wood'), [('home_lights', 88, 26), ('home_jukebox', 28, 66), ('home_gumball', 142, 62), ('home_stool', 160, 74)], [], 'S', 'SO'),
 ],
 'wealthy': [
  (lambda: dedans('wall_stripes', 'floor_herringbone'), [('home_sofa', 46, 62), ('picture_sea', 88, 28), ('home_lamp', 134, 62), ('vase_red', 158, 66)], [], 'S', 'SO'),
  (lambda: dedans('wall_planks', 'floor_wood'), [('gift_clock', 22, 64), ('wall_map', 72, 34), ('home_shelf', 142, 60)], [('home_globe', 24, 86)], 'SE', 'S'),
  (PRE, [('fence', 40, 40), ('fence', 72, 40), ('fence', 104, 40), ('fence', 136, 40), ('hay_bale', 26, 66), ('weather_vane', 152, 68)], [('milk_can', 28, 84)], 'S', 'SO'),
  (lambda: dedans('wall_stars', 'floor_carpet'), [('desk', 32, 62), ('wall_map', 98, 34), ('telescope', 150, 66)], [], 'SE', 'S'),
  (lambda: dedans('wall_rose', 'floor_herringbone'), [('piano', 34, 64), ('wall_mirror', 88, 38), ('candelabra', 134, 58), ('vase_violet', 156, 66)], [], 'S', 'SO'),
  (plage, [('palm_dwarf', 26, 64), ('parasol', 148, 62)], [('deckchair', 152, 87)], 'SE', 'S'),
 ],
 'patron': [
  (lambda: dedans('wall_rose', 'floor_chess'), [('gold_statue', 28, 66), ('wall_mirror', 88, 38), ('candelabra', 130, 58), ('armchair_violet', 154, 72)], [], 'S', 'S'),
  (lambda: dedans('wall_stripes', 'floor_carpet'), [('home_fireplace', 38, 62), ('picture_woods', 104, 30), ('gift_clock', 150, 66)], [], 'S', 'SO'),
  (PRE, [('yard_fountain', 88, 62), ('hedge_bloom', 14, 36), ('hedge_bloom', 162, 36), ('streetlamp_black', 24, 72), ('streetlamp_black', 152, 72)], [], 'SE', 'SO'),
  (PRE, [('hedge', 28, 38), ('hedge', 60, 38), ('hedge', 92, 38), ('hedge', 124, 38), ('hedge', 156, 38), ('topiary_spiral', 24, 72), ('topiary_ears', 152, 72)], [], 'S', 'S'),
  (lambda: dedans('wall_pokeball', 'floor_chess'), [('gold_luckycat', 28, 66), ('wall_mirror', 88, 38), ('prize_koban', 148, 66)], [], 'S', 'SO'),
  (lambda: dedans('wall_rose', 'floor_light'), [('armchair_violet', 26, 66), ('home_window', 88, 40), ('dresser_blue', 148, 60)], [('tea_table', 152, 86)], 'SE', 'S'),
 ],
}
# ceux de l'histoire, dans l'ordre de src/story/cast.ts : chacun à l'endroit qui lui ressemble
AMIS = [
 (lambda: dedans('wall_planks', 'floor_wood'), [('home_fireplace', 38, 62), ('home_window', 118, 40), ('armchair_green', 146, 72)], [], 'S'),
 (PRE, [('fence', 24, 46), ('fence', 56, 46), ('fence', 88, 46), ('fence', 120, 46), ('fence', 152, 46), ('lantern', 38, 72)], [('mailbox', 130, 80)], 'S'),
 (PRE, [('tree', 36, 58), ('fence', 88, 46), ('fence', 120, 46), ('fence', 152, 46), ('toy_train', 134, 72)], [], 'S'),
 (lambda: dedans('wall_bricks', 'floor_wood'), [('desk', 38, 62), ('home_picture', 82, 30), ('picture_woods', 122, 32), ('photo_tripod', 140, 72)], [], 'S'),
 (lambda: dedans('wall_rose', 'floor_wood'), [('gift_armchair', 40, 70), ('home_window', 88, 40), ('home_clock', 132, 38), ('tea_table', 136, 74)], [], 'S'),
 # le hameau et la route : le marchand à son étal, la mamie et ses courgettes, la lavandière et ses draps, la marcheuse au carrefour, le lecteur sur son banc, la dame et sa radio, le capitaine et sa barque
 (PRE, [('market_stall_open', 34, 70), ('market_stall_open', 146, 58)], [('crate_red', 150, 84)], 'S'),
 (PRE, [('fence', 24, 40), ('fence', 56, 40), ('fence', 88, 40), ('fence', 120, 40), ('fence', 152, 40), ('veg_patch_3', 40, 74)], [('courgette_crate', 146, 82)], 'S'),
 (PRE, [('hamlet_washing', 88, 54, 1)], [('laundry_basket', 134, 84)], 'S'),
 (lambda: chemin(PRE()), [('tree', 146, 46), ('signpost', 40, 66)], [('pebbles', 52, 74, 3)], 'S'),
 (PRE, [('tree', 88, 40), ('bench', 40, 62), ('bush_lilac', 144, 52)], [('book_pile', 142, 82)], 'S'),
 (lambda: dedans('wall_rose', 'floor_herringbone'), [('gramophone', 34, 62), ('wall_mirror', 88, 38), ('vase_violet', 134, 60), ('armchair_violet', 154, 74)], [], 'S'),
 (plage, [('rowboat', 36, 60), ('buoy', 122, 28), ('barrel', 146, 62)], [('inn_stormlamp', 132, 84)], 'S'),
 # un habitant par lieu
 (BOIS, [('pine', 18, 60), ('great_tree', 88, 40), ('pine', 160, 56)], [('fern', 140, 84), ('mushrooms', 34, 82)], 'S'),
 (lambda: plage(34), [('lifeguard_chair', 36, 72), ('parasol', 146, 58)], [('swim_ring', 142, 86)], 'S'),
 (FETE, [('fair_cans', 30, 58), ('fair_garland', 88, 34), ('fair_cart', 148, 66)], [('fair_bunch', 142, 88)], 'S'),
 (ALPAGE, [('alp_spire', 24, 46), ('alp_chalet', 142, 54), ('alp_drystone', 44, 66)], [('hay_bale', 140, 82)], 'S'),
 (CAVERNE, [('cave_shroom_giant', 24, 58), ('cave_wagon', 142, 62), ('cave_geode', 100, 34)], [('cave_tools', 34, 84)], 'S'),
 (NEIGE, [('frost_chalet', 38, 64), ('snowy_pine', 150, 56)], [('frost_cocoa', 134, 84)], 'S'),
 (CENDRE, [('volc_brazier', 26, 66), ('volc_obsidian', 88, 38), ('volc_rock_big', 150, 50)], [('barrel', 148, 80)], 'S'),
]

def scene(lieu, gens):
    fond, derriere, devant, *poses = lieu; s = fond()
    for o in sorted(derriere, key=lambda o: (DECORS[o[0]].get('mount') != 'wall', o[2])): pose(s, *o)
    n = len(gens)
    for i, (qui, sens) in enumerate(zip(gens, poses)):
        im = personne(qui, sens); x = L // 2 + round((i - (n - 1) / 2) * 42); bas = im.getbbox()[3]; y = PIEDS + (2 if qui['corps'] == 'e' else 0)
        ombre(s, x + 3, y - 2, 19, 5, .62); colle(s, im, x - 32, y - bas)
    for o in sorted(devant, key=lambda o: o[2]): pose(s, *o)
    return s

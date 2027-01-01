"""Les 175 animaux de La Clairière : pour chacun, ses volumes (fn), ses couleurs (pal, puis chroma pour la version chromatique) et ses textes."""
import math
from functools import partial
import numpy as np
from engine import Model, BOX
S2 = (-1, 1)
sin, cos, pi = math.sin, math.cos, math.pi


def eyes(m, W, P, f=.84, s=.50, u=.16, kind='eye', col=None):
    k = {'open': kind, 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(W, (f, d*s, u), k, col if k == kind else None)


def leg(m, f, s, top, r, mat, P, idx, part, foot=None, amp=2.6, lift=2.2, fr=None):
    """patte : idx = decalage de phase dans la marche"""
    a = 2*pi*(P['ph']+idx); df = sin(a)*amp*P['walk']; du = max(0, cos(a))*lift*P['walk']
    if P['anim'] == 'hop' and P['air'] > .2: df += (1.6 if f > 0 else -1.6)*P['air']; du -= .6*P['air']
    fr = fr or r*1.12
    m.taper((f, s, top), (f+df, s, fr+du), r, fr*.95, mat, part, n=4)
    m.ell((f+df+.5, s, fr*.85+du), (fr*1.25, fr*1.02, fr*.85), foot or mat, part)


# ------------------------------------------------------------------ FORET
def pissenlievre(m, P):
    b = P['br']; w = P['ph']*2*pi
    if P['sleep']:
        m.ell((-1.5, 0, 4.2+b*.35), (6.6, 5.4, 4.6+b*.4), 'fur', 'body')
        puff(m, (-8, 0, 5), 3.1); collar(m, (3.2, 0, 4.6), 5.0, 58)
        with m.push((5.4, 0, 5.4), ('s', 24)): H = m.ell((0, 0, 0), (5.2, 5.4, 4.7), 'fur', 'head', pat=muzzle('cream'))
        for d in S2: ear(m, (3.4, d*2.6, 9.2), (-5.0, d*6.2, 7.4), 1.6, d)
        for d in S2: m.ell((8.0, d*2.6, 1.3), (2.1, 1.4, 1.2), 'cream', 'paw')
    else:
        g = max(0, sin(w))*2.2*P['walk']; tip = sin(w)*7*P['walk']
        with m.push((0, 0, g), ('s', tip)):
            m.ell((-2, 0, 6.8+b*.3), (5.6, 4.8, 5.2+b*.3), 'fur', 'body', pat=lambda f, s, u: [((u < -.45), 'cream')])
            puff(m, (-7.6, 0, 7.6), 3.0); collar(m, (2.0, 0, 10.0), 4.6, 28)
            with m.push((3.0, 0, 14.2+b*.5), ('s', -tip*.5)):
                H = m.ell((0, 0, 0), (5.7, 5.7, 5.2), 'fur', 'head', pat=muzzle('cream'))
                lag = P['lag']
                for d in S2: ear(m, (-1.0, d*2.4, 4), (-3.4-lag*4, d*(3.9+lag*1.2), 14.6-lag*3.2), 1.75, d)
        for d in S2:
            leg(m, 2.6, d*2.5, 5+g, 1.35, 'fur', P, 0, f'lf{d}', 'cream', amp=2.8)
            leg(m, -3.6, d*3.7, 5+g, 2.0, 'fur', P, .5, f'lb{d}', 'cream', amp=2.4, fr=1.8)
    eyes(m, H, P, s=.56, u=.34, col='leaf'); m.decal(H, (.98, 0, .06), 'nose', 'pink')


def muzzle(mat, lim=-.18):
    return lambda f, s, u: [((f > .45) & (u < lim+.22*(1-abs(s)*2.4)) & (abs(s) < .55), mat)]


def puff(m, c, r):
    m.ell(c, r, 'seed', 'tail')
    rng = [(1,0,0),(-1,0,.2),(0,1,.2),(0,-1,.2),(0,0,1),(-.6,.6,.6),(-.6,-.6,.6),(-.7,.6,-.4),(-.7,-.6,-.4)]
    for d in rng:
        d = np.array(d)/np.linalg.norm(d); m.ell(np.array(c)+d*(r+.55), .75, 'seed', 'tail')
    m.ell((c[0]+1.5, c[1], c[2]-.8), r*.55, 'leaf', 'tail')


def collar(m, c, r, tilt):
    with m.push(c, ('s', tilt)):
        for i in range(14):
            a = 2*pi*i/14
            m.ell((0, cos(a)*r*.92, sin(a)*r*.92), (.95, 1.35, 1.35), 'petal' if i % 2 else 'petal2', 'collar')


def ear(m, p0, p1, r, d):
    m.taper(p0, p1, r*.8, r*.75, 'fur', f'ear{d}', n=9, bend=(0, d*.5, 0), mats=lambda t: 'leaf' if t > .68 else 'fur')


def chabricot(m, P):
    b = P['br']; w = P['ph']*2*pi
    coat = lambda f, s, u: [((u < -.35), 'cream'), ((u > .35) & (f < .3), 'blush')]
    if P['sleep']:
        m.ell((-1, 0, 4+b*.35), (7, 6, 4.4+b*.4), 'fur', 'body', pat=coat)
        tail = [(-6.5, -2, 2.6), (-4, 6.2, 2.4), (4, 7.6, 2.2)]
        for a, c in zip(tail, tail[1:]): m.taper(a, c, 1.6, 1.5, 'fur', 'tail', n=7, bend=(-1, 1, 0))
        leaf(m, (6.2, 7.6, 2.8), 0, 1.0)
        H = cathead(m, (5.2, -1.2, 5.0), 0, .92)
    else:
        bob = abs(sin(w))*.9*P['walk']
        m.ell((-1.6, 0, 6.6+bob+b*.25), (6.0, 4.4, 4.2+b*.3), 'fur', 'body', pat=coat)
        sw = sin(w+.6)*1.8*P['walk'] + P['sway']*1.6
        m.taper((-6.8, 0, 7.6+bob), (-10.4, sw, 12.4+bob), 1.35, 1.25, 'fur', 'tail', n=7, bend=(-1.8, 0, -.6))
        m.taper((-10.4, sw, 12.4+bob), (-8.6, sw*1.4, 16.6+bob), 1.2, .9, 'fur', 'tail', n=6, bend=(-1, 0, .4), mats=lambda t: 'stem' if t > .6 else 'fur')
        leaf(m, (-7.0, sw*1.4, 17.4+bob), 25, 1.0)
        H = cathead(m, (4.2, 0, 11.4+bob*.8+b*.5), 0, 1)
        for i, (f, d) in enumerate(((2.8, 1), (2.8, -1), (-5, 1), (-5, -1))):
            leg(m, f, d*2.5, 5.4+bob, 1.5, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'cream')
    eyes(m, H, P, s=.56, u=.36, col='leaf'); m.decal(H, (.98, 0, .06), 'dot', 'nose')
    for d in S2: m.decal(H, (.78, d*.70, -.02), 'dot2', 'blush')


def leaf(m, c, tilt, k):
    with m.push(c, ('s', tilt)):
        m.ell((1.2*k, 0, 0), (2.7*k, 1.7*k, .75*k), 'leaf', 'leaf', pat=lambda f, s, u: [(abs(s) < .18, 'leaf2')])


def cathead(m, c, tilt, k):
    with m.push(c, ('s', tilt)):
        H = m.ell((0, 0, 0), (5.6*k, 6.4*k, 5.3*k), 'fur', 'head', pat=lambda f, s, u: [((f > .55) & (u < -.2) & (abs(s) < .5), 'cream'), ((abs(s) < .13) & (u > .55), 'blush')])
        for d in S2:
            m.taper((-.6, d*4.1*k, 3.0*k), (-.9, d*5.6*k, 8.0*k), 2.2*k, .5, 'fur', f'ear{d}', n=7)
            m.taper((.7, d*4.2*k, 3.6*k), (.2, d*5.4*k, 6.6*k), 1.3*k, .4, 'blush', f'ear{d}', n=5)
        m.taper((-.4, 0, 4.8*k), (-1.0, .4, 7.4*k), .7, .6, 'stem', 'stem', n=4)
    return H


def queue_souple(m, A, B, C_, D, r, mats, n=22, fondu=.26, part='tail', pat=None):
    """queue d'un seul trait souple : elle nait dans la croupe (meme piece que le corps, sans contour) et s'affine."""
    for i in range(n):
        t = i/(n-1); u = 1-t; p = tuple(u**3*A[k]+3*u*u*t*B[k]+3*u*t*t*C_[k]+t**3*D[k] for k in range(3))
        m.ell(p, max(.6, r(t)), mats(t), 'body' if t < fondu else part, pat=pat(t) if pat else None)


def brumelou(m, P):
    b = P['br']; w = P['ph']*2*pi
    if P['sleep']:
        m.ell((-1, 0, 4.4+b*.35), (7.4, 6, 4.8+b*.4), 'fur', 'body', pat=lambda f, s, u: [(u < -.4, 'mist')])
        m.taper((-7, -1, 3.4), (3.4, 7.4, 3.0), 2.4, 2.9, 'fur', 'tail', n=10, bend=(-2.4, 4.0, 0), mats=lambda t: 'mist' if t > .62 else 'fur')
        H = wolfhead(m, (6.2, 0, 4.8), -14, .94)
    else:
        bob = abs(sin(w))*.9*P['walk']
        m.ell((-2.2, 0, 7.6+bob+b*.2), (6.4, 4.2, 4.3+b*.3), 'fur', 'body', pat=lambda f, s, u: [(u < -.45, 'mist')])
        m.ell((2.6, 0, 8.6+bob+b*.3), (3.9, 4.6, 4.8+b*.3), 'mist', 'chest', pat=lambda f, s, u: [((u > .30) | (f < -.35), 'mane')])
        sw = sin(w+.4)*1.8*P['walk'] + P['sway']*2.0
        queue_souple(m, (-5.6, 0, 8.4+bob), (-9.4, sw*.1, 7.8+bob), (-12.4, .8+sw*.5, 10.0+bob), (-10.8, 2.0+sw*1.0, 14.6+bob), lambda t: 2.1+.9*sin(pi*min(1, max(0, t-.1)*1.2))-.9*max(0, t-.8)/.2, lambda t: 'mist' if t > .72 else 'fur', n=18, fondu=.24)
        H = wolfhead(m, (5.0, 0, 13.0+bob*.8+b*.5), 0, 1)
        for i, (f, d) in enumerate(((3.0, 1), (3.0, -1), (-6, 1), (-6, -1))):
            leg(m, f, d*2.5, 6.4+bob, 1.6, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'mist')
    eyes(m, H, P, f=.80, s=.58, u=.38, col='amber')


def wolfhead(m, c, tilt, k):
    with m.push(c, ('s', tilt)):
        H = m.ell((0, 0, 0), (5.2*k, 5.8*k, 5.0*k), 'fur', 'head', pat=lambda f, s, u: [((u < -.05+abs(s)*.15) & (f > -.1), 'mist'), ((abs(s) < .15) & (u > .3) & (f > 0), 'mane')])
        N = m.ell((5.0*k, 0, -1.5*k), (2.9*k, 2.1*k, 1.75*k), 'mist', 'snout')
        for d in S2:
            m.taper((-1.0, d*3.4*k, 3.2*k), (-1.6, d*4.6*k, 8.8*k), 2.0*k, .45, 'fur', f'ear{d}', n=7, mats=lambda t: 'mane' if t > .55 else 'fur')
            m.taper((.2, d*3.5*k, 3.8*k), (-.4, d*4.4*k, 6.6*k), 1.1*k, .4, 'mist', f'ear{d}', n=4)
            m.taper((-.6, d*4.6*k, -1.4*k), (-2.0, d*7.0*k, -3.2*k), 1.9*k, .5, 'mist', f'jaw{d}', n=5)
        for i, x in enumerate((-.6, .7, 0)): m.taper((1.0-i*.8, x*1.4, 4.2*k), (.2-i*1.2, x*2.0, 7.0*k), 1.0, .4, 'mane', 'tuft', n=4)
    m.decal(N, (.92, 0, .38), 'nose', 'nose', part='snout', min_face=.05)
    return H


def grenobotte(m, P):
    b = P['br']; w = P['ph']*2*pi
    skin = lambda f, s, u: [((f > .25) & (u < .1), 'belly')]
    if P['sleep']:
        m.ell((0, 0, 3.8+b*.4), (6.4, 6.6, 4.0+b*.5), 'skin', 'body', pat=skin)
        H = froghead(m, (3.0, 0, 6.6+b*.3), P); base = 0
        for d in S2:
            m.ell((-1.0, d*6.4, 2.6), (3.6, 1.9, 2.5), 'skin', f'th{d}'); boot(m, (3.2, d*6.4, 0), f'th{d}')
            m.ell((6.2, d*3.0, 1.1), (1.7, 1.3, 1.0), 'skin', 'hand')
    else:
        hop = max(0, sin(w))*3.2*P['walk']; ext = max(0, cos(w))*P['walk']; tuck = P['air']
        m.ell((-.4, 0, 6.2+hop+b*.3), (5.4, 5.6, 4.8+b*.4), 'skin', 'body', ('s', 12), pat=skin)
        H = froghead(m, (1.8, 0, 11.2+hop+b*.6), P)
        for d in S2:
            back = -2.4*ext - 2.6*tuck
            m.ell((-1.8, d*5.4, 4.4+hop), (3.6, 1.9, 2.8), 'skin', f'th{d}', ('s', 22))
            boot(m, (.6+back, d*6.0, hop*.55-.5*tuck), f'bt{d}')
            sw = sin(w)*1.4*P['walk']
            m.taper((3.2, d*3.9, 6.6+hop), (5.0+sw, d*4.3, 1.4+hop*.8), 1.15, 1.1, 'skin', f'ar{d}', n=5)
            m.ell((5.5+sw, d*4.3, 1.0+hop*.8), (1.6, 1.4, .95), 'boot', f'ar{d}')


def boot(m, c, part):
    f, s, u = c
    m.ell((f-.3, s, u+2.6), (1.7, 1.75, 1.7), 'boot', part, pat=lambda a, b, c: [(c > .45, 'sole')])
    m.ell((f+1.3, s, u+1.25), (2.9, 1.8, 1.35), 'boot', part, pat=lambda a, b, c: [(c < -.45, 'sole')])


def froghead(m, c, P):
    with m.push(c):
        H = m.ell((0, 0, 0), (5.5, 7.0, 4.4), 'skin', 'head', pat=lambda f, s, u: [((f > .1) & (u < -.24), 'belly')])
        # chapeau de pluie : une crete de peau jaune en forme de suroit
        m.ell((-1.6, 0, 3.4), (5.0, 5.6, 1.0), 'boot', 'hat', ('s', 14), pat=lambda f, s, u: [(f < -.5, 'sole')])
        m.ell((-1.5, 0, 4.4), (3.5, 3.9, 3.0), 'boot', 'hat', ('s', 8))
        for d in S2:
            E = m.ell((2.3, d*4.6, 3.2), (2.2, 2.3, 2.5), 'skin', f'eb{d}')
            k = {'open': 'eye', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
            m.decal(E, (.95, d*.12, .16), k, None, part=f'eb{d}')
        m.decal(H, (.95, .13, -.10), 'dot', 'line'); m.decal(H, (.95, -.13, -.10), 'dot', 'line')
        for d in S2: m.decal(H, (.80, d*.62, -.14), 'dot2', 'cheek')
    return H


def plumelune(m, P):
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']
    lean = sin(w)*7*P['walk']; bob = abs(sin(w))*1.0*P['walk']; lo = -1.6 if sl else 0
    def star(f, s, u):
        g = (np.floor((np.arctan2(s, f)+4)*2.6)*5 + np.floor((u+1)*4.0)*3).astype(int) % 7
        fr = ((np.arctan2(s, f)+4)*2.6 % 1 < .42) & ((u+1)*4.0 % 1 < .55)
        return [((g == 1) & fr & (u > -.6), 'star'), ((f > .35) & (u < .22) & (abs(s) < .72), 'face')]
    with m.push((0, 0, 0), ('f', lean)):
        B = m.ell((0, 0, 8.0+lo+bob+b*.3), (6.4, 7.2+(.4 if sl else 0), 6.8+b*.35), 'night', 'body', pat=star)
        for i in range(3):
            for d in S2: m.decal(B, (.93, d*(.18+.12*(i % 2)), -.12-.2*i), 'dot', 'fleck', part='body')
        with m.push((1.0, 0, 13.0+lo+bob+b*.6-(1.0 if sl else 0)), ('s', -8 if sl else 0)):
            H = m.ell((0, 0, 0), (6.0, 7.4, 5.5), 'night', 'head', pat=lambda f, s, u: [((f > .30) & (((abs(s)-.40)/.44)**2+((u+.02)/.62)**2 < 1), 'face')])
            for d in S2: m.taper((-.6, d*4.2, 3.4), (-1.8, d*7.4, 7.4), 1.9, .45, 'night2', f'tuft{d}', n=6)
            m.taper((5.4, 0, -.6), (7.0, 0, -2.4), 1.25, .5, 'gold', 'beak', n=4)
            for i in range(9):                                      # croissant de lune
                a = pi*(.12+.76*i/8)+pi; r = 2.3; th = .32+.62*sin(pi*i/8)
                m.ell((4.2-abs(cos(a))*.5, cos(a)*r, 5.4+sin(a)*r*.75), th, 'gold', 'moon')
        for f, d, u in ((-.7,.5,.5),(-.8,-.3,.35),(-.9,.1,-.05),(-.6,-.75,.0),(-.7,.65,-.2),(-.1,.9,.3),(-.1,-.9,.3),(-.45,0,.85)): m.decal(H, (f, d, u), 'dot', 'star')
        for f, d, u in ((-.9,.35,.3),(-.9,-.4,.1),(-.95,0,-.15),(-.8,.5,-.3),(-.85,-.35,-.4)): m.decal(B, (f, d, u), 'dot', 'star', part='body')
        fl = P['flap']
        for d in S2:
            if P['vol']: voile(m, P, d, (-.6, 5.2, 10.6), 'night2', 'fleck', 'night2', .9); continue
            with m.push((-.4, d*6.4, 10.8+lo+bob), ('f', d*(fl*105-12))):
                m.ell((-.4, d*.7, -3.0), (4.0, 1.6, 4.8), 'night2', f'wing{d}', pat=lambda f, s, u: [(u < -.62, 'fleck')])
        m.ell((-6.2, 0, 4.0+lo+bob), (2.4, 2.7, 1.2), 'night2', 'tail', ('s', 30))
    if not sl:
        for i, d in enumerate(S2):
            a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*1.8*P['walk']; df = sin(a)*1.6*P['walk']
            for t in (-1, 0, 1): m.ell((2.8+df, d*2.7+t*1.1, .9+du-P['air']), (1.7, .75, .9), 'gold', f'ft{d}')
    eyes(m, H, P, f=.86, s=.44, u=.26, kind='eyeB', col='gold')


def bourdoudou(m, P):
    b = P['br']; sl = P['sleep']; z = 0 if sl else 5.0 + sin(P['ph2']*2*pi)*1.1
    band = lambda f, s, u: [((f < .42) & (f > .02), 'cream'), ((f < -.36) & (f > -.72), 'cream')]
    with m.push((0, 0, z), ('s', 0 if sl else 10)):
        m.ell((-2.4, 0, 5.4+b*.3), (7.0, 5.9, 5.4+b*.4), 'plum', 'body', pat=band)
        m.taper((-8.6, 0, 4.6), (-10.8, 0, 3.8), 1.0, .4, 'line', 'sting', n=3)
        for i in range(12):                                          # echarpe de duvet
            a = 2*pi*i/12; m.ell((3.0, cos(a)*4.4, 6.0+sin(a)*3.8), 1.75, 'fluff', 'scarf')
        H = m.ell((5.4, 0, 7.4+b*.3), (4.7, 5.4, 4.7), 'plum', 'head', pat=lambda f, s, u: [((f > .4) & (u < -.25), 'cream')])
        for d in S2:
            lg = P['lag']
            m.taper((6.6, d*2.0, 11.2), (8.4-lg*2, d*4.6, 14.6), .6, .55, 'plum', f'ant{d}', n=6, bend=(0, 0, .8))
            m.ell((8.4-lg*2, d*4.7, 14.9), 1.15, 'gold', f'ant{d}')
            fl = P['flap']
            with m.push((-1.6, d*2.6, 10.2), ('f', d*(8 if sl else 14+fl*58)), ('u', d*(38 if sl else 18))):
                m.ell((-1.4, d*(1.6 if sl else 4.6), .4), (3.2, 5.0, .8), 'wing', f'w{d}', pat=lambda f, s, u: [((abs(f) < .14), 'wing2')])
            if not sl:
                for f in (1.4, -2.2): m.ell((f, d*2.9, .7), (.95, .95, 1.4), 'line2', f'leg{d}{f}')
    eyes(m, H, P, f=.82, s=.54, u=.34, col='gold')
    for d in S2: m.decal(H, (.80, d*.68, 0), 'dot2', 'cheek')


def tortuile(m, P):
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*.7*P['walk']; lo = -2.0 if sl else 0
    def tiles(f, s, u):
        r = np.floor((1-u)*4.6); a = np.arctan2(s, f)/(2*pi); n = 5+r*3
        fr = (a*n + r*.5) % 1; fv = (1-u)*4.6 % 1
        return [((np.floor(a*n+r*.5) % 3 == 0), 'tile2'), ((fv > .74) | (fr < .13), 'joint'), (u > .93, 'tile')]
    with m.push((0, 0, bob+lo), ('f', sin(w)*3*P['walk'])):
        m.ell((-1.2, 0, 5.6), (7.2, 6.4, 2.6), 'belly', 'under')
        m.ell((-1.4, 0, 6.6), (8.2, 7.4, 1.5), 'rim', 'rim')
        m.ell((-1.4, 0, 6.8+b*.2), (7.5, 6.8, 6.9+b*.3), 'tile', 'shell', pat=tiles)
        m.convex((-3.4, 2.4, 14.2), (1.5, 1.5, 2.4), BOX, 'brick', 'chim', pat=lambda f, s, u: [((np.floor((u+1)*2) % 2 == 0) & (abs((s+f) % 1-.5) < .12), 'brick2')])
        m.convex((-3.4, 2.4, 16.6), (2.0, 2.0, .7), BOX, 'brick2', 'chimtop')
        m.taper((-8.6, 0, 5.2), (-11.2, 0, 3.8), 1.3, .5, 'skin', 'tail', n=4)
    hd = (8.0, 0, 4.6+b*.3) if sl else (8.2, sin(w)*.5*P['walk'], 10.0+bob+b*.5)
    if not sl: m.taper((5, 0, 6+bob), (7.4, 0, 8.6+bob), 2.5, 2.4, 'skin', 'neck', n=4)
    H = m.ell(hd, (4.6, 4.9, 4.4), 'skin', 'head', pat=lambda f, s, u: [((f > .3) & (u < -.34), 'belly')])
    for i, (f, d) in enumerate(((4.2, 1), (4.2, -1), (-6, 1), (-6, -1))):
        if sl: m.ell((f+(2 if f > 0 else -.6), d*5.4, 1.5), (2.4, 1.9, 1.5), 'skin', f'l{i}')
        else: leg(m, f, d*4.6, 5+bob, 2.0, 'skin', P, (0, .5, .5, 0)[i], f'l{i}', amp=1.9, lift=1.5)
    eyes(m, H, P, f=.80, s=.58, u=.38, col='brick')
    for d in S2: m.decal(H, (.84, d*.62, .0), 'dot2', 'cheek')


def lucargot(m, P):
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; st = (sin(w)*.5+.5)*P['walk']
    L = 1+st*.16
    for i in range(11):
        t = i/10; f = (-9.5+t*17)*L; r = 1.5+2.0*sin(pi*min(1, t*1.05+.06)); wave = max(0, sin(w-t*5))*.7*P['walk']
        m.ell((f, 0, 1.7+wave), (2.4, r+.7, 1.7+.2*r), 'foot', 'foot')
    m.taper((4.6*L, 0, 3), (7.0*L, 0, 4.2 if sl else 8.2+b*.5), 2.9, 2.9, 'skin', 'neck', n=6)
    H = m.ell((7.4*L, 0, 4.4 if sl else 9.2+b*.5), (4.0, 4.5, 3.9), 'skin', 'head', pat=lambda f, s, u: [((f > .3) & (u < -.3), 'foot')])
    def spiral(f, s, u):
        a = np.arctan2(u, f)/(2*pi); r = np.sqrt(f*f+u*u); v = (r*2.5 + a) % 1
        return [((v < .26) & (r > .16), 'band'), (r < .2, 'core'), ((v > .55) & (v < .8), 'glow')]
    with m.push((-2.2, 0, 9.4+b*.3+st*.4), ('s', 10+sin(w)*3*P['walk'])):
        m.ell((0, 0, 0), (7.4, 5.2, 7.2), 'shell', 'shell', pat=spiral)
        m.ell((4.4, 0, -4.8), (2.8, 4.2, 2.0), 'band', 'shell')
        m.taper((-.6, 0, 6.8), (-1.2, 0, 9.2), 1.2, .5, 'band', 'knob', n=4)
        m.ell((-1.3, 0, 10.0), 1.15, 'glow', 'knob')
    for d in S2:                                                     # tentacules-lanternes
        lg = P['lag']; top = (6.8*L-lg*1.6, d*3.8, 8.0 if sl else 16.4+b*.6-lg)
        if sl: top = (10.2*L, d*4.2, 7.4)
        m.taper((7.2*L, d*2.0, 7 if sl else 12), top, .85, .75, 'skin', f'horn{d}', n=6)
        m.ell(top, 1.35, 'glow', f'horn{d}')
    eyes(m, H, P, f=.82, s=.54, u=.36, col='glow')
    for d in S2: m.decal(H, (.82, d*.66, 0), 'dot2', 'cheek')


# ------------------------------------------------------------------ PLAGE
def loutremer(m, P):
    b = P['br']; w = P['ph']*2*pi
    ring = lambda t: 'foam' if .40 < t < .58 or .74 < t < .92 else 'fur'
    if P['sleep']:                                                   # dort sur le dos, comme une vraie loutre
        m.ell((-2, 0, 4.4+b*.35), (7.8, 5.2, 4.4+b*.4), 'fur', 'body', pat=lambda f, s, u: [((u > .30) & (abs(s) < .72), 'cream')])
        m.taper((-9, 0, 3), (-16, 1.5, 2.0), 2.4, 1.5, 'fur', 'tail', n=9, mats=ring)
        H = otterhead(m, (6.4, 0, 6.2+b*.2), 62)
        for d in S2:
            m.ell((.4, d*1.9, 8.8+b*.6), (1.6, 1.4, 1.1), 'coral', f'h{d}'); m.ell((-8.6, d*3.2, 6.4), (1.3, 1.5, 2.0), 'coral', f'ft{d}')
        m.ell((1.6, 0, 9.6+b*.6), (1.5, 1.7, .9), 'gold', 'shellfish')
    else:
        bob = abs(sin(w))*.8*P['walk']; hump = sin(w)*.9*P['walk']
        with m.push((0, 0, bob)):
            for i in range(9):
                t = i/8; m.ell((-7.4+t*9.4, 0, 5.4+sin(pi*t)*(1.2+hump)+t*1.0), (3.4, 3.3+sin(pi*t)*.8, 3.4+sin(pi*t)*.5+b*.2), 'fur', 'body', pat=lambda f, s, u: [(u < -.55, 'cream')])
            m.ell((3.2, 0, 8.2+b*.3), (3.5, 4.2, 4.8), 'fur', 'body', ('s', -14), pat=lambda f, s, u: [((f > .15) & (abs(s) < .62), 'cream')])
            sw = -sin(w)*2.6*P['walk'] + P['sway']*2.2
            m.taper((-9, 0, 5.4), (-17.0, sw, 4.2+P['air']*4), 2.2, 1.25, 'fur', 'tail', n=12, bend=(0, sw*.3, -.9), mats=ring)
        H = otterhead(m, (4.6, 0, 13.6+bob+b*.5), 0)
        for i, (f, d) in enumerate(((3.0, 1), (3.0, -1), (-6.6, 1), (-6.6, -1))):
            leg(m, f, d*3.0, 4.4+bob, 1.5, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'coral', amp=2.2, lift=1.7)
    eyes(m, H, P, f=.82, s=.60, u=.36, col='foam')


def otterhead(m, c, tilt):
    with m.push(c, ('s', tilt)):
        H = m.ell((0, 0, 0), (5.2, 6.3, 4.7), 'fur', 'head', pat=lambda f, s, u: [((f > -.1) & (u < -.22), 'cream')])
        for d in S2:
            C = m.ell((4.1, d*1.75, -1.2), (2.0, 2.2, 1.7), 'cream', 'muz')
            m.decal(C, (.72, d*.62, .1), 'dot', 'whisk', part='muz')
            m.ell((-1.2, d*5.4, 2.4), (1.1, 1.6, 1.6), 'fur', f'ear{d}', pat=lambda f, s, u: [(f > .35, 'coral')])
        N = m.ell((5.4, 0, .2), (1.2, 1.5, .95), 'line', 'nose')
        m.ell((-1.0, 0, 4.4), (2.2, 1.3, .9), 'foam', 'patch')
    return H


def hippocampanule(m, P):
    """hippocampe fleuri : flotte debout, la queue enroulee vers l'avant."""
    b = P['br']; w = P['ph2']*2*pi; sl = P['sleep']; z = 0 if sl else 3.0+sin(w)*1.0
    lean = -16 if P['walk'] else (0 if not P['air'] else -8); curl = P['sway']*1.0+sin(w)*.6*P['walk']
    with m.push((0, 0, z), ('s', lean+(10 if sl else 0))):
        # queue en spirale
        m.ell((1.9, 0, 3.9), (2.9, .5, 2.9), 'skin2', 'curl')
        for i in range(20):
            t = i/19; a = pi*(.78+t*2.05); r = 3.9-2.7*t
            m.ell((1.9+cos(a)*r+curl*.35*t, 0, 3.9+sin(a)*r), 1.55-.75*t, 'skin', 'tail')
        m.taper((-1.6, 0, 8.4), (.2, 0, 4.6), 3.0, 1.9, 'skin', 'body', n=6, bend=(-1.2, 0, 0))
        m.ell((-.4, 0, 10.0+b*.3), (4.3, 3.9, 4.6+b*.3), 'skin', 'body', pat=lambda f, s, u: [((f > .22) & (abs(s) < .75), 'cream'), ((f > .22) & (abs(s) < .75) & ((u+1)*3.4 % 1 < .34), 'belt')])
        m.taper((-.6, 0, 12.6), (.6, 0, 15.6), 2.9, 3.0, 'skin', 'body', n=5)
        fl = P['flap']*22+sin(w*2)*14                                 # nageoires
        with m.push((-4.6, 0, 10.4), ('u', fl)): m.ell((-1.6, 0, 0), (2.3, .7, 3.2), 'fin', 'dors', pat=lambda f, s, u: [(np.floor((u+1)*3.6) % 2 == 0, 'fin2')])
        hz = 17.6+b*.5-(4.0 if sl else 0); hf = 1.6+(1.4 if sl else 0)
        with m.push((hf, 0, hz), ('s', -14 if sl else 6)):
            H = m.ell((0, 0, 0), (5.0, 5.7, 4.8), 'skin', 'head')
            m.taper((4.0, 0, -1.2), (8.6, 0, -1.9), 1.75, 1.25, 'skin', 'snout', n=7); N = m.ell((8.9, 0, -1.9), (1.0, 1.65, 1.5), 'skin2', 'snout')
            for d in S2:
                with m.push((-1.4, d*5.2, -.6), ('u', d*fl)): m.ell((-1.0, d*1.2, .2), (1.9, .7, 2.0), 'fin', f'ear{d}')
            for f, s, k, rl in ((1.2, 0, 1.15, 0), (-2.2, 2.4, .9, -26), (-2.4, -2.3, .9, 26)):   # campanules
                with m.push((f, s, 4.3), ('f', rl), ('s', -10+P['lag']*16)): bell(m, k, f'b{s}')
    eyes(m, H, P, f=.70, s=.66, u=.30, col='petal')
    for d in S2: m.decal(H, (.66, d*.74, -.06), 'dot2', 'cheek')


def bell(m, k, part):
    m.taper((0, 0, -.6*k), (0, 0, 1.0*k), .9*k, 1.1*k, 'leaf', part, n=3)
    m.taper((0, 0, 1.4*k), (0, 0, 4.0*k), 1.35*k, 2.1*k, 'petal', part, n=5)
    for i in range(5):
        a = 2*pi*i/5; m.taper((cos(a)*1.7*k, sin(a)*1.7*k, 4.1*k), (cos(a)*2.9*k, sin(a)*2.9*k, 5.3*k), 1.0*k, .45*k, 'petal2', part, n=4)
    m.ell((0, 0, 5.0*k), (.95*k, .95*k, .9*k), 'gold', part)


def macarond(m, P):
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.0*P['walk']; lo = -1.6 if sl else 0; q = .5 if sl else 0
    with m.push((0, 0, bob+lo), ('f', sin(w)*8*P['walk'])):
        # corps = deux coques et une creme qui deborde
        m.ell((0, 0, 5.2), (6.8+q, 7.2+q, 3.9), 'shell2', 'bot')
        for i in range(18):
            a = 2*pi*i/18; m.ell((cos(a)*(6.5+q), sin(a)*(6.9+q), 7.0+(i % 2)*.5), (1.35, 1.35, 1.45), 'cream', 'fill')
        m.ell((0, 0, 7.7), (6.4+q, 6.8+q, 1.2), 'cream', 'fill')
        H = m.ell((0, 0, 10.0+b*.6), (6.7+q, 7.2+q, 7.2+b*.3-q), 'shell', 'head', pat=lambda f, s, u: [((f > .12) & (((abs(s)-.40)/.46)**2+((u-.34)/.42)**2 < 1), 'white')])
        for i in range(14):                                           # collerette
            a = 2*pi*i/14; m.ell((cos(a)*(6.9+q), sin(a)*(7.3+q), 9.2), (.95, .95, .7), 'shell2', 'ruff')
        zc = 11.2+b*.6
        with m.push((6.0, 0, zc), ('s', -10)):
            for i in range(9):
                t = i/8; r = 2.9*(1-t)**.62+.35
                m.ell((t*5.0, 0, -t*1.3), (.95, .52*r+.35, r), 'orange' if t > .62 else 'cream' if .40 < t <= .62 else 'slate', 'beak')
        fl = P['flap']
        for d in S2:
            if P['vol']: voile(m, P, d, (-.6, 5.8, 10.4), 'shell2', 'cream', 'shell2', .72); continue
            with m.push((-.6, d*6.4, 10.6), ('f', d*(fl*100-10))):
                m.ell((-.6, d*1.0, -2.6), (3.0, 1.3, 4.0), 'shell2', f'wing{d}')
        m.taper((-5.8, 0, 6.6), (-8.6, 0, 7.8), 1.7, .7, 'shell2', 'tail', n=4)
        for i, x in enumerate((0, -1.4)): m.taper((-.4+x, 0, 16.6), (-2.6+x, 0, 19.0-i), .9, .4, 'shell2', 'tuft', n=4)
    if not sl:
        for i, d in enumerate(S2):
            a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*2.0*P['walk']; df = sin(a)*2.0*P['walk']
            m.ell((2.2+df, d*3.0, .9+du-P['air']), (2.6, 2.0, .85), 'orange', f'ft{d}')
            m.taper((.4+df*.5, d*2.8, 3), (.6+df, d*3.0, 1+du-P['air']), .8, .8, 'orange', f'ft{d}', n=3)
    eyes(m, H, P, f=.80, s=.46, u=.34, col='slate')
    for d in S2: m.decal(H, (.74, d*.66, .10), 'dot2', 'cheek')


def phoquelicot(m, P):
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']
    g = sin(w)*P['walk']; lift = max(0, g)*2.2
    spots = lambda f, s, u: [((np.sin(f*9+s*4)*np.sin(s*8-f*3+1) > .72) & (u > -.1), 'spot'), (u < -.42, 'cream')]
    m.ell((-1.0, 0, 4.7+lift*.5+b*.3), (7.4, 5.9, 4.7+b*.4), 'fur', 'body', ('s', 16+g*8 if not sl else 3), pat=spots)
    m.ell((-7.0, 0, 3.1+max(0, -g)*1.6), (4.4, 3.7, 2.8), 'fur', 'rear', pat=spots)
    wag = P['sway']*1.2 + g*.8; tz = 2.0+max(0, -g)*2.4+P['air']*2.2
    for d in S2: m.ell((-12.0, d*2.3+wag, tz), (3.2, 1.7, .95), 'fur2', f'tf{d}', ('u', -d*28), ('s', -14))
    hc = (6.2, 0, 5.4+b*.2) if sl else (4.4+g*.6, 0, 11.6+lift+b*.6)
    if not sl: m.taper((3.0, 0, 6+lift*.7), (4.2, 0, 9.6+lift), 4.7, 4.6, 'fur', 'body', n=4)
    with m.push(hc, ('s', -4 if sl else g*4)):
        H = m.ell((0, 0, 0), (5.6, 6.2, 5.2), 'fur', 'head')
        for d in S2: m.ell((4.7, d*1.35, -1.7), (1.7, 1.75, 1.45), 'cream', 'muz')
        # coquelicot
        with m.push((-.6, 1.8, 4.8), ('s', -16), ('f', 12)):
            for i in range(4):
                a = pi/4+i*pi/2+.3; m.ell((cos(a)*2.4, sin(a)*2.4, 1.1), (2.8, 2.8, 1.0), 'poppy' if i % 2 else 'poppy2', f'pet{i}', ('u', math.degrees(a)), ('s', 20))
            m.ell((0, 0, 1.9), (1.5, 1.5, 1.1), 'heart', 'heart')
        m.taper((-2.8, 1.8, 4.2), (-5.8, 3.4, 3.4), .9, .5, 'leaf', 'pleaf', n=4)
    for d in S2:
        a = g*22*d*0 + g*20
        with m.push((3.4, d*5.0, 4.4+lift*.6), ('s', a), ('f', d*(20+P['air']*40))):
            m.ell((.6, d*1.4, -2.6 if not sl else -2.4), (2.0, 1.2, 3.2), 'fur2', f'fl{d}')
    eyes(m, H, P, f=.80, s=.56, u=.36, kind='eyeB'); m.decal(H, (.97, 0, .16), 'nose', 'line', min_face=.05)
    for d in S2: m.decal(H, (.78, d*.74, .02), 'dot2', 'cheek')


# ------------------------------------------------------------------ MONTAGNE
def marmousse(m, P):
    """marmotte dodue, une calotte de mousse sur la tete et le dos."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.0*P['walk']; lean = sin(w)*7*P['walk']
    moss = lambda f, s, u: [((f > .25) & (abs(s) < .62) & (u < .62), 'cream'), ((f < -.05+np.sin(s*9)*.10) & (u > -.35+np.sin(s*11+f*6)*.12), 'moss')]
    if sl:                                                            # en boule
        m.ell((-1.4, 0, 5.0+b*.35), (7.0, 6.6, 5.4+b*.45), 'fur', 'body', pat=lambda f, s, u: [((u > .10+np.sin(s*9+f*5)*.12) & (f < .5), 'moss')])
        flowers(m, ((-3.4, 2.4, 9.6), (-1.0, -3.0, 9.4), (-5.4, -1.6, 8.2)))
        with m.push((4.8, 0, 5.2), ('s', 14)): H = marmhead(m)
        for d in S2: m.ell((7.6, d*2.6, 1.3), (1.9, 1.4, 1.2), 'dark', 'paw')
    else:
        with m.push((0, 0, bob), ('f', lean)):
            m.ell((-.6, 0, 7.0+b*.2), (5.7, 6.3, 6.6+b*.35), 'fur', 'body', pat=moss)
            flowers(m, ((-5.6, 2.2, 9.6), (-5.8, -1.6, 7.0)))
            m.taper((-5.4, 0, 3.0), (-9.6, P['sway']*1.4+sin(w)*1.6*P['walk'], 3.8+P['air']*2.6), 1.9, 1.5, 'dark', 'tail', n=6)
            with m.push((1.2, 0, 14.4+b*.6), ('f', -lean*.6)): H = marmhead(m); flowers(m, ((-1.8, 2.4, 4.5), (-2.8, -1.8, 4.2)))
            for d in S2:
                a = sin(w)*d*24*P['walk']+P['air']*95
                with m.push((2.6, d*4.8, 10.0+b*.3), ('s', a), ('f', -d*(20-P['air']*45))):
                    m.taper((0, 0, 0), (1.7, 0, -3.4), 1.5, 1.3, 'fur', f'ar{d}', n=5); m.ell((2.0, 0, -4.0), 1.35, 'dark', f'ar{d}')
        for i, d in enumerate(S2):
            a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*1.8*P['walk']; df = sin(a)*1.8*P['walk']
            m.ell((2.4+df, d*3.3, 1.2+du-P['air']*.5), (2.7, 1.9, 1.25), 'dark', f'ft{d}')
    eyes(m, H, P, f=.80, s=.56, u=.36, col='moss')
    for d in S2: m.decal(H, (.74, d*.76, .02), 'dot2', 'cheek')


def marmhead(m):
    H = m.ell((0, 0, 0), (5.4, 6.6, 5.0), 'fur', 'head', pat=lambda f, s, u: [((f < .42+np.sin(s*10)*.10) & (u > .42+np.sin(s*8+f*7)*.12), 'moss')])
    for d in S2:
        m.ell((-1.0, d*5.6, 2.6), (1.1, 1.6, 1.6), 'fur', f'ear{d}', pat=lambda f, s, u: [(f > .3, 'dark')])
        m.ell((4.2, d*1.5, -1.3), (1.9, 1.9, 1.6), 'cream', 'muz')
    m.ell((5.5, 0, -.1), (1.1, 1.4, .9), 'line', 'nose'); m.ell((5.3, 0, -3.0), (.7, 1.0, 1.2), 'tooth', 'tooth')
    return H


def flowers(m, pts):
    for i, p in enumerate(pts): m.ell(p, (.95, .95, .95), 'flower' if i % 2 == 0 else 'flower2', f'fl{i}{p[2]}')


def bouquartz(m, P):
    """petit bouquetin aux cornes de quartz rose."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']
    coat = lambda f, s, u: [(u < -.45, 'cream'), ((u > .72) & (abs(s) < .4), 'dark')]
    if sl:
        m.ell((-1.4, 0, 4.8+b*.35), (7.2, 5.6, 4.8+b*.4), 'fur', 'body', pat=coat)
        m.taper((-8, 0, 6), (-9.8, 0, 6.6), 1.3, .8, 'cream', 'tail', n=4)
        with m.push((5.4, 0, 6.6+b*.2), ('s', 8)): H = goathead(m)
        for d in S2: m.taper((3.4, d*3.8, 1.6), (8.0, d*3.2, 1.2), 1.4, 1.1, 'fur', f'l{d}', n=5, mats=lambda t: 'hoof' if t > .7 else 'fur')
    else:
        bob = abs(sin(w))*1.0*P['walk']; nod = sin(w*2)*3*P['walk']
        m.ell((-2.0, 0, 8.6+bob+b*.2), (6.3, 4.6, 4.7+b*.3), 'fur', 'body', pat=coat)
        m.ell((2.4, 0, 9.4+bob+b*.3), (3.6, 4.3, 4.7), 'cream', 'body', pat=lambda f, s, u: [((f < .25) | (u > .45), 'fur')])
        m.taper((-7.8, 0, 11.0+bob), (-9.6, P['sway']*1.0, 12.6+bob), 1.4, .8, 'cream', 'tail', n=4)
        with m.push((4.8, 0, 15.0+bob*.8+b*.5), ('s', nod-P['air']*8)): H = goathead(m)
        for i, (f, d) in enumerate(((3.0, 1), (3.0, -1), (-5.8, 1), (-5.8, -1))):
            leg(m, f, d*2.7, 7.0+bob, 1.5, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'hoof', amp=2.6, lift=2.0)
    eyes(m, H, P, f=.78, s=.60, u=.34, col='quartz')
    for d in S2: m.decal(H, (.72, d*.76, 0), 'dot2', 'cheek')


def goathead(m):
    H = m.ell((0, 0, 0), (4.9, 5.6, 4.8), 'fur', 'head', pat=lambda f, s, u: [((abs(s) < .16) & (u > .1) & (f > 0), 'cream')])
    N = m.ell((4.3, 0, -1.7), (2.5, 2.4, 1.9), 'cream', 'snout'); m.decal(N, (.88, 0, .46), 'nose', 'line', part='snout', min_face=.05)
    m.taper((3.6, 0, -3.4), (3.0, 0, -6.2), 1.2, .45, 'dark', 'beard', n=4)
    for d in S2:
        for i in range(12):                                           # corne annelee, en arc vers l'arriere
            t = i/11
            m.ell((.6-(1-cos(t*pi*.86))*5.0, d*(2.0+t*2.6), 3.6+sin(t*pi*.86)*6.0), 1.8-t*1.15, 'quartz2' if i % 3 == 2 else 'quartz', f'horn{d}')
        m.taper((-.8, d*4.8, 1.0), (-1.8, d*8.2, -.4), 1.5, .8, 'fur', f'ear{d}', n=5)
    return H


def nimbo(m, P):
    """yak dont la toison est un petit nuage, avec sa pluie dessous."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*.9*P['walk']; lo = -3.0 if sl else 0; z = 9.4+bob+lo
    m.ell((-1.6, 0, z), (6.8, 5.6, 4.6), 'cloud2', 'wool')
    for k, (f, s, u, r) in enumerate(((-6.4,0,1.2,3.7),(-3.6,3.4,1.6,3.7),(-3.6,-3.4,1.6,3.7),(.6,3.7,1.4,3.6),(.6,-3.7,1.4,3.6),(-1.8,0,4.2,4.0),(2.4,0,3.2,3.6),(-5.0,0,3.4,3.2),(-6.2,2.8,-1.2,2.9),(-6.2,-2.8,-1.2,2.9),(-1.6,4.6,-1.2,3.0),(-1.6,-4.6,-1.2,3.0),(2.6,3.2,-1.4,2.8),(2.6,-3.2,-1.4,2.8))):
        q = r+(.28*b if k % 2 else .28*(1-b))+sin(w+k)*.12*P['walk']
        m.ell((f, s, z+u), q, 'cloud' if u > 0 else 'cloud2', f'puff{k}')
    m.ell((-10.0, P['sway']*1.2, z+1.6), 1.9, 'cloud', 'tail')
    with m.push((5.6, 0, (6.0 if sl else 12.6+bob*.7+b*.4)), ('s', 10 if sl else 0)):
        H = m.ell((0, 0, 0), (4.8, 5.4, 4.6), 'hide', 'head')
        m.ell((3.7, 0, -1.7), (2.4, 3.1, 2.1), 'muzzle', 'snout')
        for d in S2:
            m.decal(m.ell((3.8, d*.01, -1.6), (2.4, 3.0, 2.0), 'muzzle', 'snout'), (.84, d*.42, .40), 'dot', 'line', part='snout', min_face=.05)
            m.taper((-.4, d*4.0, 2.4), (.2, d*8.2, 6.6), 1.35, .5, 'horn', f'horn{d}', n=8, bend=(0, d*1.5, -1.3))
            m.taper((-.8, d*4.8, .4), (-1.6, d*7.8, -1.2), 1.3, .7, 'hide', f'ear{d}', n=4)
        for f, s, u, r in ((1.0,0,4.3,2.7),(1.4,2.3,3.5,2.1),(1.4,-2.3,3.5,2.1),(-1.8,0,4.6,2.8)): m.ell((f, s, u), r+b*.15, 'cloud', f'fr{s}{f}')
    if not sl:
        for i, (f, d) in enumerate(((2.6, 1), (2.6, -1), (-5.6, 1), (-5.6, -1))):
            leg(m, f, d*3.2, 5.6+bob, 1.7, 'hide', P, (0, .5, .5, 0)[i], f'l{i}', 'line', amp=2.1, lift=1.6)
        if not P['walk'] and not P['air']:
            for k, (f, s) in enumerate(((-1.4, 5.4), (-3.4, -5.2), (-.2, -5.6))):
                t = (P['ph2']+k*.37) % 1; m.taper((f, s, 5.4-4.6*t), (f, s, 6.4-4.6*t), .8, .4, 'rain', f'rain{k}', n=3)
    eyes(m, H, P, f=.84, s=.56, u=.16, col='rain')
    for d in S2: m.decal(H, (.74, d*.76, -.16), 'dot2', 'cheek')


def aurora(lo=.05, k=6.0):
    def pat(f, s, u):
        v = u+np.sin(f*k)*.16+s*.10
        return [(v > lo, 'aur1'), (v > lo+.27, 'aur2'), (v > lo+.55, 'aur3')]
    return pat


def boreal(m, P):
    """ourson polaire qui porte une aurore sur le dos."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']
    if sl:
        m.ell((-1.4, 0, 5.0+b*.35), (7.4, 6.6, 5.2+b*.45), 'fur', 'body', pat=aurora(.12))
        with m.push((5.6, 0, 5.2+b*.2), ('s', 12)): H = bearhead(m)
        for d in S2: m.ell((8.2, d*3.4, 1.4), (2.3, 1.8, 1.4), 'fur', f'p{d}')
    else:
        bob = abs(sin(w))*.9*P['walk']; roll = sin(w)*4*P['walk']
        with m.push((0, 0, bob), ('f', roll)):
            m.ell((-2.4, 0, 8.2+b*.2), (7.2, 5.6, 5.4+b*.35), 'fur', 'body', pat=aurora(.02))
            m.ell((-9.2, P['sway']*.8, 9.0), 1.6, 'aur1', 'tail')
        with m.push((5.0, 0, 12.4+bob*.8+b*.5), ('f', -roll*.5)): H = bearhead(m)
        for i, (f, d) in enumerate(((2.8, 1), (2.8, -1), (-5.8, 1), (-5.8, -1))):
            leg(m, f, d*3.2, 6.0+bob, 2.15, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', amp=2.3, lift=1.7)
    eyes(m, H, P, f=.80, s=.54, u=.32, col='aur2')
    for d in S2: m.decal(H, (.74, d*.74, -.02), 'dot2', 'cheek')


def bearhead(m):
    H = m.ell((0, 0, 0), (5.4, 6.3, 5.2), 'fur', 'head', pat=lambda f, s, u: [((u+np.sin(s*6)*.10 > .60) & (f < .55), 'aur1'), ((u+np.sin(s*6)*.10 > .82) & (f < .5), 'aur2')])
    N = m.ell((4.5, 0, -1.5), (2.4, 2.6, 2.0), 'snow', 'snout'); m.ell((6.5, 0, -.5), (1.0, 1.5, 1.0), 'line', 'nose')
    for d in S2: m.ell((-1.2, d*4.7, 3.9), (1.4, 2.0, 2.0), 'fur', f'ear{d}', pat=lambda f, s, u: [(f > .3, 'aur3')])
    return H


def basalte(m, P):
    """pangolin de roche noire : la lave luit entre ses ecailles, il dort roule en boule."""
    b = P['br']; w = P['ph']*2*pi; glow = 'lava2' if (P['sleep'] and b) or P['air'] > .3 else 'lava'
    def scales(n=9, rows=3.4):
        def pat(f, s, u):
            r = np.floor((f+1)*rows); a = np.arctan2(s, u)/(2*pi); fr = (a*n+r*.5) % 1; fv = (f+1)*rows % 1
            edge = (fv < .24+.30*abs(fr-.5)) | (fr < .10)
            return [(np.floor(a*n+r*.5) % 2 == 0, 'rock2'), (edge, glow)]
        return pat
    if P['sleep']:
        def ball(f, s, u):
            v = (np.arctan2(u, f)+pi)/(2*pi)*9; q = np.floor(v); h = (s*2.4+q*.5) % 1
            return [((np.floor(s*2.4+q*.5)+q) % 2 == 0, 'rock2'), ((v % 1 < .24) | (h < .14), glow)]
        m.ell((0, 0, 7.0+b*.2), (7.3, 6.4, 7.0+b*.25), 'rock', 'body', pat=ball)
        m.taper((6.2, 0, 3.4), (2.2, 0, .9), 2.4, 1.6, 'rock2', 'tail', n=6)
        H = m.ell((4.7, 0, 9.2), (3.2, 3.4, 3.0), 'skin', 'head'); m.taper((6.6, 0, 8.4), (8.4, 0, 6.8), 1.5, .9, 'skin', 'snout', n=4)
        eyes(m, H, P, f=.76, s=.62, u=.36); return
    bob = abs(sin(w))*.8*P['walk']; sw = sin(w)*2.2*P['walk']+P['sway']*1.8
    m.ell((-2.2, 0, 7.6+bob+b*.2), (7.4, 5.6, 5.6+b*.35), 'rock', 'body', pat=scales())
    m.ell((-1.0, 0, 5.2+bob), (6.0, 4.6, 3.2), 'skin', 'belly')
    for i in range(9):
        t = i/8; r = 3.7-2.6*t
        m.ell((-8.0-9.0*t, sw*t*t, 6.4+bob-3.4*t+P['air']*4*t), (1.9, r*1.12, r), 'rock' if i % 2 else 'rock2', 'tail', pat=lambda f, s, u: [((f > .52) & (u > -.3), glow)])
    m.taper((3.4, 0, 8.4+bob), (5.6, 0, 10.4+bob), 3.9, 3.7, 'rock', 'neck', n=4)
    with m.push((6.6, 0, 11.2+bob*.8+b*.5), ('s', sin(w*2)*3*P['walk'])):
        H = m.ell((0, 0, 0), (4.5, 4.9, 4.4), 'skin', 'head', pat=lambda f, s, u: [((f < .30-abs(s)*.2) & (u > -.1), 'rock'), ((abs(f-.30+abs(s)*.2) < .13) & (u > -.1), glow)])
        m.taper((3.2, 0, -.9), (7.4, 0, -2.4), 2.1, 1.0, 'skin', 'snout', n=6); m.ell((8.0, 0, -2.4), (.8, 1.0, .8), 'line', 'nose')
        for d in S2: m.ell((-.8, d*4.6, .6), (1.0, 1.0, 1.4), 'skin', f'ear{d}')
    for i, (f, d) in enumerate(((3.4, 1), (3.4, -1), (-5.0, 1), (-5.0, -1))):
        leg(m, f, d*3.6, 4.8+bob, 1.6, 'skin', P, (0, .5, .5, 0)[i], f'l{i}', 'rock2', amp=2.1, lift=1.6)
    eyes(m, H, P, f=.78, s=.62, u=.24, col='lava')
    for d in S2: m.decal(H, (.76, d*.70, -.14), 'dot2', 'cheek')


def echo(m, P):
    """chauve-souris aux oreilles en pavillon, vraies ailes a doigts et membrane."""
    b = P['br']; sl = P['sleep']; w = P['ph2']*2*pi; fl = P['flap']; z = 0 if sl else 6.4-(fl-.5)*2.4
    ring = lambda f, s, u: [((f > .1), 'ear1'), ((f > .1) & (np.floor(np.sqrt(s*s+(u+.35)**2)*4.6) % 2 == 0), 'ear2')]
    with m.push((0, 0, z), ('s', 12 if P['walk'] else 0)):
        m.ell((-.4, 0, 5.2+b*.2), (4.2, 4.3, 4.8+b*.3), 'fur', 'body', pat=lambda f, s, u: [((f > .3) & (abs(s) < .6), 'ruff')])
        H = m.ell((1.4, 0, 9.8+b*.4), (4.7, 5.4, 4.5), 'fur', 'head'); m.ell((5.6, 0, 9.0+b*.4), (1.3, 1.7, 1.2), 'ear1', 'snout')
        for d in S2:
            with m.push((.2, d*3.0, 12.6+b*.4), ('f', -d*(20+P['lag']*8)), ('s', -8)): m.ell((0, d*.5, 4.0), (1.2, 3.1, 4.7), 'fur', f'ear{d}', pat=ring)
            if sl:                                                    # drapee dans ses ailes
                m.ell((.8, d*2.9, 4.9), (4.3, 2.6, 5.0), 'wing', f'w{d}', ('f', d*8), pat=lambda f, s, u: [((abs(f-.1) < .10) | (abs(f+.5) < .08), 'bone')])
                m.taper((1.4, d*3.6, 9.4), (2.0, d*3.0, 10.8), .8, .4, 'claw', f'w{d}', n=3)
            else:
                with m.push((-.8, d*3.0, 7.6), ('f', -d*(-42+fl*78))):     # epaule
                    fold = 1-.22*(1-fl); loin = 1.9 if P['vol'] else 1    # en plein vol, la membrane part plus en arriere
                    S = (0, 0, 0); W_ = (1.4, d*6.0*fold, 3.2); T1 = (.4, d*15.0*fold, 2.4); T2 = (-2.0*loin, d*12.6*fold, -4.6); T3 = (-3.6*loin, d*7.0*fold, -6.6); T4 = (-3.4*loin, d*1.0, -4.6)
                    mid = lambda a, b_, k: tuple(W_[i]+((a[i]+b_[i])/2-W_[i])*k for i in range(3))
                    A, B, C_ = mid(T1, T2, .74), mid(T2, T3, .76), mid(T3, T4, .80)   # bord festonne
                    for q in ((W_, T1, A), (W_, A, T2), (W_, T2, B), (W_, B, T3), (W_, T3, C_), (W_, C_, S), (S, C_, T4)): m.tri(*q, .42, 'wing', f'w{d}')
                    m.taper(S, W_, 1.15, .95, 'fur', f'arm{d}', n=6)
                    for T in (T1, T2, T3): m.taper(W_, T, .72, .5, 'bone', f'arm{d}', n=9)
                    m.taper(W_, (W_[0]+1.4, W_[1], W_[2]+2.0), .6, .4, 'claw', f'arm{d}', n=3)
                m.taper((-.6, d*1.6, 1.4), (-.2, d*1.8, -.4), .75, .5, 'claw', f'ft{d}', n=3)
    eyes(m, H, P, f=.84, s=.52, u=.20, kind='eyeB', col='ear2')
    for d in S2: m.decal(H, (.76, d*.72, -.14), 'dot2', 'cheek')


def ocre(m, P):
    """poulain peint comme sur les parois d'une grotte."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']
    def paint(f, s, u):
        a = abs(s)
        zig = np.abs((u*2.2) % 1-.5)*.22
        bars = (abs(f-.42-zig) < .085) | (abs(f-.10-zig) < .085)
        spot = ((f+.52)**2+(u-.12)**2 < .085); ringp = abs(np.sqrt((f+.52)**2+(u-.12)**2)-.42) < .075
        return [(u < -.60, 'cream'), (bars & (u > -.5) & (u < .62) & (a > .2), 'paint'), ((spot | (ringp & (a > .25))), 'paint2')]
    if sl:
        m.ell((-1.6, 0, 4.9+b*.35), (7.4, 5.7, 4.9+b*.4), 'fur', 'body', pat=paint)
        m.taper((-8.2, 0, 5.6), (-10.6, 3.4, 1.6), 1.6, 1.3, 'mane', 'tail', n=7)
        with m.push((5.6, 0, 6.2+b*.2), ('s', 4)): H = ponyhead(m, 0)
        for d in S2: m.taper((3.4, d*3.8, 1.6), (8.4, d*3.0, 1.1), 1.4, 1.1, 'fur', f'l{d}', n=5, mats=lambda t: 'mane' if t > .6 else 'fur')
    else:
        bob = abs(sin(w))*1.1*P['walk']; nod = sin(w*2+.5)*4*P['walk']
        m.ell((-2.2, 0, 9.4+bob+b*.2), (6.9, 4.8, 4.7+b*.3), 'fur', 'body', pat=paint)
        sw = sin(w)*1.8*P['walk']+P['sway']*1.8
        m.taper((-8.4, 0, 11.4+bob), (-11.8-P['air']*2, sw, 4.6+bob+P['air']*6), 1.5, 1.7, 'mane', 'tail', n=9, bend=(-1.8, 0, .8))
        m.taper((2.4, 0, 10.8+bob), (5.0, 0, 14.8+bob), 3.6, 3.1, 'fur', 'body', n=5)
        with m.push((6.0, 0, 16.4+bob*.9+b*.5), ('s', nod-P['air']*6)): H = ponyhead(m, P['lag'])
        for k in range(4): m.ell((2.2-k*1.5, 0, 17.4-k*1.9+bob), (1.4, .9, 1.7), 'mane', 'maneb')
        for i, (f, d) in enumerate(((2.8, 1), (2.8, -1), (-6.2, 1), (-6.2, -1))):
            leg(m, f, d*2.7, 7.6+bob, 1.5, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'mane', amp=2.9, lift=2.2)
    eyes(m, H, P, f=.74, s=.66, u=.26, col='paint')
    m.decal(H, (.86, 0, .42), 'dot2', 'paint')


def ponyhead(m, lag):
    H = m.ell((0, 0, 0), (4.6, 5.0, 4.7), 'fur', 'head')
    m.taper((2.6, 0, -1.0), (6.0, 0, -2.6), 3.2, 2.5, 'fur', 'head', n=6, mats=lambda t: 'cream' if t > .7 else 'fur')
    N = m.ell((6.4, 0, -2.6), (2.3, 2.7, 2.2), 'cream', 'nose')
    for d in S2:
        m.decal(N, (.80, d*.52, .30), 'dot', 'mane', part='nose', min_face=.05)
        m.taper((-1.2, d*3.0, 3.4), (-1.4-lag, d*4.0, 7.4), 1.5, .5, 'fur', f'ear{d}', n=6)
    for k in range(5): m.ell((2.0-k*1.35, 0, 5.2-abs(k-1.4)*.7), (1.3, .95, 1.9), 'mane', 'mane')
    return H


def maille(m, P):
    """hermine longue et souple, des losanges tricotes le long du dos."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']
    def argyle(L, off=0):
        def pat(f, s, u):
            x = (f*L+off)/5.0; v = np.arctan2(s, u)/pi*2.0                 # v = 0 sur l'echine
            q = np.abs((x % 1)-.5)+np.abs(np.abs(v)-.52)*1.0
            return [((q < .43), 'yarn'), ((q < .17), 'yarn2')]
        return pat
    if sl:
        m.ell((-1.0, 0, 3.9+b*.35), (7.4, 6.6, 4.1+b*.4), 'white', 'body', pat=argyle(7.4))
        m.taper((-7.0, -1, 2.4), (3.0, 8.2, 1.9), 1.6, 1.5, 'white', 'tail', n=12, bend=(-2.6, 4.4, 0)); m.taper((3.0, 8.2, 1.9), (8.6, 6.0, 1.7), 1.9, .8, 'tip', 'tail', n=7)
        with m.push((5.6, -.6, 4.8+b*.2), ('s', 8)): H = stoathead(m)
    else:
        g = sin(w)*P['walk']; e = cos(w)*P['walk']; arch = 1.7+g*1.7+P['air']*1.6; bob = max(0, g)*1.3
        for i in range(13):                                          # echine souple en un seul arc
            t = i/12; f = -8.6+t*12.6; r = 3.0+.55*sin(pi*min(1, t*1.1))
            m.ell((f*(1-g*.07), 0, 6.0+bob+sin(pi*t)*arch+t*1.0+b*.15), (2.4, r, r+b*.12), 'white', 'body', pat=argyle(2.4, f) if .04 < t < .97 else None)
        m.taper((3.4, 0, 8.4+bob), (6.8, 0, 14.4+bob*.6+b*.4), 3.1, 2.4, 'white', 'body', n=8, bend=(.9, 0, -.4))
        sw = -e*2.4+P['sway']*2.6; z0 = 6.4+bob
        m.taper((-9.6, 0, z0), (-16.4, sw*.7, z0+2.2), 1.75, 1.35, 'white', 'tail', n=9, bend=(0, 0, -1.6))
        m.taper((-16.4, sw*.7, z0+2.2), (-20.0, sw*1.3, z0+7.2+P['air']*2), 1.9, .5, 'tip', 'tail', n=8, bend=(-1.1, 0, -.4))
        with m.push((8.2, 0, 16.4+bob*.6+b*.5), ('s', -g*5)): H = stoathead(m)
        for i, (f, d) in enumerate(((3.4, 1), (3.4, -1), (-7.4, 1), (-7.4, -1))):
            leg(m, f, d*2.3, 5.2+bob*.6, 1.3, 'white', P, (0, .10, .5, .60)[i], f'l{i}', amp=3.2, lift=2.0)
    eyes(m, H, P, f=.76, s=.62, u=.30, kind='fierce', col='amber')


def stoathead(m):
    H = m.ell((0, 0, 0), (4.5, 4.5, 3.8), 'white', 'head')
    m.taper((2.4, 0, -.6), (6.0, 0, -1.5), 3.0, 1.5, 'white', 'head', n=6); m.ell((7.3, 0, -1.2), (.8, 1.1, .85), 'tip', 'nose')
    for d in S2: m.ell((-1.6, d*3.5, 2.7), (1.1, 1.5, 1.7), 'white', f'ear{d}', pat=lambda f, s, u: [(f > .3, 'cheek')])
    return H


def faience(m, P):
    """oie de porcelaine blanche et bleue, recollee d'un filet d'or."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*.8*P['walk']; lo = -2.4 if sl else 0
    def motif(f, s, u):
        a = np.arctan2(s, f)/(2*pi)*5+.1; p = (a % 1)-.5; q = (u-.06)*1.35
        fleur = np.abs(np.sqrt((p*1.25)**2+q*q)-.34) < .12
        return [((abs(u+.62) < .12), 'blue'), (fleur | ((p*1.25)**2+q*q < .02), 'blue'), ((abs(f+.15+np.sin(u*7)*.13) < .045) & (s < 0) & (u > -.3), 'gold')]
    with m.push((0, 0, bob+lo), ('f', sin(w)*6*P['walk'])):
        m.ell((-1.4, 0, 6.8+b*.2), (5.7, 4.7, 4.5+b*.3), 'white', 'body', pat=motif)
        m.taper((-6.0, 0, 8.2), (-9.2, P['sway']*.8, 10.8), 2.1, .7, 'white', 'tail', n=6, mats=lambda t: 'blue' if t > .68 else 'white')
        fl = P['flap']
        for d in S2:
            with m.push((-.8, d*4.1, 8.7), ('f', d*(fl*100-8))): m.ell((-1.3, d*.7, -1.9), (4.4, 1.2, 3.0), 'white', f'wing{d}', pat=lambda f, s, u: [((f < -.30), 'blue'), ((abs(f+.02) < .13), 'blue2'), (((f-.46)**2+(u-.1)**2 < .09), 'blue')])
        if sl:
            m.taper((2.8, 0, 7.8), (2.8, 1.4, 10.8), 2.6, 2.3, 'white', 'neck', n=7, bend=(1.6, 0, 0)); hd = (2.6, 1.8, 12.6)
        else:
            m.taper((2.6, 0, 8.4), (3.8, 0, 15.6+b*.4), 2.9, 2.3, 'white', 'neck', n=10, bend=(1.5, 0, 0), mats=lambda t: 'blue' if .30 < t < .42 else 'blue2' if .50 < t < .58 else 'white'); hd = (4.4, 0, 18.0+b*.5)
        with m.push(hd, ('s', -12 if sl else sin(w*2)*4*P['walk'])):
            H = m.ell((0, 0, 0), (4.9, 5.3, 4.7), 'white', 'head', pat=lambda f, s, u: [((abs(s) < .28) & (u > .35) & (f < .5), 'blue')])
            m.taper((4.0, 0, -.9), (7.8, 0, -1.7), 2.1, 1.4, 'gold', 'beak', n=5)
    if not sl:
        for i, d in enumerate(S2):
            a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*1.9*P['walk']; df = sin(a)*2.1*P['walk']
            m.taper((-.6+df*.4, d*2.6, 4), (df, d*2.8, 1+du-P['air']), .9, .8, 'gold', f'ft{d}', n=4); m.ell((1.6+df, d*2.9, .8+du-P['air']), (2.5, 1.9, .75), 'gold', f'ft{d}')
    eyes(m, H, P, f=.70, s=.68, u=.22, kind='eye', col='blue')
    for d in S2: m.decal(H, (.66, d*.74, -.22), 'dot2', 'cheek')


def cendral(m, P):
    """vautour de cendre : voute, silencieux, des braises au bout des plumes."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.2*P['walk']; lo = -3.4 if sl else 0; fl = P['flap'] if P['anim'] == 'hop' else .10*b+.10*abs(sin(w))*P['walk']
    with m.push((0, 0, bob+lo), ('f', sin(w)*5*P['walk'])):
        m.ell((-1.6, 0, 10.4+b*.2), (6.4, 5.4, 7.0+b*.3), 'body', 'body', ('s', 24))
        for d in (-1, 0, 1): m.taper((-6.0, d*1.6, 6.8), (-10.6, d*3.0, 3.2), 1.7, .7, 'wing', 'tail', n=7, mats=lambda t: 'ember' if t > .82 else 'wing')
        for d in S2:                                                  # ailes en cape
            with m.push((-.2, d*4.4, 15.4+b*.3), ('f', d*(fl*100-6)), ('s', 10)):
                m.ell((-.6, d*.9, -1.4), (4.4, 2.0, 3.8), 'wing2', f'wing{d}')
                for k in range(5):
                    x = 2.6-k*2.0; L = 9.4+k*.55; m.taper((x, d*1.4, -2.2), (x-1.8, d*(1.9+k*.12), -L), 1.65, .75, 'wing', f'wing{d}', n=9, mats=lambda t, k=k: 'ember2' if t > .93 else 'ember' if t > .80 else 'wing2' if (k % 2 and t < .5) else 'wing')
        for k in range(11):                                           # collerette de cendre
            a = 2*pi*k/11; m.ell((3.2+cos(a)*1.0, sin(a)*4.0, 15.4+cos(a)*2.6+b*.3), 1.9, 'ash' if k % 2 else 'ash2', 'ruff')
        nk = (7.4, 0, 14.6+b*.3) if not sl else (6.6, 0, 11.6)
        m.taper((3.8, 0, 16.4), nk, 2.1, 1.9, 'skin', 'neck', n=7, bend=(.6, 0, 1.6))
        with m.push((nk[0]+1.4, 0, nk[2]+.4), ('s', -10+sin(w*2)*5*P['walk']-(14 if sl else 0))):
            H = m.ell((0, 0, 0), (3.7, 3.6, 3.3), 'skin', 'head', pat=lambda f, s, u: [((u > .55) & (f < .4), 'ash2')])
            m.taper((2.6, 0, -.4), (6.0, 0, -.9), 1.9, 1.3, 'beak', 'beak', n=6); m.taper((6.0, 0, -.9), (6.6, 0, -3.4), 1.3, .5, 'beak2', 'beak', n=5)
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*2.4*P['walk']; df = sin(a)*2.4*P['walk']
        if sl: continue
        m.taper((-.6+df*.4, d*2.6, 5.4), (df, d*2.8, 1.2+du-P['air']), 1.2, .8, 'beak2', f'ft{d}', n=5)
        for t in (-1, 0, 1): m.taper((df, d*2.8, .9+du-P['air']), (3.2+df, d*2.8+t*1.7, .6+du-P['air']), .75, .5, 'beak2', f'ft{d}', n=4)
    if not P['walk'] and not P['air']:                                # braises qui montent
        for k, (f, s) in enumerate(((-6.4, 5.6), (-3.0, -7.0), (-7.6, -2.0))):
            t = (P['ph2']+k*.37+b*.2) % 1; m.ell((f, s, 12+lo+9*t), .85-.45*t, 'ember2' if t < .5 else 'ember', f'sp{k}')
    eyes(m, H, P, f=.68, s=.70, u=.24, kind='fierce', col='ember2')


def menhir(m, P):
    """gorille des cimes : des pierres levees gravees sur le dos."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*.8*P['walk']; lo = -4.0 if sl else 0; roll = sin(w)*4*P['walk']
    lit = 'rune2' if (b > .5 or P['air'] > .3) else 'rune'
    def carve(f, s, u):
        side = np.where(abs(f) > .97, s, f); r = np.sqrt((side*.95)**2+((u-.38)*1.7)**2)
        return [((r < .82) & (r > .42), lit), ((r < .16), lit), ((abs(u+.42) < .10), lit), ((u > .97), 'stone2'), ((u < -.80), 'moss')]
    with m.push((0, 0, bob+lo), ('f', roll)):
        m.ell((1.2, 0, 13.0+b*.3), (6.4, 8.2, 6.6+b*.35), 'fur', 'body', pat=lambda f, s, u: [((f > .45) & (u < .30), 'skin')])
        m.ell((-5.2, 0, 9.4), (5.4, 6.0, 5.2), 'fur', 'body')
        for (f, s, u, h, t, y) in ((-2.4, 0, 21.4, 5.4, 6, 0), (-3.6, 5.2, 18.4, 3.9, 10, 16), (-3.4, -5.4, 18.0, 3.5, 4, -18), (-7.6, .6, 15.6, 3.2, 26, 8)):
            with m.push((f, s, u), ('s', t), ('f', -y)):
                m.convex((0, 0, 0), (1.9, 2.5, h), BOX, 'stone', f'st{s}{f}', pat=carve); m.convex((0, 0, h+.4), (1.2, 1.7, .8), BOX, 'stone2', f'st{s}{f}')
        with m.push((7.2, 0, 14.0+b*.5-(1.4 if sl else 0)), ('s', -8 if sl else sin(w*2)*3*P['walk'])):
            H = m.ell((0, 0, 0), (4.3, 4.6, 4.6), 'fur', 'head', pat=lambda f, s, u: [((f > .30) & (u < .42), 'skin')])
            m.ell((3.1, 0, 1.7), (1.7, 3.9, 1.25), 'skin2', 'brow'); m.ell((3.4, 0, -1.8), (2.1, 3.0, 2.0), 'skin2', 'muzzle')
            for d in S2: m.decal(m.ell((3.41, 0, -1.8), (2.1, 3.0, 2.0), 'skin2', 'muzzle'), (.9, d*.30, .34), 'dot', 'line', part='muzzle', min_face=.05)
    for i, d in enumerate(S2):                                         # longs bras, appui sur les poings
        a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*2.4*P['walk']; df = sin(a)*3.0*P['walk']
        if P['air'] > .2: el = (4.4, d*11.0, 17+bob); fi = (7.6, d*9.0, 22.0)         # frappe sa poitrine en l'air
        else: el = (3.4+df*.5, d*(10.8+(1 if sl else 0)), 9.0+bob+du*.5+lo*.6); fi = (5.6+df+(2 if sl else 0), d*(9.0-(2 if sl else 0)), 2.4+du)
        m.taper((1.6, d*7.0, 15.4+bob+lo), el, 3.4, 2.8, 'fur', f'arm{d}', n=8); m.taper(el, fi, 2.8, 2.6, 'fur', f'arm{d}', n=7); m.ell(fi, (2.7, 2.7, 2.4), 'skin', f'arm{d}')
        a2 = a+pi; du = max(0, cos(a2))*1.6*P['walk']; df = sin(a2)*2.2*P['walk']
        m.taper((-5.6, d*4.0, 7+bob+lo*.6), (-4.4+df, d*4.6, 2.0+du), 3.0, 2.1, 'fur', f'leg{d}', n=6); m.ell((-3.2+df, d*4.7, 1.3+du), (3.0, 2.0, 1.4), 'skin', f'leg{d}')
    Q = dict(P); Q['eye'] = 'closed' if P['eye'] == 'closed' else 'open'
    eyes(m, H, Q, f=.86, s=.46, u=.14, kind='fierce', col='rune2')


def frimas(m, P):
    """cerf de l'hiver, masque pale et bois de glace."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.1*P['walk']
    coat = lambda f, s, u: [((u < -.50), 'frost'), (((np.sin(f*11+s*5)*np.sin(s*9-f*4) > .62) & (u > .25)), 'frost')]
    lo = -8.6 if sl else 0; z = 14.4+bob+lo
    m.ell((-2.4, 0, z+b*.2), (7.4, 4.2, 4.5+b*.3), 'coat', 'body', pat=coat); m.ell((3.0, 0, z+.8), (4.0, 4.0, 4.9), 'coat', 'body')
    m.taper((-9.2, 0, z+1.8), (-10.8, P['sway'], z+.2), 1.6, .8, 'frost', 'tail', n=4)
    hd = (8.6, 0, 24.4+bob*.8+b*.5) if not sl else (7.6, 0, 11.6+b*.3)
    m.taper((4.4, 0, z+2.6), (hd[0]-1.0, 0, hd[2]-1.0), 3.5, 2.4, 'coat', 'neck', n=9, bend=(.4, 0, -.5))
    for k in range(9):                                                 # jabot de givre
        t = k/8; f0 = 5.6+t*2.4; m.taper((f0, (k % 3-1)*1.6, z+1.6+t*6.6 if not sl else z+.6+t*2), (f0+1.1, (k % 3-1)*2.0, z-2.4+t*6.4 if not sl else z-1.6+t*2), 1.55, .5, 'frost', 'ruff', n=5)
    with m.push(hd, ('s', sin(w*2)*4*P['walk']-P['air']*10-(6 if sl else 0))):
        H = m.ell((0, 0, 0), (3.9, 3.8, 3.7), 'coat', 'head', pat=lambda f, s, u: [((f > .05) & (abs(s) < .80), 'bone')])
        m.taper((2.2, 0, -.6), (7.4, 0, -2.6), 2.7, 1.7, 'bone', 'head', n=8); m.ell((8.6, 0, -2.5), (1.0, 1.4, 1.1), 'line', 'nose')
        for d in S2:
            m.taper((-1.0, d*3.0, 1.0), (-1.8, d*6.6, .8), 1.4, .6, 'coat', f'ear{d}', n=5)
            P0 = (-.4, d*1.7, 3.0); P1 = (-2.8, d*5.6, 7.6); P2 = (-1.2, d*8.2, 13.6)
            m.taper(P0, P1, 1.15, 1.0, 'ice', f'an{d}', n=8, bend=(-.6, d*.6, -.4)); m.taper(P1, P2, 1.0, .5, 'ice', f'an{d}', n=8, bend=(-.8, d*.8, 0), mats=lambda t: 'ice2' if t > .7 else 'ice')
            for q, e in (((-1.4, d*3.4, 5.0), (3.2, d*3.4, 8.8)), ((-2.9, d*5.8, 8.2), (1.4, d*4.4, 12.6)), ((-2.7, d*6.9, 10.4), (-5.4, d*10.6, 13.6))): m.taper(q, e, .85, .45, 'ice', f'an{d}', n=7, mats=lambda t: 'ice2' if t > .6 else 'ice')
    for i, (f, d) in enumerate(((3.6, 1), (3.6, -1), (-6.8, 1), (-6.8, -1))):
        if sl: m.taper((f, d*3.6, 2.2), (f+(5.4 if f > 0 else 4.2), d*3.8, 1.1), 1.4, .9, 'coat', f'l{i}', n=6, mats=lambda t: 'ice2' if t > .8 else 'coat'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); du = max(0, cos(a))*2.8*P['walk']; df = sin(a)*3.6*P['walk']+(2.6 if f > 0 else -2.6)*P['air']
        kn = (f+df*.4+(.5 if f > 0 else -.9), d*2.5, 7.4+bob*.5+du*.8)
        m.taper((f, d*2.5, 12.6+bob), kn, 1.9, 1.15, 'coat', f'l{i}', n=6); m.taper(kn, (f+df, d*2.5, 1.4+du), 1.1, .95, 'coat', f'l{i}', n=7, mats=lambda t: 'frost' if t > .55 else 'coat'); m.ell((f+df+.3, d*2.5, .9+du), (1.4, 1.2, 1.0), 'ice2', f'l{i}')
    Q = dict(P); Q['eye'] = 'closed' if P['eye'] == 'closed' else 'open'
    eyes(m, H, Q, f=.62, s=.72, u=.22, kind='glow', col='ice')


def protee(m, P):
    """salamandre des profondeurs : large tete, crete, queue en palette, lueurs sur les flancs."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; ph2 = P['ph2']*2*pi; on = lambda k: 'lum2' if (k+int(P['ph']*6)+int(b > .5)) % 3 == 0 else 'lum'
    N = 20; pts = []
    for i in range(N):
        t = i/(N-1)
        if sl: a = -.4+t*pi*1.7; r = 7.4-2.4*t; pts.append((cos(a)*r, sin(a)*r, 2.6+t*.8, t))
        else: pts.append((4.6-t*17+max(0, t-.55)*6, sin(w-t*6.0)*(.6+4.4*t)*P['walk']+(9.0*t*t+P['sway']*1.2*t)*(1-P['walk']), 4.2+P['air']*2.6*sin(pi*t)+.2*b-t*1.4, t))
    for i, (f, s, u, t) in enumerate(pts):
        r = 3.1*(1-.70*max(0, t-.30)); m.ell((f, s, u), (1.6, r, r*.86), 'skin', 'body', pat=lambda f, s, u, i=i: [((u < -.40), 'pale'), ((abs(s) < .62) & (u > .15) & (i % 5 in (1, 2)), 'band')])
        cr = 2.2*max(0, t-.50)*2.0+.3
        (m.ell((f-.5, s, u+r*.8+cr*.35), (1.15, .5, cr), 'fin' if i % 2 else 'fin2', 'fin') if t > .45 else None)
        if t > .62: m.ell((f, s, u-r*.7), (1.2, .5, 2.4*(t-.55)*1.7), 'fin2', 'fin')
    for k in range(5):
        f, s, u, t = pts[3+k*3]; r = 3.1*(1-.70*max(0, t-.30))
        for d in S2: m.ell((f, s+d*r*.86, u+r*.20), .85, on(k), f'lu{k}{d}')
    hf, hs, hu, _ = pts[0]
    with m.push((hf+(0 if sl else 1.8), hs, hu+(1.6 if sl else 2.6)+b*.35), ('u', 96 if sl else -sin(w)*8*P['walk'])):
        H = m.ell((1.8, 0, .6), (5.0, 6.1, 4.1), 'skin', 'head', pat=lambda f, s, u: [((f > .16) & (u < .50-.55*abs(s)*abs(s)), 'pale'), ((u > .30) & (np.abs(np.abs(s)-.50) < .20) & (f < .25), 'band')])
        for d in S2:
            for k in range(3):                                         # branchies plumeuses, en couronne
                q = (-1.4-k*.5, d*4.4, 2.6-k*1.3); sw = sin(ph2+k)*.7+P['lag']*1.6; e = (-3.2-k*.6-sw, d*(8.6-abs(k-1)*.6), 8.4-k*3.9+b*.6)
                m.taper(q, e, 1.0, .7, 'gill', f'g{d}{k}', n=7)
                for t in (.4, .65, .9): p = [q[j]+(e[j]-q[j])*t for j in range(3)]; m.ell((p[0]-.4, p[1], p[2]+.9), .85, 'gill2', f'g{d}{k}')
        eyes(m, H, P, f=.80, s=.50, u=.30, kind='eyeB', col='lum')
        for s in (-.26, -.09, .09, .26): m.decal(H, (.92, s, -.04+abs(s)*.50), 'dot', 'mouth')
        for d in S2: m.decal(H, (.76, d*.66, -.02), 'dot2', 'cheek')
    if not sl:
        for i, (f, d) in enumerate(((2.6, 1), (2.6, -1), (-6.6, 1), (-6.6, -1))): m.taper((f, d*2.4, 3.4), (f+.4, d*4.6, 2.4), 1.35, 1.2, 'skin', f'l{i}', n=4); leg(m, f+.4, d*4.8, 2.6, 1.15, 'skin', P, (0, .5, .5, 0)[i], f'l{i}', 'pale', amp=2.2, lift=1.2, fr=1.35)


def bulle(m, P):
    """capybara des sources chaudes. Rien ne le presse."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*.6*P['walk']; lo = -3.4 if sl else 0; z = 8.4+bob+lo
    m.ell((-2.2, 0, z+b*.25), (8.2, 6.2, 5.8+b*.4), 'fur', 'body', pat=lambda f, s, u: [((u < -.45), 'dark'), ((u+np.sin(f*7+s*5)*.10 > .66), 'foam')])
    m.ell((3.6, 0, z+1.0), (4.6, 5.2, 5.2), 'fur', 'body')
    for k, (f, s, r) in enumerate(((-3.6, 1.8, 2.0), (-1.0, -1.6, 2.3), (-5.6, -1.4, 1.6), (.8, 2.2, 1.5))): m.ell((f, s, z+5.4+b*.4), r, 'foam', f'fo{k}')
    with m.push((7.4, 0, (6.2 if sl else 14.0+bob*.8+b*.4)), ('s', 4 if sl else 0)):
        H = m.ell((0, 0, 0), (4.8, 4.9, 4.6), 'fur', 'head')
        m.taper((2.0, 0, -.9), (6.2, 0, -1.4), 4.0, 3.4, 'fur', 'head', n=6); N = m.ell((8.0, 0, -1.2), (1.8, 3.2, 3.1), 'dark', 'muz')
        for d in S2:
            m.decal(N, (.86, d*.42, .42), 'dot', 'line', part='muz', min_face=.05); m.ell((-1.4, d*3.6, 3.7), (1.0, 1.3, 1.5), 'dark', f'ear{d}')
        m.ell((-.2, 0, 5.2), (2.5, 2.9, 1.0), 'towel', 'towel'); m.ell((-.2, 0, 6.2), (2.0, 2.4, .8), 'towel2', 'towel')
    if not P['air']:                                                   # bulles et vapeur
        for k, (f, s) in enumerate(((-5.0, 3.4), (-1.6, -3.6), (1.0, 3.8))):
            t = (P['ph2']+k*.34+(b*.25 if sl else 0)) % 1; m.ell((f+sin(t*6+k)*.8, s, z+8+8*t), 1.35-.75*t, 'steam' if k % 2 else 'bub', f'bu{k}')
    if not sl:
        for i, (f, d) in enumerate(((4.0, 1), (4.0, -1), (-6.6, 1), (-6.6, -1))): leg(m, f, d*3.6, 5.0+bob, 1.7, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'dark', amp=1.9, lift=1.3)
    k = {'open': 'closed' if P['anim'] == 'idle' and b > .5 else 'eyeS', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.52, d*.80, .36), k, None)
    for d in S2: m.decal(H, (.40, d*.88, -.05), 'dot2', 'cheek')


# ------------------------------------------------------------------ lot 6
def once(m, P):
    """panthere des neiges : rosettes en flocons, queue enorme."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']
    def ros(kf, off=0):
        def pat(f, s, u):
            a = np.arctan2(s, u)/pi*2.6; x = f*kf+off; row = np.floor(a); p = ((x+row*.5) % 1)-.5; q = (a % 1)-.5; r = np.sqrt(p*p+q*q*.8)
            return [((r < .40) & (r > .17) & (u > -.35), 'spot'), (u < -.5, 'snow')]
        return pat
    tail = lambda t: 'spot' if (t*7) % 1 < .34 or t > .92 else 'fur'
    if sl:
        m.ell((-1.0, 0, 4.4+b*.35), (7.8, 6.6, 4.7+b*.4), 'fur', 'body', pat=ros(1.7))
        m.taper((-7.4, -2, 3.0), (6.8, 7.4, 2.6), 2.2, 2.4, 'fur', 'tail', n=16, bend=(-2.6, 4.6, 0), mats=tail)
        with m.push((5.8, -.8, 5.2+b*.2), ('s', 8)): H = cathead2(m)
    else:
        bob = abs(sin(w))*.7*P['walk']; crouch = -.8*P['walk']; z = 8.8+bob+crouch
        m.ell((-2.6, 0, z+b*.2), (7.6, 4.3, 4.3+b*.3), 'fur', 'body', pat=ros(1.7)); m.ell((3.0, 0, z+.5), (3.9, 4.3, 4.6), 'fur', 'body', pat=ros(1.1, .3))
        sw = -sin(w)*2.8*P['walk']+P['sway']*2.8
        queue_souple(m, (-7.8, 0, z+1.0), (-12.8, sw*.1, z+.2), (-14.8, 1.2+sw*.5, z+3.0+P['air']), (-12.8, 3.4+sw*1.0, z+6.8+P['air']*1.5), lambda t: 2.7-.5*min(1, t*2)-.3*max(0, t-.8)/.2, lambda t: 'fur' if t < .30 else tail(t))
        with m.push((6.8, 0, 12.8+bob+crouch*1.6+b*.5), ('s', sin(w*2)*3*P['walk'])): H = cathead2(m)
        for i, (f, d) in enumerate(((3.6, 1), (3.6, -1), (-6.4, 1), (-6.4, -1))): leg(m, f, d*2.7, 6.6+bob, 1.75, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'snow', amp=3.3, lift=1.9, fr=2.1)
    eyes(m, H, P, f=.76, s=.60, u=.32, kind='fierce', col='ice')


def cathead2(m):
    H = m.ell((0, 0, 0), (4.8, 5.6, 4.6), 'fur', 'head', pat=lambda f, s, u: [((u > .50) & ((abs(s)*3.2) % 1 < .42) & (f < .75), 'spot')])
    for d in S2:
        m.ell((4.0, d*1.4, -1.4), (1.9, 1.9, 1.6), 'snow', 'muz'); m.ell((-1.0, d*4.1, 3.6), (1.2, 1.9, 1.8), 'fur', f'ear{d}', pat=lambda f, s, u: [(f > .3, 'spot')])
        m.taper((-.4, d*4.6, -1.4), (-1.6, d*6.6, -2.8), 1.6, .5, 'snow', f'jaw{d}', n=4)
    m.ell((5.4, 0, -.2), (.9, 1.3, .8), 'nose', 'nose')
    return H


def baron(m, P):
    """morse a l'immense moustache, tres digne."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; g = sin(w)*P['walk']; lift = max(0, g)*2.0; tw = P['sway']*1.4
    m.ell((-1.6, 0, 6.2+lift*.5+b*.3), (8.6, 7.4, 6.2+b*.45), 'hide', 'body', ('s', 4 if sl else 16+g*6), pat=lambda f, s, u: [((u < -.38), 'belly'), (((f*5+abs(s)) % 1 < .12) & (u > .2) & (f < .2), 'fold')])
    m.ell((-8.6, 0, 3.8+max(0, -g)*1.4), (5.0, 4.4, 3.5), 'hide', 'rear')
    for d in S2: m.ell((-14.0, d*2.7+g*.8, 2.0+max(0, -g)*2.2+P['air']*2.4), (3.6, 1.9, 1.0), 'fold', f'tf{d}', ('u', -d*26), ('s', -14))
    if not sl: m.taper((3.0, 0, 8+lift*.7), (5.0, 0, 12.6+lift), 6.2, 5.6, 'hide', 'body', n=5)
    hc = (7.4, 0, 6.6+b*.2) if sl else (6.2+g*.6, 0, 15.0+lift+b*.6)
    with m.push(hc, ('s', -2 if sl else g*4)):
        H = m.ell((0, 0, 0), (5.4, 6.0, 5.2), 'hide', 'head')
        for d in S2:
            m.taper((4.0, d*1.9, -3.2), (4.9, d*2.3, -9.6 if not sl else -5.4), 1.05, .5, 'ivory', f'tusk{d}', n=9, mats=lambda t: 'gold' if .30 < t < .46 else 'ivory')
            m.ell((4.4, d*2.0, -1.6), (2.7, 2.6, 2.1), 'tash', 'tash')
            m.taper((4.4, d*3.4, -1.4), (3.4, d*8.6, -2.8), 2.0, 1.2, 'tash', 'tash', n=7); m.taper((3.4, d*8.6, -2.8), (3.2, d*10.6, .4+tw*.6), 1.2, .5, 'tash', 'tash', n=6)
            m.taper((3.4, d*1.4, 3.4), (2.9, d*4.0, 3.9+tw*.3), 1.0, .6, 'tash', f'brow{d}', n=5)
        m.ell((6.0, 0, .5), (1.3, 1.9, 1.2), 'line', 'nose')
    for d in S2:
        with m.push((3.8, d*6.6, 5.4+lift*.6), ('s', g*20), ('f', d*(20+P['air']*46))): m.ell((.8, d*1.4, -3.0), (2.4, 1.4, 3.7), 'fold', f'fl{d}')
    for d in S2: m.decal(H, (.76, d*.56, .44), {'open': 'eye', 'closed': 'closed', 'happy': 'happy'}[P['eye']], None)


def ribambelle(m, P):
    """une petite famille de manchots qui ne se quitte jamais."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']
    def bird(f0, s0, k, big, ph, turn):
        a = w+ph*2*pi; bob = abs(sin(a))*1.0*P['walk']*k; jump = P['air']*(2.6*sin(ph*9)+1.4) if not big else 0; br = b if big else (1-b if ph > .5 else b)
        back, front = ('coat', 'white') if big else ('down', 'down2')
        with m.push((f0, s0, max(0, jump)), ('u', turn), ('f', sin(a)*8*P['walk']), scale=(k, k, k)):
            B = m.ell((0, 0, 7.0+bob+br*.2), (5.0, 5.2, 6.4+br*.3), back, f'body{ph}', pat=lambda f, s, u: [((f > .15) & (abs(s) < .72), front)])
            if big:
                H = m.ell((1.0, 0, 14.8+bob+br*.4), (4.4, 4.7, 4.2), 'coat', f'head{ph}')
                for d in S2: m.ell((1.6, d*3.6, 12.4+bob+br*.4), (1.9, 1.5, 2.1), 'gold', f'neck{ph}')
                m.taper((4.8, 0, 14.4+bob+br*.4), (8.0, 0, 13.6+bob+br*.4), 1.3, .6, 'beak', f'bk{ph}', n=5)
            else:
                H = m.ell((1.0, 0, 13.6+bob+br*.4), (5.2, 5.6, 5.0), 'down', f'head{ph}', pat=lambda f, s, u: [((f > .12) & (((abs(s)-.40)/.44)**2+((u+.02)/.56)**2 < 1), 'white')])
                m.taper((5.6, 0, 12.8+bob+br*.4), (7.6, 0, 12.0+bob+br*.4), 1.4, .7, 'beak', f'bk{ph}', n=4)
            for d in S2:
                with m.push((-.2, d*4.8, 10.6+bob), ('f', d*(P['air']*95+8+abs(sin(a))*14*P['walk']))): m.ell((-.2, d*.5, -3.0), (2.0, 1.0, 3.8), back, f'fl{ph}{d}')
                if not sl:
                    q = a+(0 if d > 0 else pi); m.ell((2.2+sin(q)*1.8*P['walk'], d*2.4, .9+max(0, cos(q))*1.6*P['walk']), (2.2, 1.7, .9), 'line', f'ft{ph}{d}')
        eyes(m, H, P, f=.78, s=.50, u=.26 if big else .22, kind='eyeS' if not big else 'eye')
        if not big:
            for d in S2: m.decal(H, (.74, d*.64, -.08), 'dot', 'cheek')
    q = .72 if sl else 1
    bird(-3.6, 0, .90, True, 0, 0); bird(6.4*q, .6, .60, False, .31, 0)
    bird(-.2*q, 8.2*q, .58, False, .62, -14 if sl else 6); bird(-1.0*q, -8.2*q, .64, False, .87, 14 if sl else -6)


def enclume(m, P):
    with m.push(scale=(1.2, 1.2, 1.2)): return _enclume(m, P)


def _enclume(m, P):
    """rhinoceros de fer forge : plaques rivetees, enclume pour corne, queue en chaine et marteau."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*.7*P['walk']; lo = -4.2 if sl else 0; z = 10.0+bob+lo; hot = 'heat2' if b > .5 or P['air'] > .3 else 'heat'
    def forge(seed):                                                   # martelage + rouille
        def pat(f, s, u):
            n = np.sin(f*9+seed)*np.sin(s*8+u*7+seed*2); r = np.sin(f*4.3+s*3+seed*3)*np.sin(u*5+s*2.2+seed)
            return [((n > .55), 'iron3'), ((r > .74) & (u < .45), 'rust'), (u < -.62, 'hide')]
        return pat
    def rivets(cf, cu, rs, ru, part, angs, rad=.62):
        for q in angs:
            t = math.radians(q); m.ell((cf, sin(t)*rs, cu+cos(t)*ru), rad, 'rivet', part)
    m.ell((-2.6, 0, z+b*.25), (8.4, 6.0, 5.8+b*.35), hot, 'core')                                                     # le foyer, visible dans les joints
    m.ell((-7.0, 0, z-.2+b*.2), (4.7, 6.5, 6.1+b*.3), 'iron', 'rump', pat=forge(1)); rivets(-4.9, z-.2, 6.0, 5.8, 'rump', (-78, -46, -15, 15, 46, 78))
    m.ell((-1.0, 0, z+.4+b*.25), (3.3, 7.0, 6.7+b*.35), 'iron2', 'mid', pat=forge(2)); rivets(.4, z+.4, 6.6, 6.5, 'mid', (-70, -34, 0, 34, 70))
    m.ell((4.4, 0, z+.8+b*.2), (4.5, 6.9, 6.5), 'iron', 'shld', pat=forge(3))
    for d in S2:
        m.ell((4.4, d*5.0, z+1.2), (3.9, 2.5, 4.4), 'iron2', f'pl{d}', pat=lambda f, s, u: [((np.sqrt(f*f+u*u) > .80), 'steel'), ((np.sin(f*9)*np.sin(u*8) > .6), 'iron3')])
        for q in (30, 150, 270): m.ell((4.4+cos(math.radians(q))*2.1, d*7.2, z+1.2+sin(math.radians(q))*2.4), .6, 'rivet', f'pl{d}')
    # queue : maillons et marteau
    sw = P['sway']*1.4-sin(w)*1.2*P['walk']; base = np.array((-11.2, 0, z+1.0)); tip = np.array((-15.0, sw, (z-5.4 if not sl else 1.8)+P['air']*6))
    for k in range(5): p = base+(tip-base)*(k/4); m.ell(p, (1.0, .7 if k % 2 else 1.1, 1.25), 'steel' if k % 2 else 'iron2', f'ch{k}')
    m.convex(tip+np.array((-.3, 0, -1.6)), (1.2, 2.3, 1.3), BOX, 'steel', 'ham', pat=lambda f, s, u: [((abs(s) > .62), 'iron2')])
    with m.push((9.6, 0, (6.6 if sl else 11.2+bob*.8+b*.4)), ('s', -6 if sl else -8+sin(w*2)*3*P['walk']+P['air']*14)):
        H = m.ell((0, 0, 0), (4.8, 4.9, 4.6), 'hide', 'head'); m.taper((2.4, 0, -1.2), (7.4, 0, -2.4), 4.0, 3.1, 'hide', 'head', n=7)
        m.ell((.6, 0, 1.6), (4.4, 3.9, 3.5), 'iron2', 'plate', pat=lambda f, s, u: [((abs(s) > .84), 'steel'), ((np.sin(f*9)*np.sin(s*8) > .6), 'iron3')]); m.ell((1.6, 0, 5.0), .65, 'rivet', 'plate')
        for d in S2: m.ell((9.6, d*1.5, -1.6), (.7, .7, .6), 'line', 'nostril')
        m.taper((7.0, 0, -.2), (7.2, 0, 1.8), 2.8, 1.35, 'iron2', 'pied', n=5); m.taper((7.2, 0, 1.8), (7.2, 0, 4.6), 1.35, 1.7, 'iron2', 'pied', n=5); m.ell((7.2, 0, 2.2), (1.9, 1.9, .55), hot, 'pied')
        m.convex((6.8, 0, 6.5), (3.8, 1.9, 1.4), BOX, 'steel', 'horn', pat=lambda f, s, u: [((u < -.1) & (u > -.97), 'iron2'), ((u > .97) & (np.abs(f+.55) < .10), 'iron2')]); m.taper((10.4, 0, 6.7), (14.6, 0, 7.8), 1.45, .45, 'steel', 'horn', n=9)
        for d in S2: m.taper((-2.4, d*3.6, 2.8), (-3.6, d*5.6, 6.2), 1.6, .5, 'hide', f'ear{d}', n=6)
    for i, (f, d) in enumerate(((4.4, 1), (4.4, -1), (-7.2, 1), (-7.2, -1))):
        if sl: m.ell((f+1.4, d*5.4, 1.8), (3.2, 2.2, 1.8), 'hide', f'l{i}'); m.ell((f+3.4, d*5.4, 1.3), (1.4, 2.0, 1.2), 'horn', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.4*P['walk']; du = max(0, cos(a))*1.6*P['walk']
        m.taper((f, d*4.0, 7+bob), (f+df, d*4.0, 2.4+du), 2.6, 2.4, 'hide', f'l{i}', n=5); m.ell((f+df*.75, d*4.0, 3.9+du*.8), (2.85, 2.75, 1.3), 'iron', f'cf{i}'); m.ell((f+df*.75+2.3, d*4.6, 4.0+du*.8), .55, 'rivet', f'cf{i}')
        m.ell((f+df+.4, d*4.0, 1.4+du), (3.0, 2.7, 1.5), 'hide', f'l{i}')
        for k in (-1, 0, 1): m.ell((f+df+2.9, d*4.0+k*1.5, 1.0+du), (.8, .75, .9), 'horn', f'l{i}')
    Q = dict(P); Q['eye'] = 'closed' if P['eye'] == 'closed' else 'open'
    eyes(m, H, Q, f=.56, s=.84, u=.06, kind='fierce', col='heat2')


def apis(m, P):
    with m.push(scale=(1.2, 1.2, 1.2)): return _apis(m, P)


def _apis(m, P):
    """taureau antique : le soleil entre les cornes, un grand collier, des ailes dorees sur les flancs."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*.9*P['walk']; lo = -5.6 if sl else 0; z = 11.0+bob+lo
    def wing(f, s, u):                                                 # aile en trois rangs de plumes
        x = -(f-.34); y = u+.42; r = np.sqrt(x*x+y*y); a = np.arctan2(y, x)/pi; on = (abs(s) > .22) & (a > .03) & (a < .56); st = (a*8.5+np.floor(r*2.4)*.5) % 1
        return [((u < -.66), 'under'), (on & (r > .20) & (r < 1.18) & (st < .62), 'gold'), (on & (r > .54) & (r < .70), 'turq'), ((abs(s) > .22) & (r < .20), 'gold'), ((abs(s) < .13) & (u > 0) & (np.sin(f*15) > .1), 'gold')]
    def usekh(f, s, u):                                                # collier large a bandes
        q = f*.86-u*.34; k = np.arctan2(s, u)/pi*22 % 1
        return [((q > .12) & (q < .74), 'gold'), ((q > .20) & (q < .34) & (k < .62), 'turq'), ((q > .40) & (q < .52), 'red'), ((q > .58) & (q < .68) & (k < .6), 'turq')]
    m.ell((-3.0, 0, z+b*.2), (7.8, 5.1, 5.1+b*.3), 'coat', 'body', pat=wing); m.ell((3.0, 0, z+1.8), (5.2, 5.5, 6.3), 'coat', 'shld', pat=usekh); m.ell((-.4, 0, z+5.2), (3.6, 3.0, 2.6), 'coat', 'shld')
    for d in S2: m.ell((-8.8, d*2.6, z-.4), (3.4, 2.9, 4.4), 'coat', f'hip{d}')
    tl = (-13.6, P['sway']*1.6-sin(w)*1.4*P['walk'], z-6.0+P['air']*6) if not sl else (-12.0, 4.4, 1.6)
    m.taper((-10.4, 0, z+2.6), tl, .95, .75, 'coat', 'tail', n=10, bend=(-1.6, 0, .6)); m.ell((tl[0], tl[1], tl[2]+1.7), (1.15, 1.15, .6), 'turq', 'tail'); m.taper(tl, (tl[0]-.3, tl[1], tl[2]-2.8), 1.45, .4, 'gold', 'tail', n=5)
    hz = 8.4+b*.2 if sl else 15.6+bob*.9+b*.5
    with m.push((9.0, 0, hz), ('s', -2 if sl else sin(w*2)*3*P['walk']-P['air']*6)):
        H = m.ell((0, 0, 0), (4.6, 4.9, 4.8), 'coat', 'head', pat=lambda f, s, u: [((abs(s) < .20-.20*u) & (f > .4) & (u > -.2) & (u < .62), 'gold'), ((np.abs(abs(s)-.78) < .10) & (u > -.35) & (u < .12) & (f > .2), 'gold')])
        m.taper((2.4, 0, -1.6), (5.8, 0, -3.6), 3.5, 2.7, 'coat', 'head', n=6, mats=lambda t: 'muz' if t > .6 else 'coat')
        for d in S2: m.ell((8.0, d*1.25, -3.2), (.6, .65, .55), 'line', 'nar')
        for k in range(9): q = pi*(.10+.80*k/8)+pi; m.ell((8.1, cos(q)*1.6, -4.5+sin(q)*1.5), .55, 'gold', 'ring')     # anneau
        for k in range(7):                                             # toison bouclee
            m.ell((1.6+cos(k*2.4)*1.7, sin(k*2.4)*2.3, 4.3+(k % 3)*.4), 1.35, 'curl' if k % 2 else 'coat', f'cu{k}')
        for d in S2:
            hr = lambda t: 'gold' if t < .16 or .40 < t < .50 else 'horn'
            m.taper((-.6, d*3.2, 3.0), (-.2, d*8.4, 5.6), 1.8, 1.4, 'horn', f'h{d}', n=10, bend=(0, d*.6, -1.0), mats=hr); m.taper((-.2, d*8.4, 5.6), (.6, d*7.0, 13.0), 1.4, .35, 'horn', f'h{d}', n=10, bend=(0, d*1.8, 0), mats=lambda t: 'gold' if t > .74 else 'horn')
            m.taper((-1.4, d*4.0, 1.2), (-2.0, d*8.2, -.4), 1.6, .7, 'coat', f'ear{d}', n=6); m.taper((-.8, d*4.8, .9), (-1.2, d*7.2, -.1), .8, .4, 'muz', f'ear{d}', n=4)
        lev = 9.8+(P['sway']*.5 if not sl else -1.4); ro = 4.1+b*.25
        for k in range(12): q = 2*pi*k/12+b*.12; L = 1.9 if k % 2 else 1.1; m.taper((-.6, cos(q)*(ro-.3), lev+sin(q)*(ro-.3)), (-.6, cos(q)*(ro+L), lev+sin(q)*(ro+L)), .85, .35, 'sun2', 'ray', n=4)
        m.ell((-.4, 0, lev), (1.3, ro, ro), 'sun2', 'sun', pat=lambda f, s, u: [((s*s+u*u < .70), 'sun'), ((np.abs(np.sqrt(s*s+u*u)-.46) < .07), 'sun2')])
    for i, (f, d) in enumerate(((4.4, 1), (4.4, -1), (-7.6, 1), (-7.6, -1))):
        if sl: m.taper((f, d*4.4, 2.0), (f+4.6, d*4.4, 1.2), 1.9, 1.3, 'coat', f'l{i}', n=7, mats=lambda t: 'gold' if t > .8 else 'turq' if .55 < t < .7 else 'coat'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*3.0*P['walk']+(1.6 if f > 0 else -1.6)*P['air']; du = max(0, cos(a))*2.2*P['walk']
        m.taper((f, d*3.0, 8.6+bob), (f+df*.6, d*3.0, 5.0+du*.7), 2.2, 1.45, 'coat', f'l{i}', n=5); m.taper((f+df*.6, d*3.0, 5.0+du*.7), (f+df, d*3.0, 1.6+du), 1.4, 1.3, 'coat', f'l{i}', n=5)
        m.ell((f+df*.72, d*3.0, 4.2+du*.75), (1.75, 1.75, .75), 'gold', f'br{i}'); m.ell((f+df*.80, d*3.0, 3.3+du*.8), (1.6, 1.6, .45), 'turq', f'br{i}'); m.ell((f+df+.3, d*3.0, 1.1+du), (1.9, 1.6, 1.15), 'gold', f'l{i}')
    Q = dict(P); Q['eye'] = 'closed' if P['eye'] == 'closed' else 'open'
    eyes(m, H, Q, f=.66, s=.70, u=.18, kind='glow', col='sun')


def mirage(m, P):
    """suricate guetteur : son dos ondule comme l'air chaud. Debout a l'arret, a quatre pattes en marche."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']
    heat = lambda f, s, u: [((f < .05) & (np.sin(u*13+np.sin(s*5)*1.2) > .15) & (u > -.6), 'haze1'), ((f < .05) & (np.sin(u*13+np.sin(s*5)*1.2) > .80) & (u > -.6), 'haze2'), ((f > .30) & (abs(s) < .62) & (u < .8), 'cream')]
    flat = lambda f, s, u: [((u > .05) & (np.sin(f*13+np.sin(s*5)*1.2) > .15), 'haze1'), ((u > .05) & (np.sin(f*13+np.sin(s*5)*1.2) > .80), 'haze2'), ((u < -.4), 'cream')]
    ring = lambda t: 'dark' if t > .78 else 'fur'
    if sl:
        m.ell((-1.2, 0, 4.0+b*.4), (6.6, 5.8, 4.2+b*.4), 'fur', 'body', pat=flat); m.taper((-6.6, -1, 2.2), (4.4, 7.0, 1.7), 1.4, .9, 'fur', 'tail', n=13, bend=(-2.4, 4.0, 0), mats=ring)
        with m.push((5.0, 0, 4.9+b*.2), ('s', 10)): H = surihead(m)
    elif P['walk']:
        g = sin(w); bob = max(0, g)*1.5
        m.ell((-2.4, 0, 6.4+bob), (6.8, 3.9, 3.9), 'fur', 'body', ('s', g*5), pat=flat)
        m.taper((-8.6, 0, 6.8+bob), (-14.6, -g*1.8, 14.6), 1.2, .8, 'fur', 'tail', n=11, bend=(-2.2, 0, -.6), mats=ring)
        with m.push((5.6, 0, 11.4+bob*.8), ('s', -g*4)): H = surihead(m)
        for i, (f, d) in enumerate(((2.8, 1), (2.8, -1), (-6.0, 1), (-6.0, -1))): leg(m, f, d*2.4, 5.0+bob, 1.25, 'fur', P, (0, .12, .5, .62)[i], f'l{i}', 'cream', amp=3.0, lift=2.0)
    else:
        turn = P['sway']*24                                            # tourne la tete pour guetter
        m.ell((-.6, 0, 7.6+b*.2), (4.1, 4.3, 6.0+b*.3), 'fur', 'body', pat=heat); m.ell((-1.2, 0, 3.7), (5.2, 6.8, 3.6), 'fur', 'body', pat=heat)
        m.taper((-5.4, 0, 2.6), (-9.8, 6.4+P['sway']*2.0, 4.4+P['air']*3), 1.3, .85, 'fur', 'tail', n=12, bend=(-1.6, 1.0, -1.2), mats=ring)
        with m.push((1.2, 0, 15.6+b*.6), ('u', turn if not P['air'] else 0)): H = surihead(m)
        for d in S2:
            with m.push((2.2, d*4.0, 11.0+b*.3), ('s', P['air']*100), ('f', -d*(18-P['air']*44))): m.taper((0, 0, 0), (2.2, 0, -3.8), 1.35, 1.15, 'fur', f'ar{d}', n=5); m.ell((2.5, 0, -4.4), 1.2, 'dark', f'ar{d}')
            m.ell((2.8, d*3.2, 1.1-P['air']*.5), (2.9, 1.7, 1.15), 'cream', f'ft{d}')
    eyes(m, H, P, f=.80, s=.52, u=.28, kind='eyeB', col='haze2'); m.decal(H, (.99, 0, .04), 'dot', 'dark')
    for d in S2: m.decal(H, (.76, d*.72, -.14), 'dot2', 'cheek')


def surihead(m):
    H = m.ell((0, 0, 0), (5.2, 5.9, 4.8), 'fur', 'head', pat=lambda f, s, u: [((f > .25) & (u < .06), 'cream'), ((f > .30) & (((abs(s)-.52)/.27)**2+((u-.26)/.34)**2 < 1) & (((abs(s)-.50)/.17)**2+((u-.24)/.24)**2 > 1), 'dark')])
    m.taper((3.8, 0, -1.2), (6.4, 0, -1.6), 2.3, 1.2, 'cream', 'snout', n=5); m.ell((7.3, 0, -1.3), (.8, 1.1, .8), 'dark', 'nose')
    for d in S2: m.ell((-1.0, d*5.4, 1.6), (1.1, 1.3, 1.8), 'dark', f'ear{d}')
    for k in range(3): m.taper((.8-k*1.3, 0, 4.5-k*.2), (.2-k*1.5, (k-1)*.8, 6.6-k*.3), .85, .4, 'haze1', 'tuft', n=4)
    return H


def boussole(m, P):
    """taupe dodue aux grandes mains, une rose des vents sur le ventre."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.0*P['walk']; lean = sin(w)*7*P['walk']
    def rose(f, s, u):
        x = np.abs(s)/.62; y = np.abs(u-.02)/.72; star = np.sqrt(x)+np.sqrt(y) < 1.0; X = np.abs(s+u-.02)/.62; Y = np.abs(s-u+.02)/.62; petit = np.sqrt(X)+np.sqrt(Y) < .92
        return [((f > .12) & (s*s*1.7+(u-.02)**2*1.25 < .62), 'belly'), ((f > .12) & petit, 'star2'), ((f > .12) & star, 'star'), ((f > .12) & star & (u > .10), 'north')]
    if sl:
        m.ell((-1.0, 0, 4.6+b*.4), (6.8, 6.4, 4.9+b*.45), 'fur', 'body')
        with m.push((4.6, 0, 5.2+b*.2), ('s', 12)): H = molehead(m, P)
        for d in S2: molehand(m, (7.6, d*4.4, 1.6), d, 0)
    else:
        with m.push((0, 0, bob), ('f', lean)):
            m.ell((-.6, 0, 7.0+b*.2), (6.0, 6.8, 6.6+b*.35), 'fur', 'body', ('s', 14), pat=rose)
            m.taper((-6.0, 0, 3.0), (-9.4, P['sway']*1.4, 4.4), 1.0, .5, 'pink', 'tail', n=6)
            with m.push((1.0, 0, 14.0+b*.6), ('f', -lean*.6), ('u', P['sway']*16)): H = molehead(m, P)
            for d in S2:
                a = sin(w)*d*26*P['walk']+P['air']*105+P['sway']*8*d
                with m.push((2.0, d*5.8, 9.6+b*.3), ('s', a), ('f', d*(16+P['air']*22))): m.taper((0, 0, 0), (1.6, 0, -2.2), 1.7, 1.5, 'fur', f'ar{d}', n=4); molehand(m, (2.4, d*.3, -4.0), d, -62)
        for i, d in enumerate(S2):
            q = 2*pi*(P['ph']+i*.5); m.ell((2.8+sin(q)*1.8*P['walk'], d*3.4, 1.1+max(0, cos(q))*1.8*P['walk']-P['air']*.5), (2.6, 1.8, 1.2), 'pink', f'ft{d}')
    eyes(m, H, P, f=.76, s=.52, u=.40, kind='eye')
    for d in S2: m.decal(H, (.74, d*.74, .02), 'dot2', 'cheek')


def molehead(m, P):
    H = m.ell((0, 0, 0), (5.2, 6.2, 5.0), 'fur', 'head', pat=lambda f, s, u: [((f > .22) & (u < .62-.5*abs(s)) & (abs(s) < .86), 'face')])
    m.taper((3.6, 0, -.6), (7.4, 0, -.2), 2.4, 1.4, 'face', 'snout', n=6); m.ell((8.3, 0, .1), (1.3, 1.6, 1.4), 'pink', 'nose')
    for k in range(3): m.taper((.6-k*1.2, (k-1)*1.2, 4.6), (.2-k*1.5, (k-1)*2.0, 6.7), .95, .4, 'fur', 'tuft', n=4)
    return H


def molehand(m, c, d, tilt):
    with m.push(c, ('s', tilt)):
        m.ell((0, 0, 0), (2.5, 2.2, 1.2), 'pink', f'hd{d}')
        for k in range(4): m.taper((1.7, (k-1.5)*1.05, 0), (4.3-abs(k-1.5)*.5, (k-1.5)*1.45, -.2), .72, .35, 'claw', f'hd{d}', n=5)


def nuance(m, P, form='foret'):
    """petit lerot tout doux ; sa queue, ses oreilles et son pelage changent selon le lieu."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; grad = lambda t: 'fur' if t < .34 else 't1' if t < .56 else 't2' if t < .80 else 't3'
    if sl:
        m.ell((-1.0, 0, 4.2+b*.4), (6.4, 5.8, 4.4+b*.45), 'fur', 'body', pat=lambda f, s, u: [(u < -.35, 'cream')])
        m.taper((-6.0, -2, 2.4), (4.8, 6.2, 2.2), 1.6, 2.1, 'fur', 'tail', n=16, bend=(-2.6, 4.0, .4), mats=grad)
        if form == 'grotte': shards(m, ((.6, 7.8, 3.2, -.3, .4), (3.2, 7.4, 3.4, .1, .5), (5.6, 6.0, 3.2, .4, .3)), 2.6)
        if form == 'neige':
            for k in range(4): m.ell((1.2+k*1.6, 7.0-k*.4, 2.6+(k % 2)*.7), 1.8, 't3' if k % 2 else 't2', f'pf{k}')
        with m.push((4.6, -.8, 5.0+b*.2), ('s', 10)): H = lerothead(m, 0, form)
    else:
        g = max(0, sin(w))*1.8*P['walk']; sw = sin(w+.6)*1.6*P['walk']+P['sway']*1.7
        m.ell((-1.8, 0, 5.8+g+b*.25), (5.4, 4.5, 4.3+b*.35), 'fur', 'body', pat=lambda f, s, u: [(u < -.30, 'cream')])
        T0, T1, T2 = (-5.8, 0, 6.2+g), (-9.4, sw*.6, 11.6+g), (-6.6-P['lag']*1.6, sw*1.3, 19.0+g)
        K = .68
        with m.push((-5.4*(1-K), 0, (6.0+g)*(1-K)), scale=(K, K, K)):
            if form == 'plage':                                            # une vague qui deferle
                m.taper(T0, (-10.4, sw*.5, 12.0+g), 1.7, 3.1, 'fur', 'tail', n=10, bend=(-1.8, 0, -.8), mats=lambda t: grad(t*.60))
                for i in range(15):
                    t = i/14; q = pi*(1.02-t*1.42); m.ell((-6.4+cos(q)*(4.6-1.2*t), sw*(.6+.8*t), 13.6+g+sin(q)*(5.6-1.8*t)), 3.0-1.6*t, 't2' if t < .45 else 't3', 'tail')
            elif form == 'montagne':                                       # un pic enneige, bien droit
                m.taper(T0, T1, 1.8, 3.7, 'fur', 'tail', n=10, bend=(-1.8, 0, -.8), mats=lambda t: grad(t*.60)); m.taper(T1, (-9.4, sw*1.3, 22.4+g), 3.9, .5, 'fur', 'tail', n=13, mats=lambda t: 't1' if t < .22 else 't2' if t < .50 else 't3')
            elif form == 'neige':                                          # un gros nuage de flocons
                m.taper(T0, T1, 1.7, 2.8, 'fur', 'tail', n=9, bend=(-1.8, 0, -.8), mats=lambda t: grad(t*.60))
                for k, (f, s, u, r) in enumerate(((0,0,3.4,4.1),(-2.4,1.4,1.4,2.7),(2.0,-1.6,1.6,2.7),(1.6,2.0,4.8,2.6),(-1.8,-2.0,5.2,2.6),(.2,.2,7.2,2.7))): m.ell((-8.8+f, sw+s, 11.6+g+u), r+b*.15, 't3' if k % 2 == 0 else 't2', f'pf{k}')
            elif form == 'volcan':                                         # meche de braise, pointes dechirees
                m.taper(T0, T1, 1.7, 3.0, 'fur', 'tail', n=10, bend=(-1.8, 0, -.8), mats=lambda t: grad(t*.70))
                for k, (df, ds, L, cc) in enumerate(((0, 0, 10.5, 't2'), (-2.6, 1.3, 7.0, 't1'), (2.4, -1.3, 7.6, 't1'), (1.0, 1.8, 5.6, 't2'), (-.8, -1.8, 5.8, 't2'))):
                    wv = sin(P['ph2']*2*pi*2+k*1.7)*1.0+sin(b*3+k)*.5; m.taper((-9.2+df*.5, sw*.6+ds*.6, 11.6+g), (-8.6+df*1.1+wv, sw*1.2+ds*1.3, 11.6+g+L), 2.8, .45, cc, f'fl{k}', n=9, mats=lambda t, cc=cc: 't3' if t > .74 else cc)
            elif form == 'grotte':                                         # grappe de cristaux
                m.taper(T0, T1, 1.7, 3.1, 'fur', 'tail', n=10, bend=(-1.8, 0, -.8), mats=lambda t: grad(t*.50))
                shards(m, ((-9.4, sw*.6, 11.8+g, 0, 0), (-10.0, sw*.6+1.2, 11.4+g, -.55, .35), (-8.8, sw*.6-1.2, 11.4+g, .45, -.40), (-9.6, sw*.6+.6, 11.0+g, .15, .75), (-9.8, sw*.6-.8, 11.0+g, -.30, -.75)), 9.4)
            else:
                m.taper(T0, T1, 1.7, 3.0, 'fur', 'tail', n=10, bend=(-1.8, 0, -.8), mats=lambda t: grad(t*.52)); m.taper(T1, T2, 3.2, 1.7, 'fur', 'tail', n=10, bend=(-1.8, 0, .6), mats=lambda t: grad(.52+t*.48))
        with m.push((3.6, 0, 10.8+g*.8+b*.5), ('s', -sin(w)*4*P['walk'])): H = lerothead(m, P['lag'], form)
        for i, (f, d) in enumerate(((2.6, 1), (2.6, -1), (-4.4, 1), (-4.4, -1))): leg(m, f, d*2.6, 4.0+g, 1.6 if form in ('montagne', 'neige') else 1.35, 'fur', P, (0, .1, .5, .6)[i], f'l{i}', 'sock' if form != 'foret' else 'cream', amp=2.5, lift=1.7)
    eyes(m, H, P, f=.80, s=.54, u=.26, kind='eyeB', col='t1' if form != 'grotte' else 't2'); m.decal(H, (.99, 0, .02), 'nose', 'nose', min_face=.05)
    for d in S2: m.decal(H, (.76, d*.74, -.10), 'dot2', 'cheek')


def shards(m, pts, L):
    for k, (f, s, u, df, ds) in enumerate(pts):
        l = L*(1 if k == 0 else .72); n = math.sqrt(1+df*df+ds*ds); e = (f+df/n*l, s+ds/n*l, u+l/n); mid = tuple(p+(q-p)*.62 for p, q in zip((f, s, u), e))
        m.taper((f, s, u), mid, 1.3, 1.65, 't1' if k % 2 else 't2', f'sh{k}', n=6); m.taper(mid, e, 1.6, .35, 't2' if k % 2 else 't3', f'sh{k}', n=5)


def lerothead(m, lag, form='foret'):
    H = m.ell((0, 0, 0), (5.6, 6.2, 5.2), 'fur', 'head', pat=lambda f, s, u: [((f > .28) & (u < .44) & (abs(s) > .12), 'cream'), ((f > .2) & (u < .06), 'cream'), ((f > -.45) & (f < .52) & (np.abs(u-.20) < .17) & (abs(s) > .5), 'mask')])
    for d in S2:
        R = {'foret': (24, 2.7, 3.0), 'plage': (62, 2.3, 4.0), 'montagne': (20, 2.4, 2.9), 'neige': (30, 2.1, 2.1), 'volcan': (16, 2.0, 3.0), 'grotte': (26, 3.3, 4.4)}[form]
        with m.push((-1.2, d*4.4, 3.6), ('f', -d*(R[0]+lag*14)), ('s', -8)):
            m.ell((0, d*.3, R[2]*.66), (1.2, R[1], R[2]), 'fur', f'ear{d}', pat=lambda f, s, u: [((f > .25) & (s*s+u*u < .62), 'inner')])
            if form in ('montagne', 'volcan'): m.taper((0, d*.4, R[2]*1.3), (-.6, d*1.0, R[2]*1.3+(4.0 if form == 'montagne' else 3.4)), 1.2, .4, 'mask' if form == 'montagne' else 't2', f'ear{d}', n=6)
        if form in ('montagne', 'neige'): m.taper((.4, d*4.8, -1.6), (-.8, d*7.4, -3.4), 2.1, .6, 'cream', f'jw{d}', n=5)    # joues fourrees
    if form == 'plage': m.taper((1.4, 0, 4.6), (-1.6, 0, 7.6), 1.5, .5, 't2', 'tuft', n=6, bend=(1.4, 0, .8))
    elif form == 'grotte': m.taper((1.6, 0, 4.2), (1.8, 0, 7.8), 1.2, .4, 't3', 'tuft', n=6)
    elif form == 'neige':
        for k in range(3): m.ell((.4-k*1.3, (k-1)*1.4, 5.0), 1.4, 't3', 'tuft')
    else: m.taper((.4, 0, 5.0), (-.8, .6, 7.0), .9, .4, 'fur' if form != 'volcan' else 't2', 'tuft', n=4)
    return H


# ------------------------------------------------------------------ lot 7
def plic(m, P):
    """minuscule araignee sauteuse en peluche, une goutte d'eau en guise de chapeau."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w*2))*.5*P['walk']; lo = -1.6 if sl else 0; z = 4.8+bob+lo
    m.ell((-4.0, 0, z+.4+b*.2), (4.2, 4.6, 4.1+b*.3), 'fur', 'abd', pat=lambda f, s, u: [((((np.abs(s)-.24)/.30)**2+((f+.10)/.34)**2 < 1) & (u > .2), 'mark'), ((np.abs(s) < .55+f*.75) & (f < -.05) & (f > -.72) & (u > 0), 'mark')])
    for k in range(11): a = pi*(.30+1.40*k/10); m.ell((-4.0+cos(a)*4.1, sin(a)*4.5, z+.2+(k % 2)*1.3), 1.2, 'fur2' if k % 2 else 'fur', 'abd')
    hz = z+1.2+b*.4; H = m.ell((2.6, 0, hz), (4.9, 6.0, 5.0), 'fur', 'head', pat=lambda f, s, u: [((f > .30) & (u < .02) & (np.abs(s) < .62), 'cream')])
    for k in range(9): a = pi*(.40+1.20*k/8); m.ell((2.4+cos(a)*4.2, sin(a)*5.2, hz+(k % 2)*1.4), 1.25, 'fur2' if k % 2 else 'fur', 'head')
    for d in S2:
        m.taper((6.4, d*1.3, hz-2.6), (7.0, d*1.2, hz-4.0), 1.1, .8, 'fur2', f'palp{d}', n=4)
        for k, (f, ang) in enumerate(((4.2, 40), (2.2, 10), (-.6, -14), (-3.0, -42))):
            a = w*1+(0 if (k+(d > 0)) % 2 else pi); du = max(0, cos(a))*1.6*P['walk']; A = math.radians(ang+sin(a)*15*P['walk']-P['air']*12*(k > 1)); R1, R2 = (2.4, 3.0) if sl else (3.0, 5.0+P['air']*1.8)
            kn = (f+sin(A)*R1, d*(3.8+cos(A)*R1), z-(.6 if sl else -.6)+du*.5); ft = (f+sin(A)*R2, d*(3.8+cos(A)*R2), .8+du-P['air']*1.6)
            m.taper((f, d*3.6, z-.6), kn, 1.05, .95, 'fur', f'l{d}{k}', n=5); m.taper(kn, ft, .95, .75, 'mark', f'l{d}{k}', n=6, mats=lambda t: 'cream' if .35 < t < .65 else 'mark')
    wob = P['lag']*1.0+P['sway']*.35; dz = hz+4.6
    m.ell((1.8-wob*.4, wob*.5, dz+1.3), (2.5, 2.5, 2.3+P['air']*.5), 'drop', 'drop', pat=lambda f, s, u: [((f > .25) & (s < -.05) & (u > .15) & (s > -.6), 'shine')]); m.taper((1.8-wob*.4, wob*.5, dz+2.8), (1.4-wob, wob, dz+5.4), 1.5, .4, 'drop', 'drop', n=5)
    eyes(m, H, P, f=.82, s=.40, u=.40, kind='eyeG', col='iris')
    if P['eye'] != 'closed':
        for d in S2: m.decal(H, (.46, d*.80, .60), 'dot', 'ink')
    for d in S2: m.decal(H, (.76, d*.70, .04), 'dot2', 'cheek')


def aven(m, P):
    with m.push(scale=(1.18, 1.18, 1.18)): return _aven(m, P)


def _aven(m, P):
    """ours des cavernes : stalagmites sur le dos, fossiles dans l'epaule."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*.9*P['walk']; roll = sin(w)*4*P['walk']; lo = -4.4 if sl else 0; z = 10.2+bob+lo
    hair = lambda q: lambda f, s, u: [((np.sin(f*11+q)*np.sin(s*9+u*6+q) > .58), 'fur2'), (u < -.55, 'dark')]
    def ammon(f, s, u):
        r = np.sqrt(f*f+u*u); a = np.arctan2(u, f)/(2*pi); v = (r*2.3+a) % 1
        return [((v < .22), 'stone2'), (((a*18) % 1 < .30) & (r > .34), 'fos2'), ((r < .15), 'glow')]
    with m.push((0, 0, 0), ('f', roll)):
        m.ell((-3.6, 0, z+b*.3), (8.2, 6.7, 6.2+b*.4), 'fur', 'body', pat=hair(0)); m.ell((3.4, 0, z+1.6+b*.2), (6.0, 6.9, 6.6), 'fur', 'shld', pat=hair(2))
        for d in S2: m.ell((3.0, d*5.4, z+2.4), (3.7, 2.2, 3.7), 'fos', f'fo{d}', pat=ammon)
        for k, (f, s, h, r) in enumerate(((2.6, .4, 5.4, 1.9), (-.8, -1.8, 7.0, 2.2), (-1.4, 2.4, 4.6, 1.7), (-4.8, .6, 6.2, 2.1), (-5.2, -3.0, 3.8, 1.5), (-8.0, -.4, 4.2, 1.7), (-7.6, 2.8, 3.0, 1.4))):
            u0 = z+5.0-abs(f+1.5)*.30-abs(s)*.35; m.taper((f, s, u0), (f-1.6, s*1.25, u0+h), r, .4, 'stone', f'st{k}', n=9, mats=lambda t: 'glow' if t > .84 else 'stone2' if .36 < t < .48 or .66 < t < .74 else 'stone')
    with m.push((9.4, 0, (6.0 if sl else 13.0+bob*.8+b*.5)), ('s', -4 if sl else sin(w*2)*3*P['walk']+P['air']*10)):
        H = m.ell((0, 0, 0), (5.0, 5.8, 5.0), 'fur', 'head', pat=hair(4)); m.taper((3.2, 0, -1.6), (7.0, 0, -2.4), 3.1, 2.3, 'muz', 'snout', n=6); m.ell((8.6, 0, -1.3), (1.2, 1.9, 1.3), 'line', 'nose')
        m.ell((1.0, 0, 2.6), (3.9, 3.9, 2.7), 'bone', 'crane', pat=lambda f, s, u: [((np.abs(s) < .07) & (f > -.2), 'stone2'), ((np.abs(np.abs(s)-.52) < .08) & (f > .3), 'stone2')])
        for d in S2:
            m.ell((-1.6, d*4.8, 3.4), (1.3, 2.0, 2.0), 'fur', f'ear{d}', pat=lambda f, s, u: [(f > .35, 'dark')]); m.taper((6.2, d*1.4, -3.6), (6.6, d*1.5, -5.4), .75, .35, 'claw', f'cr{d}', n=4)
    for i, (f, d) in enumerate(((5.0, 1), (5.0, -1), (-6.8, 1), (-6.8, -1))):
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.8*P['walk']; du = max(0, cos(a))*2.0*P['walk']; q = f+df+(2.6 if sl and f > 0 else 0)
        if not sl: m.taper((f, d*4.0, 8+bob), (q, d*4.2, 2.6+du), 3.1, 2.7, 'fur', f'l{i}', n=6)
        m.ell((q+.6, d*(4.2 if not sl else 5.0), 1.8+du), (3.3, 2.7, 1.8), 'dark', f'l{i}')
        for k in (-1, 0, 1): m.taper((q+2.8, d*4.2+k*1.5+(d*.8 if sl else 0), 1.6+du), (q+5.2, d*4.2+k*1.7+(d*.8 if sl else 0), .5+du), .75, .35, 'claw', f'l{i}', n=4)
    Q = dict(P); Q['eye'] = 'closed' if P['eye'] == 'closed' else 'open'
    eyes(m, H, Q, f=.76, s=.62, u=.02, kind='fierce', col='glow')


def phalene(m, P):
    """grand papillon de nuit pale : ses ailes te regardent."""
    b = P['br']; sl = P['sleep']; fl = P['flap']; z = 1.4 if sl else 8.0-(fl-.5)*2.2
    def eye(cx, cy, r):
        def pat(f, s, u):
            q = np.sqrt((f-cx)**2+((np.abs(s)-cy)*1.0)**2)/r
            return [((np.sqrt(f*f+s*s) > .86), 'edge'), ((np.abs(f+.42) < .07), 'edge2'), ((q < 1.0), 'ring'), ((q < .72), 'gold'), ((q < .44), 'ink'), (((f-cx-.05)**2+(np.abs(s)-cy-.04)**2 < .012), 'white')]
        return pat
    with m.push((0, 0, z), ('s', 0 if sl else -14-(6 if P['walk'] else 0))):
        for d in S2:
            ang = (8 if sl else -22+fl*52); 
            with m.push((-.4, d*1.0, 2.2), ('f', d*(-ang if not sl else 10))):
                with m.push((1.2, 0, 0), ('u', d*(-16 if not sl else 36))): m.ell((.6, d*6.2, 0), (4.5, 6.6, .75), 'wing', f'w{d}', ('u', d*12), pat=eye(0, .12, .46))
                with m.push((-2.6, 0, -.3), ('u', d*(26 if not sl else 50))): m.ell((-.8, d*4.4, 0), (3.8, 4.9, .7), 'wing2', f'x{d}', pat=eye(-.05, .10, .36)); m.taper((-3.0, d*6.2, 0), (-7.4, d*7.4, 0), 1.3, .5, 'wing2', f'x{d}', n=7, mats=lambda t: 'edge' if t > .7 else 'wing2')
        m.taper((1.6, 0, 2.4), (-6.0, 0, 1.6), 2.2, 1.0, 'fur', 'body', n=9, mats=lambda t: 'edge2' if (t*4.5) % 1 < .38 and t > .3 else 'fur')
        for k in range(10): a = 2*pi*k/10; m.ell((2.6, cos(a)*2.3, 2.6+sin(a)*2.0), 1.35, 'fur' if k % 2 else 'fluf', 'col')
    hf, hu = (4.2, z+3.0) if sl else (4.6, z+2.2)
    H = m.ell((hf, 0, hu+b*.2), (3.6, 4.2, 3.5), 'fur', 'head')
    for d in S2:
        lg = P['lag']; q = (hf+.8, d*1.6, hu+2.6); e = (hf+2.0-lg*2, d*6.0, hu+7.2)
        m.taper(q, e, .6, .45, 'edge2', f'an{d}', n=9, bend=(0, d*.4, 1.0))
        for t in (.35, .55, .75, .95): p = [q[j]+(e[j]-q[j])*t+(1.0*4*t*(1-t) if j == 2 else 0) for j in range(3)]; m.taper(p, (p[0]-.3, p[1]+d*.4, p[2]-1.9+t*.8), .5, .35, 'edge2', f'an{d}', n=3)
    eyes(m, H, P, f=.78, s=.58, u=.10, kind='glow', col='gold')


def autan(m, P):
    with m.push(scale=(1.12, 1.12, 1.12)): return _autan(m, P)


def _autan(m, P):
    """aigle des cretes : le vent est dessine sur ses plumes."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.1*P['walk']; lo = -2.6 if sl else 0; fl = P['flap'] if P['anim'] == 'hop' else .05*b+.10*abs(sin(w))*P['walk']
    chest = lambda f, s, u: [((f > .1) & (((u*4.2+np.abs(s)*1.6) % 1) < .40) & (np.abs(s) < .80) & (u < .62), 'cream'), ((f > .1) & (((u*4.2+np.abs(s)*1.6+.5) % 1) < .16) & (np.abs(s) < .72) & (u < .5), 'wind')]
    with m.push((0, 0, bob+lo), ('f', sin(w)*5*P['walk'])):
        m.ell((-.8, 0, 9.4+b*.2), (5.6, 5.3, 7.0+b*.3), 'body', 'body', ('s', 12), pat=chest)
        for d in (-2, -1, 0, 1, 2): m.taper((-5.0, d*.9, 6.4), (-10.8+abs(d)*.6, d*2.2, 2.6), 1.6, 1.0, 'wing', 'tail', n=9, mats=lambda t: 'cream' if .46 < t < .62 else 'wind' if t > .90 else 'wing')
        for d in S2:
            m.ell((.6, d*2.8, 4.4), (2.5, 2.2, 3.4), 'body', f'th{d}')
            if P['vol']: voile(m, P, d, (-.2, 3.6, 13.6), 'wing', 'wind', 'wing2', 1.12); continue
            with m.push((.2, d*4.6, 14.2+b*.3), ('f', d*(fl*102-7)), ('s', 8)):
                m.ell((-.6, d*.7, -1.2), (4.2, 1.8, 3.6), 'wing2', f'wing{d}', pat=lambda f, s, u: [((np.abs(np.sqrt((f+.1)**2+(u+.1)**2)-.55) < .12), 'wind'), ((np.sqrt((f+.1)**2+(u+.1)**2) < .20), 'wind')])
                for k in range(6):
                    x = 2.8-k*1.7; L = 9.0+k*.7; m.taper((x, d*1.2, -2.0), (x-2.2, d*(1.6+k*.10), -L), 1.55, .70, 'wing', f'wing{d}', n=10, mats=lambda t, k=k: 'wind' if t > .90 else 'cream' if .60 < t < .70 else 'wing2' if (k % 2 and t < .5) else 'wing')
        with m.push((2.0, 0, 17.2+b*.5-(1.6 if sl else 0)), ('s', -10 if sl else sin(w*2)*4*P['walk'])):
            H = m.ell((0, 0, 0), (4.6, 4.8, 4.6), 'head', 'head', pat=lambda f, s, u: [((np.abs(np.abs(s)-.62) < .12) & (u < .1) & (f > .1), 'wing2')])
            for k in range(5): m.taper((-1.6, (k-2)*1.3, 2.6-abs(k-2)*.5), (-6.8-(k % 2)*1.2+P['lag'], (k-2)*2.0, 4.6-abs(k-2)*.9+P['sway']*.8), 1.25, .4, 'head', 'crest', n=7, mats=lambda t: 'wind' if t > .78 else 'head')
            m.taper((3.4, 0, -.2), (6.6, 0, -.5), 2.0, 1.45, 'beak', 'beak', n=6); m.taper((6.6, 0, -.5), (7.2, 0, -3.0), 1.4, .45, 'beak2', 'beak', n=5); m.ell((4.0, 0, .5), (1.4, 2.0, 1.5), 'cere', 'beak')
    if not sl:
        for i, d in enumerate(S2):
            a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*2.4*P['walk']; df = sin(a)*2.4*P['walk']; m.taper((.4+df*.4, d*2.8, 3.4), (df+.4, d*2.9, 1.2+du-P['air']), 1.15, .95, 'cere', f'ft{d}', n=4)
            for t in (-1, 0, 1): m.taper((df+.6, d*2.9, 1.0+du-P['air']), (3.2+df, d*2.9+t*1.7, .8+du-P['air']), .9, .7, 'cere', f'ft{d}', n=4); m.ell((3.8+df, d*2.9+t*1.9, .6+du-P['air']), .6, 'beak2', f'ft{d}')
    Q = dict(P); Q['eye'] = 'closed' if P['eye'] == 'closed' else 'open'
    eyes(m, H, Q, f=.74, s=.62, u=.26, kind='fierce', col='cere')


def octobre(m, P):
    """panda roux couleur d'automne, une feuille sur la tete."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; ring = lambda t: 'dark' if t > .92 else 'gold' if (t*4.6) % 1 < .42 else 'fur'
    if sl:
        m.ell((-1.0, 0, 4.2+b*.4), (6.8, 6.0, 4.5+b*.45), 'fur', 'body', pat=lambda f, s, u: [(u < -.30, 'dark')]); m.taper((-6.6, -2, 2.8), (6.2, 6.8, 2.4), 1.8, 2.1, 'fur', 'tail', n=18, bend=(-2.6, 4.4, .3), mats=ring)
        with m.push((5.0, -.8, 5.2+b*.2), ('s', 10)): H = rouxhead(m, 0)
    else:
        bob = abs(sin(w))*.9*P['walk']; sw = -sin(w)*2.2*P['walk']+P['sway']*2.2
        m.ell((-2.0, 0, 7.0+bob+b*.2), (6.2, 4.7, 4.5+b*.35), 'fur', 'body', pat=lambda f, s, u: [(u < -.28, 'dark')])
        m.taper((-7.4, 0, 7.0+bob), (-14.8, sw, 6.8+bob+P['air']*4), 1.7, 2.0, 'fur', 'tail', n=13, bend=(0, sw*.3, -1.8), mats=lambda t: ring(t*.72)); m.taper((-14.8, sw, 6.8+bob+P['air']*4), (-16.6, sw*1.2, 10.6+bob+P['air']*5), 2.0, 1.2, 'fur', 'tail', n=7, bend=(-.6, 0, -.4), mats=lambda t: ring(.72+t*.28))
        with m.push((4.4, 0, 12.2+bob*.8+b*.5), ('s', sin(w*2)*3*P['walk']), ('f', P['sway']*7)): H = rouxhead(m, P['lag'])
        for i, (f, d) in enumerate(((2.8, 1), (2.8, -1), (-5.4, 1), (-5.4, -1))): leg(m, f, d*2.8, 5.0+bob, 1.7, 'dark', P, (0, .5, .5, 0)[i], f'l{i}', 'dark', amp=2.4, lift=1.8)
    eyes(m, H, P, f=.80, s=.50, u=.20, kind='eyeB', col='gold')
    for d in S2: m.decal(H, (.72, d*.78, -.10), 'dot2', 'cheek')


def rouxhead(m, lag):
    H = m.ell((0, 0, 0), (5.3, 6.4, 5.0), 'fur', 'head', pat=lambda f, s, u: [((f > .2) & (((np.abs(s)-.50)/.20)**2+((u-.62)/.16)**2 < 1), 'cream'), ((f > .1) & (np.abs(s) > .62) & (u < .18) & (u > -.55), 'cream'), ((f > .3) & (np.abs(np.abs(s)-.52+u*.18) < .09) & (u < -.08), 'rust')])
    m.ell((4.0, 0, -1.4), (2.3, 2.7, 1.8), 'cream', 'muz'); m.ell((6.0, 0, -.6), (.9, 1.3, .85), 'line', 'nose')
    for d in S2: m.ell((-1.0, d*4.9, 3.9), (1.3, 2.1, 2.2), 'cream', f'ear{d}', pat=lambda f, s, u: [((s*s+u*u < .42) & (f > .2), 'rust')])
    with m.push((.6, .8, 5.0+lag*.8), ('u', 24+lag*30), ('s', 14)):             # feuille d'erable
        m.ell((0, 0, .3), (1.5, 1.5, .5), 'leaf', 'leaf')
        for a, L in ((0, 3.5), (62, 3.0), (-62, 3.0), (124, 2.3), (-124, 2.3)): q = math.radians(a); m.taper((0, 0, .3), (cos(q)*L, sin(q)*L, .5), 1.15, .35, 'leaf', 'leaf', n=6, mats=lambda t: 'gold' if t < .4 else 'leaf')
        m.taper((-1.0, 0, .3), (-3.6, 0, 1.0), .5, .4, 'rust', 'leaf', n=4)
    return H


def altesse(m, P):
    """lama tres fier, couvert de pompons."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.0*P['walk']; lo = -5.6 if sl else 0; z = 10.4+bob+lo
    rug = lambda f, s, u: [((u > .02) & (np.abs(f) < .62), 'rug'), ((u > .02) & (np.abs(f) < .62) & (np.abs(((f*3.2) % 1)-.5) < .14), 'gold'), ((u > .02) & (np.abs(f) < .50) & (np.abs(f)+np.abs(np.abs(np.arctan2(s, u)/pi*2)-.55)*.9 < .28), 'teal'), ((np.abs(u-.04) < .07) & (np.abs(f) < .62), 'gold')]
    m.ell((-2.8, 0, z+b*.2), (7.0, 5.0, 4.9+b*.3), 'wool', 'body', pat=rug)
    for k, (f, s, u, r) in enumerate(((2.6, 0, -.4, 4.4), (-8.0, 0, .6, 3.2), (3.4, 2.6, -1.6, 2.6), (3.4, -2.6, -1.6, 2.6), (-6.6, 3.0, -1.8, 2.8), (-6.6, -3.0, -1.8, 2.8))): m.ell((f, s, z+u), r, 'wool' if k % 2 == 0 else 'wool2', f'wo{k}')
    m.ell((-10.6, P['sway']*.8, z+2.0), 1.9, 'wool', 'tail')
    for d in S2:
        for k, f in enumerate((1.4, -2.8, -7.0)): m.ell((f, d*5.0, z-.6-abs(P['lag'])*.4+(.5 if k == 1 else 0)), 1.25, ('teal', 'gold', 'rug')[k], f'po{d}{k}')
    hd = (7.6, 0, 22.0+bob*.8+b*.5) if not sl else (6.4, 0, 12.8+b*.3)
    m.taper((3.4, 0, z+1.4), (hd[0]-1.4, 0, hd[2]-1.6), 3.7, 2.6, 'wool', 'neck', n=10, bend=(.5, 0, -.6), mats=lambda t: 'rug' if .40 < t < .50 else 'teal' if .50 <= t < .58 else 'wool')
    for k in range(5): a = pi*(k/4-.5)*1.1; m.ell((5.4+cos(a)*2.6-(1.0 if sl else 0), sin(a)*3.2, z+(5.2 if not sl else 3.6)), 1.0, 'gold' if k % 2 else 'rug', 'gland')
    with m.push(hd, ('s', 12+sin(w*2)*4*P['walk']-(10 if sl else 0))):          # menton leve
        H = m.ell((0, 0, 0), (3.9, 4.1, 3.8), 'wool', 'head'); m.taper((2.0, 0, -.8), (6.0, 0, -1.4), 2.7, 2.1, 'face', 'snout', n=6); m.ell((7.8, 0, -.8), (.8, 1.3, .8), 'line', 'nose')
        for k, (f, s, u, r) in enumerate(((-.4, 0, 3.8, 2.5), (1.4, 1.4, 3.2, 1.7), (1.4, -1.4, 3.2, 1.7), (-2.0, 0, 3.0, 2.2))): m.ell((f, s, u), r, 'wool' if k % 2 else 'wool2', 'houppe')
        for d in S2:
            m.taper((-.8, d*2.4, 3.2), (-.4, d*4.4, 8.6), 1.45, .55, 'wool2', f'ear{d}', n=7, bend=(0, d*.9, 0)); m.ell((-.4, d*4.9, 5.4-P['lag']*1.2), 1.15, 'rug' if d > 0 else 'teal', f'pe{d}')
    for i, (f, d) in enumerate(((2.8, 1), (2.8, -1), (-6.8, 1), (-6.8, -1))):
        if sl: m.ell((f+1.2, d*4.2, 1.6), (3.0, 1.6, 1.6), 'wool2', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); du = max(0, cos(a))*2.4*P['walk']; df = sin(a)*3.0*P['walk']+(1.8 if f > 0 else -1.8)*P['air']
        m.taper((f, d*2.7, 8.0+bob), (f+df*.5, d*2.7, 5.0+du*.6), 2.3, 1.7, 'wool2', f'l{i}', n=5); m.taper((f+df*.5, d*2.7, 5.0+du*.6), (f+df, d*2.7, 1.4+du), 1.3, 1.15, 'face', f'l{i}', n=5); m.ell((f+df+.3, d*2.7, .9+du), (1.6, 1.3, .95), 'line', f'l{i}')
    k = 'closed' if P['eye'] == 'closed' or (P['anim'] == 'idle' and b > .5) else 'happy' if P['eye'] == 'happy' else 'eyeS'
    for d in S2: m.decal(H, (.74, d*.62, .12), k, None); m.decal(H, (.70, d*.66, -.26), 'dot', 'cheek')


def brocante(m, P):
    """poulpe collectionneur : il ne lache jamais ses tresors."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.0*P['walk']; lo = -2.6 if sl else 0; z = 8.8+bob+lo; an = P['air']
    spots = lambda f, s, u: [((np.sin(f*8+1)*np.sin(s*7+u*5) > .66) & (u > -.1), 'spot')]
    m.ell((-1.4, 0, z+2.6+b*.4), (5.9, 5.7, 5.6+b*.4), 'skin', 'head', ('s', 22), pat=spots); H = m.ell((1.0, 0, z-1.2+b*.2), (5.0, 5.6, 4.0), 'skin', 'face')
    for k in range(8):
        ang = math.radians(22.5+45*k); ph = w+k*.8; c_, s_ = cos(ang), sin(ang); up = {1: .55, 6: .55, 2: 1.2, 5: 1.2}.get(k, 0)*(0 if sl else 1); L = 8.6 if up == 0 else 6.8
        P0 = (c_*3.2, s_*3.4, z-3.4); sw = sin(ph)*1.6*P['walk']+P['sway']*.6*(1 if k % 2 else -1)
        if up:                                                          # bras leves qui portent un tresor
            P1 = (c_*7.0, s_*8.0+sw*.4, z-3.2); P2 = (c_*8.0, s_*10.8+sw*.5, z+1.6+up*1.6+b*.6+an*3.0)
            m.taper(P0, P1, 1.9, 1.5, 'skin', f'a{k}', n=7, bend=(0, 0, -.8)); m.taper(P1, P2, 1.5, .95, 'skin', f'a{k}', n=8, bend=(c_*1.4, s_*1.4, -.4)); T = (P2[0]+.4, P2[1], P2[2]+2.2)
            if k == 1: m.ell(T, (1.5, 2.1, 2.1), 'gold', 'or', pat=lambda f, s, u: [((np.sqrt(s*s+u*u) > .74), 'gold2'), ((np.abs(s) < .16) & (np.abs(u) < .46), 'gold2')])
            if k == 6: m.ell((T[0], T[1], T[2]-.2), (1.9, 2.3, 2.0), 'shell', 'coq', pat=lambda f, s, u: [((np.arctan2(s, u+1.1)*6 % 1 < .32), 'shell2')]); m.ell((T[0], T[1], T[2]-1.8), (1.0, 1.2, .8), 'shell2', 'coq')
            if k == 2: m.taper((T[0], T[1], T[2]-1.4), (T[0], T[1], T[2]+.8), 1.6, 1.6, 'glass', 'bout', n=4, mats=lambda t: 'paper' if .3 < t < .75 else 'glass'); m.taper((T[0], T[1], T[2]+1.6), (T[0], T[1], T[2]+3.4), .85, .8, 'glass', 'bout', n=3); m.ell((T[0], T[1], T[2]+4.2), (.8, .8, .7), 'cork', 'bout')
            if k == 5: m.convex((T[0], T[1], T[2]-.4), (1.8, 2.3, 1.4), BOX, 'cork', 'cof', pat=lambda f, s, u: [((np.abs(np.abs(s)-.62) < .14), 'gold'), ((np.abs(u-.2) < .14), 'gold2')]); m.ell((T[0], T[1], T[2]+1.0), (1.7, 2.2, 1.2), 'cork', 'cof', pat=lambda f, s, u: [((np.abs(np.abs(s)-.62) < .14), 'gold')])
        else:
            P1 = (c_*(L*.74), s_*(L*.80)+sw*.5, 1.6+max(0, sin(ph))*1.6*P['walk']+an*1.4); P2 = (c_*L*1.16, s_*L*1.20+sw, 1.2+an*2.6); P3 = (c_*L*1.24, s_*L*1.28+sw, 3.4+an*3)
            m.taper(P0, P1, 2.1, 1.6, 'skin', f'a{k}', n=7); m.taper(P1, P2, 1.6, 1.05, 'skin', f'a{k}', n=6, pat=lambda f, s, u: [(u < -.4, 'suck')]); m.taper(P2, P3, 1.0, .5, 'spot', f'a{k}', n=5)
    eyes(m, H, P, f=.78, s=.54, u=.40, kind='eyeB', col='gold')
    m.decal(H, (.97, 0, -.02), 'dot2', 'line')
    for d in S2: m.decal(H, (.78, d*.66, -.02), 'dot2', 'cheek')


def voltige(m, P):
    """raie cerf-volant : quatre pans de couleur et une queue a noeuds."""
    b = P['br']; sl = P['sleep']; w = P['ph']*2*pi; fl = P['flap']; z = 1.6 if sl else 8.6-(fl-.5)*2.0; q = (0 if sl else -3.2+fl*7.4)
    with m.push((0, 0, z), ('s', 0 if sl else -10-(6 if P['walk'] else 0)), ('f', P['sway']*4*(not sl))):
        A, B = (8.6, 0, .6), (-7.6, 0, .2)
        for d in S2:
            W1, W2 = (1.4, d*7.0, .6+q*.45), (-.6, d*13.2, .2+q)
            for tri, col in ((((A[0]-1.6, d*1.4, .6), W1, (0, 0, .6)), 'red'), ((W1, (-4.2, d*4.6, .3+q*.2), (0, 0, .6)), 'gold'), (((-4.2, d*4.6, .3+q*.2), B, (0, 0, .6)), 'teal'), ((W1, W2, (-4.2, d*4.6, .3+q*.2)), 'cream')): m.tri(*tri, .75, col if d > 0 else {'red': 'gold', 'gold': 'red', 'teal': 'cream', 'cream': 'teal'}[col], f'p{d}')
            m.taper((A[0]-1.8, d*1.4, .6), W1, .75, .65, 'edge', f'b{d}', n=9); m.taper(W1, W2, .65, .5, 'edge', f'b{d}', n=8); m.taper((7.4, d*2.0, .6), (10.4, d*2.8, .4), 1.0, .5, 'edge', f'c{d}', n=5)
        H = m.ell((3.8, 0, 1.0), (4.8, 4.1, 2.7+b*.2), 'skin', 'head'); m.taper((1.0, 0, 1.0), (-7.0, 0, .4), 2.0, .9, 'skin', 'spine', n=9)
        t0 = np.array((-7.6, 0, .2)); sw = P['sway']*2.4-sin(w)*2.8*P['walk']; e = np.array((-20.0, sw, (-.6 if sl else -4.2+P['air']*7)))
        m.taper(t0, e, .75, .45, 'edge', 'tail', n=18, bend=(0, -sw*.6, .8))
        for k, t in enumerate((.34, .64, .94)):                         # noeuds de ruban
            p = t0+(e-t0)*t+np.array((0, -sw*.6, .8))*(4*t*(1-t)); col = ('red', 'gold', 'teal')[k]
            for d in S2: m.taper(p, p+np.array((-.4, d*2.6, .7)), .55, 1.15, col, f'n{k}', n=5)
            m.ell(p, .8, 'cream', f'n{k}')
    eyes(m, H, P, f=.66, s=.62, u=.52, kind='eyeB', col='teal')
    for d in S2: m.decal(H, (.82, d*.46, .20), 'dot', 'cheek')


# ------------------------------------------------------------------ lot 8 : les super mignons
def frimousse(m, H, P, f=.86, s=.46, u=.10, bf=.80, bs=.66, bu=-.18, col='iris'):
    """grands yeux bas et ecartes, joues roses ; meme recette pour toute la bande."""
    m.soft = True; k = {'open': 'eyeK', 'closed': 'dodo', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (bf, d*bs, bu), 'blush', 'cheek'); m.decal(H, (f, d*s, u), k, col if k == 'eyeK' else None)


def coeur(m, c, k=1.0, *rots):
    with m.push(c, *rots, scale=(k, k, k)):
        for d in S2: m.ell((0, d*1.55, .9), (1.5, 2.0, 2.0), 'coeur', 'coeur')
        m.taper((0, 0, .5), (0, 0, -3.0), 2.5, .5, 'coeur', 'coeur', n=8); m.ell((1.2, 1.5, 1.6), (.6, .7, .6), 'eclat', 'coeur')


def calin(m, P):
    """bebe koala qui ne lache jamais son coussin coeur."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.1*P['walk']; lean = sin(w)*7*P['walk']
    if sl:
        m.ell((-2.6, 0, 4.2+b*.4), (6.0, 5.8, 4.4+b*.45), 'fur', 'body'); coeur(m, (6.6, 0, 2.4), 1.25, ('s', 80))
        with m.push((4.2, 0, 7.4+b*.25), ('s', 6)): H = koalahead(m, 0)
        for d in S2: m.taper((1.6, d*4.4, 3.4), (7.4, d*3.4, 2.4), 1.7, 1.5, 'fur', f'ar{d}', n=5)
    else:
        with m.push((0, 0, bob), ('f', lean)):
            m.ell((-.6, 0, 5.4+b*.2), (4.9, 5.4, 4.9+b*.3), 'fur', 'body', pat=lambda f, s, u: [((f > .2) & (abs(s) < .66), 'cream')])
            up = P['air']; coeur(m, (5.0-up*2.6, 0, 6.2+up*15.5), 1.05+b*.05+up*.15)
            for d in S2:
                m.taper((.6, d*4.6, 8.0), (4.8-up*3.4, d*(3.4+up*3.0), 6.0+up*11.0), 1.75, 1.5, 'fur', f'ar{d}', n=6)
            with m.push((.8, 0, 13.0+b*.6), ('f', -lean*.5+P['sway']*4)): H = koalahead(m, P['lag'])
        for i, d in enumerate(S2):
            q = 2*pi*(P['ph']+i*.5); m.ell((3.0+sin(q)*1.6*P['walk'], d*3.2, 1.4+max(0, cos(q))*1.6*P['walk']-P['air']*.4), (2.3, 1.9, 1.7), 'fur', f'ft{d}', pat=lambda f, s, u: [((f > .55) & (abs(s) < .6), 'rose')])
    frimousse(m, H, P, s=.50, u=.16, bu=-.16)


def koalahead(m, lag):
    H = m.ell((0, 0, 0), (6.8, 8.0, 6.5), 'fur', 'head', pat=lambda f, s, u: [((f > .3) & (u < -.42), 'cream')])
    for d in S2:
        with m.push((-1.0, d*7.6, 4.2), ('f', -d*(12+lag*16))):
            m.ell((0, d*.6, .6), (1.9, 3.7, 3.7), 'fur', f'ear{d}'); m.ell((1.2, d*.5, .4), (1.2, 2.5, 2.5), 'rose', f'ear{d}')
            for k in range(5): a = pi*(.12+.19*k)*1.05; m.ell((1.3, d*(1.4+cos(a)*2.6-.6), -1.6+sin(a)*.6), 1.0, 'cream', f'ear{d}')
    m.ell((6.5, 0, -.9), (1.2, 1.55, 2.0), 'nez', 'nose'); m.ell((7.3, -.5, .2), (.5, .5, .5), 'eclat', 'nose')
    for k in range(3): m.taper((.6-k*.9, (k-1)*1.2, 5.8), (.4-k*1.1, (k-1)*2.0, 7.9), 1.1, .5, 'fur', 'head', n=4)
    return H


def flocon(m, P):
    """lapereau belier : robe mauve et creme, deux oreilles tombantes au bout enneige."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; g = max(0, sin(w))*2.3*P['walk']; tip = sin(w)*4*P['walk']; lo = -1.2 if sl else 0
    with m.push((0, 0, g), ('s', tip)):
        m.ell((-2.8, 0, 5.2+lo*.6+b*.25), (5.9, 5.8, 4.9+b*.35), 'fur', 'body', pat=lambda f, s, u: [((f < -.05+np.sin(s*5)*.12) & (u > -.35), 'robe')]); m.ell((-8.6, 0, 5.6+lo*.6), 2.5, 'cream', 'tail')
        with m.push((2.6, 0, 11.0+lo*2.4+b*.5), ('s', -tip*.6+(6 if sl else 0))):
            H = m.ell((0, 0, 0), (6.7, 7.7, 6.3), 'fur', 'head', pat=lambda f, s, u: [((np.abs(s) > .20+np.clip(.62-u, 0, .55)*.95) | (f < -.1), 'robe')])
            for d in S2:
                fly = P['air']*2.4+P['lag']*1.6+(1.0*sin(w+1) if P['walk'] else 0)
                E0 = (-.6, d*4.4, 5.0); E1 = (-1.0, d*8.6, 3.6+fly*.45); E2 = (.6, d*(9.0+fly*.35), -4.4+fly*1.25+(1.4 if sl else 0))
                m.taper(E0, E1, 1.8, 2.2, 'robe', f'ear{d}', n=6, bend=(0, 0, 1.0)); m.taper(E1, E2, 2.2, 2.5, 'robe', f'ear{d}', n=9, mats=lambda t: 'cream' if t > .74 else 'robe')
            m.ell((6.6, 0, -.4), (.7, 1.0, .75), 'rose', 'nose')
            for k in range(3): m.ell((.8-k*1.3, (k-1)*1.1, 6.0), 1.35, 'fur', 'head')
    ct, st = cos(math.radians(tip)), sin(math.radians(tip))             # epaules et hanches suivent le corps
    att = lambda x, y, u: (ct*x-st*u, y, st*x+ct*u+g)
    for d in S2:
        df = sin(w)*1.5*P['walk']; av = (3.9+df+(1.2 if sl else 0), d*2.6, 1.25+g*.62); ar = (-3.4-df*.8, d*4.4, 1.5+g*.55)
        m.taper(att(2.4, d*2.5, 4.2 if not sl else 2.6), av, 1.7, 1.45, 'cream', f'pa{d}', n=6); m.ell((av[0]+.3, av[1], av[2]), (1.9, 1.5, 1.25), 'cream', f'pa{d}')
        m.taper(att(-3.6, d*3.8, 3.4 if not sl else 2.4), ar, 2.3, 1.7, 'fur', f'pb{d}', n=5); m.ell(ar, (3.2, 1.8, 1.5), 'cream', f'pb{d}')
    frimousse(m, H, P, s=.46, u=.20, bs=.62, bu=-.12)


def bouee(m, P):
    """caneton qui a pousse avec sa bouee."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.1*P['walk']; lean = sin(w)*10*P['walk']; lo = -2.0 if sl else 0; q = P['air']
    with m.push((0, 0, bob+lo), ('f', lean)):
        m.ell((-.4, 0, 5.8+b*.15), (5.4, 5.6, 4.6+b*.2), 'fur', 'body'); m.taper((-5.6, 0, 7.4), (-9.0, 0, 9.4), 2.0, .8, 'fur', 'tail', n=5)
        with m.push((-.2, 0, 5.8+q*1.4), ('s', P['lag']*5)):
            for k in range(24):
                a = 2*pi*k/24; m.ell((cos(a)*6.7, sin(a)*7.0, 0), (2.1, 2.1, 2.1), 'corail' if (k//3) % 2 else 'cream', 'ring')
        for d in S2:
            with m.push((-.6, d*5.4, 9.4), ('f', d*(q*110+10+P['sway']*6))): m.ell((-.6, d*.8, -.6), (2.6, 1.5, 2.2), 'fur', f'wing{d}')
        with m.push((1.2, 0, 13.8+b*.6-(1.0 if sl else 0)), ('f', -lean*.6+P['sway']*6), ('s', -4 if sl else 0)):
            H = m.ell((0, 0, 0), (6.5, 7.3, 6.3), 'fur', 'head')
            m.ell((6.7, 0, -1.3), (2.3, 2.7, 1.05), 'bec', 'beak'); m.ell((6.2, 0, -2.2-(.7 if q > .2 else 0)), (1.8, 2.1, .8), 'bec2', 'beak')
            m.taper((.2, 0, 5.4), (-1.6, P['sway']*.6, 9.4), 1.7, .8, 'fur', 'tuft', n=8, bend=(-1.2, 0, .4)); m.taper((-1.6, P['sway']*.6, 9.4), (.8, P['sway']*.8, 9.8), .9, .5, 'fur', 'tuft', n=5)
    if not sl:
        for i, d in enumerate(S2):
            p = 2*pi*(P['ph']+i*.5); m.ell((1.8+sin(p)*1.8*P['walk'], d*2.8, .9+max(0, cos(p))*1.8*P['walk']-q*.8), (2.5, 2.0, .85), 'bec', f'ft{d}'); m.taper((0, d*2.6, 2.6), (.6+sin(p)*1.4*P['walk'], d*2.8, 1.2), .8, .8, 'bec', f'ft{d}', n=3)
    frimousse(m, H, P, s=.50, u=.14, bs=.70, bu=-.12)


def pepite(m, P):
    """hamster dore, les joues pleines, une pepite serree contre lui."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w*2))*.8*P['walk']; lo = -1.6 if sl else 0; q = P['air']; mache = b*.45*(not sl)
    with m.push((0, 0, bob+lo), ('f', sin(w)*5*P['walk'])):
        H = m.ell((0, 0, 7.8+b*.25), (7.0, 7.7, 7.0+b*.35), 'fur', 'body', pat=lambda f, s, u: [((f > .10) & (u < .10-.9*(abs(s)-.05)**2) , 'cream'), ((np.abs(s) < .17) & (f > .3) & (u > .10) & (u < .75), 'cream'), ((f < -.35) & ((np.abs(s)-.26)**2/.10+(u+.30)**2/.14 < 1), 'cream')])
        for d in S2:
            m.ell((4.4, d*(4.7+mache*.4), 5.8), (2.7, 2.8+mache, 2.6+mache*.6), 'cream', 'body')
            m.ell((-.4, d*5.7, 14.0), (1.3, 2.3, 2.5), 'fur', f'ear{d}', pat=lambda f, s, u: [((f > .2) & (s*s+u*u < .50), 'rose')])
        m.ell((7.0, 0, 7.4+b*.25), (.75, 1.0, .75), 'rose', 'nose'); m.taper((-6.6, 0, 3.6), (-8.4, 0, 4.0), 1.1, .7, 'rose', 'tail', n=3)
        nz = (7.0-q*6.0, 0, 3.0+q*16.5) if not sl else (8.0, 0, 3.2)
        m.convex(nz, (1.5, 1.9, 1.6), [((1,0,0),1), ((-1,0,0),1), ((0,1,0),1), ((0,-1,0),1), ((0,0,1),1), ((0,0,-1),1), ((.7,.7,.5),1.15), ((.7,-.7,.5),1.15), ((-.7,.7,-.5),1.15), ((-.7,-.7,-.5),1.15), ((.6,0,-.8),1.1)], 'or', 'or', ('u', 18)); m.ell((nz[0]+1.4, nz[1]-.5, nz[2]+.7), (.5, .6, .6), 'eclat', 'or')
        for d in S2: m.taper((5.0-q*3.0, d*(3.6+q*3.0), 4.0+q*6.0), (nz[0]-.2, d*(2.0+q*.6), nz[2]+.1), 1.05, .95, 'rose', f'ar{d}', n=8)
    for i, d in enumerate(S2):
        p = 2*pi*(P['ph']*2+i*.5); m.ell((2.8+sin(p)*1.6*P['walk'], d*3.6, .9+max(0, cos(p))*1.3*P['walk']), (2.2, 1.4, .9), 'rose', f'ft{d}')
    frimousse(m, H, P, f=.82, s=.46, u=.20, bf=.78, bs=.62, bu=-.10)


# ------------------------------------------------------------------ lot 9
def encre(m, P):
    with m.push(scale=(1.1, 1.1, 1.1)): return _encre(m, P)


def _encre(m, P):
    """tigre peint au pinceau : la queue est le pinceau, un sceau rouge sur l'epaule."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']
    def trait(kf, off=0):
        def pat(f, s, u):
            a = np.abs(np.arctan2(s, u))/pi; x = (f*kf+off+.16*np.sin(a*9)) % 1; e = np.abs(x-.5); t = .19*(1-a*1.15)
            return [((e < t+.075) & (a < .72), 'lavis'), ((e < t) & (a < .72), 'encre'), (u < -.62, 'ombre')]
        return pat
    if sl:
        m.ell((-1.0, 0, 4.6+b*.35), (7.8, 6.6, 4.9+b*.4), 'fur', 'body', pat=trait(2.3))
        m.taper((-7.4, -2, 2.8), (5.0, 7.6, 2.0), 1.4, 1.3, 'fur', 'tail', n=14, bend=(-2.6, 4.4, 0)); m.taper((5.0, 7.6, 2.0), (10.0, 5.4, 1.6), 2.0, .5, 'encre', 'tail', n=8)
        with m.push((5.8, -.8, 5.4+b*.2), ('s', 8)): H = tigrehead(m)
    else:
        bob = abs(sin(w))*.7*P['walk']; z = 9.4+bob-.6*P['walk']
        m.ell((-2.8, 0, z+b*.2), (7.6, 4.6, 4.6+b*.3), 'fur', 'body', pat=trait(2.3)); m.ell((3.0, 0, z+.8), (4.3, 4.9, 5.1), 'fur', 'body', pat=trait(1.3, .2))
        for d in S2: m.convex((2.6, d*4.75, z+1.4), (1.35, .5, 1.45), BOX, 'sceau', f'sc{d}', pat=lambda f, s, u: [(((np.abs(f) < .16) | (np.abs(u-.1) < .16)) & (np.abs(f) < .72) & (np.abs(u) < .72), 'fur')])
        sw = -sin(w)*2.6*P['walk']+P['sway']*3.0; q_ = P['air']; col = lambda t: 'fur' if t < .52 else 'sceau' if t < .60 else 'lavis' if t < .70 else 'encre'
        queue_souple(m, (-7.6, 0, z+1.0), (-12.0, sw*.1, z+.4), (-14.2, 1.2+sw*.5, z+4.4+q_), (-11.8, 3.0+sw*1.0, z+9.4+q_*1.5), lambda t: 2.1-.8*min(1, t*2.2) if t < .56 else 1.5+.8*sin(pi*min(1, (t-.56)/.44*1.1))*(t < .9)-1.1*max(0, t-.80)/.20, col, n=26)
        with m.push((7.2, 0, 14.0+bob+b*.5), ('s', sin(w*2)*3*P['walk'])): H = tigrehead(m)
        for i, (f, d) in enumerate(((3.6, 1), (3.6, -1), (-6.6, 1), (-6.6, -1))): leg(m, f, d*2.9, 7.0+bob, 1.9, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'fur', amp=3.2, lift=2.0, fr=2.2); a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); m.ell((f+sin(a)*1.6*P['walk'], d*3.0, 4.6+max(0, cos(a))*1.2*P['walk']), (1.95, 1.95, .55), 'encre', f'l{i}')
    eyes(m, H, P, f=.76, s=.60, u=.26, kind='fierce', col='sceau')


def tigrehead(m):
    H = m.ell((0, 0, 0), (5.1, 6.0, 4.9), 'fur', 'head', pat=lambda f, s, u: [((np.abs(s) < .10) & (u > .30), 'encre'), ((np.abs(np.abs(s)-.34) < .06+.05*u) & (u > .50), 'encre'), ((np.abs(s) > .60) & (np.abs((u*3.2) % 1-.5) < .20) & (f < .62) & (f > -.4), 'encre')])
    for d in S2:
        m.ell((4.0, d*1.5, -1.6), (2.1, 2.1, 1.7), 'fur', 'muz'); m.ell((-1.0, d*4.4, 3.9), (1.2, 2.0, 1.9), 'encre', f'ear{d}', pat=lambda f, s, u: [((f > .3) & (s*s+u*u < .5), 'fur')]); m.taper((-.6, d*4.9, -1.6), (-2.2, d*7.4, -3.4), 1.8, .5, 'fur', f'jaw{d}', n=5, mats=lambda t: 'encre' if t > .8 else 'fur')
    m.ell((5.6, 0, -.3), (1.0, 1.4, .85), 'sceau', 'nose'); return H


def sieste(m, P):
    """agneau somnambule en bonnet de nuit."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.0*P['walk']; lo = -1.8 if sl else 0; z = 6.2+bob+lo
    m.ell((-2.4, 0, z+b*.2), (5.6, 5.6, 4.8+b*.3), 'laine', 'body')
    for k in range(13):
        a = 2*pi*k/13; m.ell((-2.4+cos(a)*4.7, sin(a)*4.8, z+.3+(k % 2)*1.9), 1.95+b*.12*(k % 2), 'laine', 'body')
    for k in range(4): m.ell((-3.4+(k % 2)*2.6, (k//2-.5)*3.6, z+3.9), 2.0, 'laine', 'body')
    m.ell((-8.0, P['sway']*.8, z+.6), 1.7, 'laine', 'tail')
    with m.push((3.2, 0, 11.8+bob+lo*1.9+b*.6), ('s', -5 if sl or P['walk'] else -2-b*4), ('f', P['sway']*4+sin(w)*4*P['walk'])):
        H = m.ell((0, 0, 0), (6.3, 7.2, 6.0), 'peau', 'head')
        m.ell((-2.4, 0, .8), (4.9, 6.7, 5.6), 'laine', 'head')
        for k in range(9): a = pi*(.06+.88*k/8); m.ell((-1.2, cos(a)*6.2, 1.4+sin(a)*4.6), 2.1, 'laine', 'head'); m.ell((-5.4, cos(a)*4.6, .2+sin(a)*3.4), 1.9, 'laine', 'head')
        for k in range(3): m.ell((2.6, (k-1)*2.6, 5.0-abs(k-1)*.5), 1.75, 'laine', 'head')
        for d in S2: m.taper((-.6, d*6.2, .8), (.2, d*10.0, -1.0-P['lag']*1.0+P['air']*2.0), 1.7, 1.35, 'peau', f'ear{d}', n=6); m.ell((1.2, d*8.8, -.3+P['air']*1.2), (.7, 1.4, .8), 'rose', f'ear{d}')
        # bonnet
        sw = P['sway']*1.0+P['lag']*1.4; tip = (-2.6, 7.6+sw, 5.0-P['lag']*1.5+P['air']*6)
        m.ell((-.4, .2, 6.0), (4.0, 4.4, 1.3), 'ourlet', 'bonnet'); m.taper((-.6, .2, 6.6), (-1.6, 3.6+sw*.4, 10.2), 3.7, 2.0, 'bonnet', 'bonnet', n=8, mats=lambda t: 'etoile' if .40 < t < .52 else 'bonnet'); m.taper((-1.6, 3.6+sw*.4, 10.2), tip, 2.0, 1.0, 'bonnet', 'bonnet', n=8, bend=(0, .8, 1.4), mats=lambda t: 'etoile' if .40 < t < .60 else 'bonnet'); m.ell(tip, 1.75, 'ourlet', 'bonnet')
        m.ell((6.2, 0, -1.3), (.7, 1.0, .7), 'rose', 'nose')
    if not sl:
        for i, (f, d) in enumerate(((2.0, 1), (2.0, -1), (-5.2, 1), (-5.2, -1))): leg(m, f, d*2.6, 3.8+bob, 1.35, 'peau', P, (0, .5, .5, 0)[i], f'l{i}', 'sabot', amp=2.0, lift=1.4)
    else:
        for d in S2: m.ell((3.6, d*3.4, 1.1), (1.9, 1.3, 1.1), 'sabot', f'p{d}')
    Q = dict(P); Q['eye'] = 'closed' if (P['walk'] or b > .5 or sl) else P['eye']
    frimousse(m, H, Q, s=.48, u=.06, bs=.68, bu=-.24)


def larcin(m, P):
    """raton laveur, son butin sur l'epaule."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.3*P['walk']; lean = sin(w)*6*P['walk']; ring = lambda t: 'noir' if (t*4.4) % 1 < .42 or t > .93 else 'fur'
    def sac(c, k=1.0, *r):
        with m.push(c, *r, scale=(k, k, k)):
            m.ell((0, 0, 0), (3.9, 4.3, 4.3), 'sac', 'sac', pat=lambda f, s, u: [((np.abs(s-.25) < .26) & (np.abs(u+.05) < .26) & (f < 0), 'piece'), ((np.abs(np.maximum(np.abs(s-.25), np.abs(u+.05))-.26) < .05) & (f < 0), 'corde')])
            m.taper((0, 0, 3.6), (0, 0, 5.4), 1.5, 2.1, 'sac', 'sac', n=4); m.ell((0, 0, 4.2), (1.75, 1.75, .6), 'corde', 'sac')
            m.ell((.6, -1.0, 6.4), (.8, 1.7, 1.7), 'or', 'tresor', pat=lambda f, s, u: [((s*s+u*u > .55), 'or2')]); m.taper((-.6, 1.0, 5.4), (-.8, 1.8, 9.2), .6, .5, 'argent', 'tresor', n=6); m.ell((-.8, 2.0, 9.8), (.7, 1.0, 1.4), 'argent', 'tresor')
    if sl:
        m.ell((-1.6, 0, 4.3+b*.4), (6.6, 5.8, 4.5+b*.45), 'fur', 'body', pat=lambda f, s, u: [(u < -.4, 'cream')]); m.taper((-7.0, -1, 2.6), (3.6, 7.2, 2.2), 1.6, 1.7, 'fur', 'tail', n=16, bend=(-2.4, 4.2, .2), mats=ring); sac((-4.0, -6.0, 3.8), .8, ('f', 30))
        with m.push((4.8, 0, 5.2+b*.2), ('s', 8)): H = ratonhead(m)
    else:
        with m.push((0, 0, bob), ('f', lean), ('s', -5*P['walk'])):
            m.ell((-.4, 0, 7.0+b*.2), (4.9, 5.4, 6.3+b*.3), 'fur', 'body', pat=lambda f, s, u: [((f > .22) & (np.abs(s) < .62), 'cream')])
            sw = P['sway']*1.8-sin(w)*1.8*P['walk']; m.taper((-4.8, 0, 3.4), (-12.6, sw-3.0, 6.6+P['air']*3), 1.7, 1.75, 'fur', 'tail', n=15, bend=(-.6, 0, -2.2), mats=ring)
            sac((-5.4, 3.4, 13.0+P['lag']*1.0+P['air']*2.6), 1.0, ('s', -18), ('f', -22))
            m.taper((.6, 4.6, 10.6), (2.6, 5.2, 13.4), 1.45, 1.2, 'fur', 'ar1', n=5); m.ell((2.6, 5.2, 14.0), 1.35, 'noir', 'ar1'); m.taper((2.4, 5.1, 14.2), (-4.0, 3.8, 17.2+P['lag']), .6, .6, 'corde', 'fil', n=8)
            with m.push((1.8, -4.4, 10.4+b*.3), ('s', sin(w)*26*P['walk']+P['air']*110), ('f', 16)): m.taper((0, 0, 0), (1.5, 0, -3.6), 1.4, 1.2, 'fur', 'ar0', n=5); m.ell((1.8, 0, -4.3), 1.35, 'noir', 'ar0')
            with m.push((1.8, 0, 15.0+b*.6), ('f', -lean*.6), ('u', P['sway']*20)): H = ratonhead(m)
        for i, d in enumerate(S2):
            q = 2*pi*(P['ph']+i*.5); m.ell((2.2+sin(q)*2.6*P['walk'], d*2.9, 1.1+max(0, cos(q))*2.6*P['walk']-P['air']*.4), (2.6, 1.7, 1.15), 'noir', f'ft{d}'); m.taper((-.2, d*2.6, 3.6), (1.2+sin(q)*2.2*P['walk'], d*2.9, 1.6+max(0, cos(q))*2.4*P['walk']), 1.7, 1.2, 'fur', f'ft{d}', n=4)
    eyes(m, H, P, f=.78, s=.54, u=.20, kind='eyeB', col='or')


def ratonhead(m):
    H = m.ell((0, 0, 0), (5.1, 6.3, 4.8), 'fur', 'head', pat=lambda f, s, u: [((f > -.05) & (np.abs(u-.12+np.abs(s)*.22) < .25) & (np.abs(s) > .08), 'noir'), ((f > .2) & (u > .26) & (u < .54) & (np.abs(s) > .16), 'cream'), ((f > .1) & (u < -.16), 'cream')])
    m.taper((3.4, 0, -1.2), (6.2, 0, -1.6), 2.4, 1.4, 'cream', 'snout', n=5); m.ell((7.2, 0, -1.2), (.9, 1.3, .9), 'line', 'nose')
    for d in S2: m.taper((-1.0, d*3.9, 3.0), (-1.4, d*5.2, 6.6), 2.0, .8, 'fur', f'ear{d}', n=6, mats=lambda t: 'cream' if t > .82 else 'fur'); m.taper((.2, d*4.0, 3.4), (-.2, d*4.9, 5.2), 1.1, .5, 'noir', f'ear{d}', n=4); m.taper((-.4, d*5.2, -1.2), (-1.6, d*7.6, -2.8), 1.7, .5, 'cream', f'jaw{d}', n=5)
    return H


def voile(m, P, d, at, aile, bout, bras, k=1.0):
    """en plein vol, pour ceux dont l'aile repliee n'est qu'un moignon : le bras, et les plumes en eventail."""
    nm = f'wing{d}'
    with m.push((at[0], d*at[1], at[2]), ('f', d*(-70+78*P['flap'])), ('u', -d*14), scale=(k, k, k)):
        E = (-.4, d*3.4, 1.4); W = (.8, d*7.0, 2.2)
        def plume(p, ang, L, back, r0=1.55, r1=.85):
            a = ang*pi/180; m.taper(p, (p[0]-back, p[1]+d*cos(a)*L, p[2]+sin(a)*L), r0, r1, aile, nm, n=15, bend=(0, 0, .8), mats=lambda t: bout if t > .74 else aile)
        for j in range(3): t = j/2; plume((E[0]-.6, d*(1.4+4.6*t), .4+1.4*t), -94+16*t, 5.2+1.0*t, 3.0-.6*t, 1.8, 1.05)
        for j, (ang, L) in enumerate(((-54, 7.4), (-29, 9.0), (-5, 10.2), (18, 9.6))): plume(W, ang, L, 6.2-j*1.5)
        for j in range(4): t = j/3; plume((E[0]-1.6, d*(2.2+4.8*t), .8+1.4*t), -72+74*t, 5.4+2.6*t, 7.4+1.6*sin(pi*t)-1.6*t, 1.8, 1.05)   # l'arriere de l'aile, qui la fait large de profil
        m.taper((0, 0, 0), E, 2.0, 1.8, bras, nm, n=6); m.taper(E, W, 1.8, 1.3, bras, nm, n=7)


def aile_corbeau(m, P, d, b, fl):
    """repliee : plumes etagees couchees le long du corps ; ouverte : bras + plumes en eventail."""
    nm = f'wing{d}'
    if fl < .25:                                                       # repliee
        lift = 5*abs(sin(P['ph']*2*pi))*P['walk']+fl*60
        with m.push((1.8, d*3.5, 12.4+b*.35), ('f', d*(2+lift))):
            for k, (x0, z0, x1, z1) in enumerate(((.6, -4.6, -6.0, -7.6), (-.6, -3.6, -8.2, -7.5), (-1.8, -2.7, -10.4, -7.1), (-2.8, -1.8, -12.6, -6.5))):
                m.taper((x0, d*.9, z0), (x1, d*(.9-k*.55), z1), 1.45, .75, 'plume', nm, n=12, bend=(0, d*.5, -.5), mats=lambda t, k=k: 'fume2' if t > .94 else 'fume' if t > .80 else 'reflet' if k % 2 else 'plume')
            m.ell((-1.0, d*.9, -2.0), (3.5, 1.5, 2.5), 'plume2', nm, ('s', 30)); m.taper((1.4, d*.8, -3.4), (-3.6, d*1.3, -4.6), 1.0, .7, 'reflet', nm, n=7, bend=(0, d*.4, -.4))
        return
    with m.push((-.2, d*2.8, 12.4+b*.3), ('f', d*(-70+78*fl if P['vol'] else -38+56*fl)), ('u', -d*16)):   # ouverte ; en vol, elle bat plus bas
        E = (-.4, d*3.4, 1.6); W = (.8, d*7.0, 2.8)
        def plume(p, ang, L, k, back, r0=1.55, r1=.8):
            a = ang*pi/180; q = (p[0]-back, p[1]+d*cos(a)*L, p[2]+sin(a)*L)
            m.taper(p, q, r0, r1, 'plume', nm, n=15, bend=(0, 0, .8), mats=lambda t: 'fume2' if t > .95 else 'fume' if t > .80 else 'reflet' if k % 2 else 'plume')
        for k in range(3): t = k/2; plume((E[0]-.6, d*(1.4+4.6*t), .4+1.6*t), -94+16*t, 5.6+1.0*t, k+1, 3.0-.6*t, 1.75, 1.0)
        for k, (ang, L) in enumerate(((-54, 8.0), (-29, 9.6), (-5, 10.8), (18, 10.6))): plume(W, ang, L, k, 6.6-k*1.5)
        for k in range(4 if P['vol'] else 0): t = k/3; plume((E[0]-1.6, d*(2.2+4.8*t), 1.0+1.6*t), -72+74*t, 5.8+2.8*t, k, 7.8+1.8*sin(pi*t)-1.6*t, 1.75, 1.0)   # l'arriere, qui la fait large de profil
        m.taper((0, 0, 0), E, 1.9, 1.7, 'plume2', nm, n=6); m.taper(E, W, 1.7, 1.2, 'plume2', nm, n=7); m.taper((.4, d*1.0, -1.2), (.6, d*6.8, 1.2), .8, .7, 'reflet', nm, n=9)


def presage(m, P):
    """corbeau a trois yeux : ses plumes partent en fumee."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.2*P['walk']; lo = -2.4 if sl else 0; fl = P['flap'] if P['anim'] == 'hop' else .06*b+.10*abs(sin(w))*P['walk']
    sheen = lambda f, s, u: [((np.sin(f*9+u*5)*np.sin(s*8+1) > .50) & (u > -.3), 'reflet')]
    with m.push((0, 0, bob+lo), ('f', sin(w)*6*P['walk'])):
        m.ell((-1.4, 0, 8.6+b*.2), (6.2, 4.7, 5.6+b*.3), 'plume', 'body', ('s', 26), pat=sheen)
        for d in (-1.5, -.5, .5, 1.5): m.taper((-6.0, d*1.0, 6.4), (-13.0+abs(d)*.8, d*2.0+P['sway']*.6, 4.2), 1.5, .6, 'plume', 'tail', n=9, mats=lambda t: 'fume2' if t > .88 else 'fume' if t > .70 else 'plume')
        for d in S2: aile_corbeau(m, P, d, b, fl)
        for k in range(9): a = pi*(.15+1.7*k/8); m.taper((2.0+cos(a)*1.0, sin(a)*2.8, 13.0-cos(a)*.6), (2.6+cos(a)*1.4, sin(a)*4.4, 9.8), 1.4, .45, 'plume2' if k % 2 else 'plume', 'gorge', n=5)
        with m.push((3.4, 0, 16.2+b*.6-(2.0 if sl else 0)), ('s', -10 if sl else sin(w*2)*8*P['walk']), ('f', P['sway']*12)):
            H = m.ell((0, 0, 0), (4.4, 4.5, 4.2), 'plume', 'head', pat=lambda f, s, u: [((f > .40) & (u > .30) & (np.abs(s) < .40) & (np.abs(s)*1.1+np.abs(u-.62) < .40), 'fume')])
            for k in range(4): m.taper((-1.6, (k-1.5)*1.3, 2.8), (-5.4-(k % 2)*1.0+P['lag'], (k-1.5)*2.1, 5.4+P['sway']*.6), 1.2, .35, 'plume', 'crest', n=6, mats=lambda t: 'fume' if t > .7 else 'plume')
            m.taper((3.2, 0, -.2), (9.2, 0, -1.6), 1.9, .6, 'bec', 'beak', n=10, bend=(0, 0, .7)); m.taper((3.2, 0, -1.5), (7.0, 0, -2.4-(1.0 if P['air'] > .2 else 0)), 1.2, .5, 'bec2', 'beak', n=6)
    if not sl:
        for i, d in enumerate(S2):
            a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*2.6*P['walk']; df = sin(a)*2.6*P['walk']; m.taper((-.6+df*.4, d*2.0, 5.0), (df, d*2.4, 1.2+du-P['air']), .85, .7, 'bec2', f'ft{d}', n=5)
            for t in (-1, 0, 1): m.taper((df, d*2.4, .9+du-P['air']), (3.0+df, d*2.4+t*1.6, .6+du-P['air']), .65, .45, 'bec2', f'ft{d}', n=4)
    Q = dict(P); Q['eye'] = 'closed' if P['eye'] == 'closed' else 'open'
    eyes(m, H, Q, f=.70, s=.68, u=.16, kind='glow', col='oeil')
    if not sl: m.decal(H, (.74, 0, .64), 'glow', 'oeil3')


def mitaine(m, P):
    """chaton des neiges aux grosses moufles."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.0*P['walk']; q = P['air']
    if sl:
        m.ell((-2.2, 0, 4.2+b*.4), (6.0, 5.8, 4.4+b*.45), 'fur', 'body'); m.taper((-6.8, -1.4, 2.6), (4.8, 6.6, 2.0), 1.6, 1.5, 'fur', 'tail', n=14, bend=(-2.4, 4.2, .2), mats=lambda t: 'brun' if t > .55 else 'fur')
        with m.push((3.6, 0, 7.0+b*.25), ('s', 4)): H = chatonhead(m, 0)
        for d in S2: m.ell((8.6, d*3.0, 1.7), (2.3, 1.9, 1.7), 'moufle', f'm{d}'); m.ell((6.6, d*3.2, 1.8), (.9, 1.95, 1.75), 'blanc', f'm{d}')
    else:
        m.ell((-1.8, 0, 6.0+bob+b*.2), (5.0, 4.6, 4.3+b*.3), 'fur', 'body', pat=lambda f, s, u: [((f > .3) & (np.abs(s) < .6), 'blanc')])
        sw = P['sway']*2.0+sin(w+.6)*1.8*P['walk']; m.taper((-5.8, 0, 6.6+bob), (-8.4, sw*.6, 11.6+bob), 1.45, 1.5, 'fur', 'tail', n=7, bend=(-1.4, 0, -.6)); m.taper((-8.4, sw*.6, 11.6+bob), (-6.4, sw*1.3, 15.2+bob), 1.5, 1.35, 'brun', 'tail', n=6, bend=(-1.0, 0, .4))
        with m.push((2.4, 0, 12.6+bob+b*.6), ('f', P['sway']*5), ('s', -sin(w)*3*P['walk'])): H = chatonhead(m, P['lag'])
        for i, (f, d) in enumerate(((2.8, 1), (2.8, -1), (-4.4, 1), (-4.4, -1))):
            a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.2*P['walk']+(2.2 if f > 0 else -1.2)*q; du = max(0, cos(a))*1.9*P['walk']+(3.6*q if f > 0 else 0); X = (f+df, d*(2.7+q*1.4*(f > 0)), 1.8+du)
            m.taper((f, d*2.6, 4.8+bob), (X[0], X[1], X[2]+1.0), 1.4, 1.4, 'fur', f'l{i}', n=4); m.ell((X[0]+.4, X[1], X[2]), (2.35, 1.95, 1.8), 'moufle', f'l{i}'); m.ell((X[0]-.1, X[1], X[2]+1.5), (1.85, 1.85, .7), 'blanc', f'l{i}')
    frimousse(m, H, P, s=.48, u=.10, bs=.68, bu=-.20)


def chatonhead(m, lag):
    H = m.ell((0, 0, 0), (6.7, 7.8, 6.2), 'fur', 'head', pat=lambda f, s, u: [((f > .45) & (np.abs(s) < .20+.12*(u < 0)) & (u < .22) & (u > -.62), 'brun2'), ((f > .3) & (u < -.52), 'blanc')])
    for d in S2:
        m.taper((-1.0, d*4.6, 4.0), (-1.4-lag, d*6.6, 9.0), 2.6, .7, 'brun', f'ear{d}', n=8); m.taper((.6, d*4.8, 4.4), (0-lag, d*6.3, 7.6), 1.5, .5, 'rose', f'ear{d}', n=6)
        for k in (0, 1): m.taper((5.0, d*3.8, -1.2-k*1.0), (4.4, d*8.8, -.9-k*1.9), .42, .36, 'blanc', f'mo{d}', n=8)
    m.ell((6.5, 0, -1.1), (.65, .95, .65), 'rose', 'nose')
    for k in range(3): m.taper((.8-k*.9, (k-1)*1.2, 5.6), (.6-k*1.0, (k-1)*1.9, 7.6), 1.1, .5, 'fur', 'head', n=4)
    return H


def jarl(m, P):
    with m.push(scale=(1.15, 1.15, 1.15)): return _jarl(m, P)


def _jarl(m, P):
    """mammouth chef de clan : tresses, bouclier et runes sur les defenses."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*.8*P['walk']; roll = sin(w)*3*P['walk']; lo = -6.0 if sl else 0; z = 12.4+bob+lo; lit = 'rune2' if (b > .5 or P['air'] > .3) else 'rune'
    poil = lambda q: lambda f, s, u: [((np.sin(np.arctan2(s, f)*17+q) > .35) & (u < .45), 'fur2'), ((u > .52+np.sin(np.arctan2(s, f)*9)*.10), 'givre'), (u < -.72, 'sombre')]
    def bouclier(f, s, u):
        r = np.sqrt(f*f+u*u); q = (f > 0) ^ (u > 0)
        return [(q, 'rouge'), (~q, 'ivoire'), ((r > .80), 'or'), ((np.abs(f) < .06) | (np.abs(u) < .06), 'bois'), ((r < .28), 'or')]
    with m.push((0, 0, 0), ('f', roll)):
        m.ell((-3.4, 0, z+b*.3), (8.4, 6.7, 7.0+b*.35), 'fur', 'body', pat=poil(0)); m.ell((3.0, 0, z+1.8), (5.4, 6.5, 7.0), 'fur', 'body', pat=poil(2))
        for k in range(16):
            a = 2*pi*k/16; m.taper((-1.4+cos(a)*8.4, sin(a)*6.0, z-2.6), (-1.4+cos(a)*8.8, sin(a)*6.4, z-7.6+(k % 2)*1.0-(0 if not sl else -3.4)), 1.9, .7, 'fur' if k % 2 else 'fur2', 'frange', n=6)
        for d in S2: m.ell((-3.0, d*6.9, z+.6), (4.0, .9, 4.0), 'bois', f'bo{d}', pat=bouclier)
    m.taper((-11.2, 0, z+2.0), (-13.4, P['sway']*1.6, z-4.0+P['air']*5), 1.0, .9, 'fur', 'tail', n=6); m.ell((-13.5, P['sway']*1.7, z-4.8+P['air']*5), (1.1, 1.1, 1.7), 'sombre', 'tail')
    with m.push((9.0, 0, (12.6 if sl else 17.4+bob*.8+b*.5)), ('s', 4 if sl else sin(w*2)*3*P['walk']+P['air']*8)):
        H = m.ell((0, 0, 0), (5.2, 5.7, 5.6), 'fur', 'head', pat=lambda f, s, u: [((u > .55), 'givre')]); m.ell((-.8, 0, 4.4), (3.6, 3.9, 3.0), 'fur2', 'dome', pat=lambda f, s, u: [((u > .25), 'givre')])
        tr = P['air']*9+P['sway']*1.6; pts = [(4.2, 0, -1.6), (7.0, tr*.0, -5.0+tr*.2), (7.6, P['sway']*.8, -9.6+tr*.8 if not sl else -8.6), (9.8, P['sway']*1.2, -11.4+tr*1.5 if not sl else -9.8)]
        for A, B, r0, r1 in zip(pts, pts[1:], (2.7, 2.1, 1.5), (2.1, 1.5, 1.1)): m.taper(A, B, r0, r1, 'peau', 'trompe', n=7)
        for d in S2:
            rn = lambda t: lit if .30 < t < .38 or .50 < t < .56 else 'or' if t < .14 else 'ivoire'
            m.taper((3.6, d*3.0, -3.0), (8.6, d*6.4, -7.6 if not sl else -5.6), 1.65, 1.35, 'ivoire', f'def{d}', n=11, mats=rn); m.taper((8.6, d*6.4, -7.6 if not sl else -5.6), (13.0, d*4.0, -3.4), 1.35, .4, 'ivoire', f'def{d}', n=11, bend=(1.4, d*.8, -1.6), mats=lambda t: lit if .10 < t < .20 else 'ivoire')
            m.ell((-1.0, d*5.8, .4), (1.2, 1.9, 2.4), 'peau', f'ear{d}')
            for k in range(6): m.ell((1.0, d*(6.6+(k % 2)*.4), -1.6-k*1.5+(P['lag']*.4 if k > 2 else 0)), 1.15, 'or' if k in (2, 5) else 'tresse', f'tr{d}')
    for i, (f, d) in enumerate(((4.4, 1), (4.4, -1), (-7.4, 1), (-7.4, -1))):
        if sl: m.ell((f+2.2, d*5.0, 1.8), (3.2, 2.4, 1.8), 'sombre', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.4*P['walk']; du = max(0, cos(a))*1.8*P['walk']
        m.taper((f, d*3.9, 8+bob), (f+df, d*3.9, 2.4+du), 3.0, 2.6, 'sombre', f'l{i}', n=6)
        for k in (-1, 0, 1): m.ell((f+df+2.2, d*3.9+k*1.4, .9+du), (.8, .75, .9), 'ivoire', f'l{i}')
    Q = dict(P); Q['eye'] = 'closed' if P['eye'] == 'closed' else 'open'
    eyes(m, H, Q, f=.70, s=.70, u=.10, kind='fierce', col='rune2')


def flamenca(m, P):
    """flamant danseur : ses plumes font une robe a volants."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.3*P['walk']; lo = -8.4 if sl else 0; z = 13.6+bob+lo+b*.2; tw = P['sway']*10+sin(w)*12*P['walk']
    with m.push((0, 0, 0), ('u', tw)):
        m.ell((-.6, 0, z), (5.0, 4.1, 3.9), 'corail', 'body')
        for r, (rad, u0, L, cc, dd) in enumerate(((4.6, .4, 4.4, 'corail', 'creme'), (4.0, 1.8, 4.0, 'rouge', 'corail2'), (3.0, 3.0, 3.4, 'corail', 'creme'))):
            n = 13-r*2
            for k in range(n):
                a = pi*(.30+1.40*k/(n-1)); sp = 1+q*.55+abs(sin(w))*.12*P['walk']
                m.taper((-1.4+cos(a)*rad*.8, sin(a)*rad*.85, z+u0-1.2), (-2.0+cos(a)*(rad+L*.72)*sp, sin(a)*(rad+L*.52)*sp, z+u0-L+q*2.6), 1.7, 1.25, cc, f'v{r}', n=7, mats=lambda t, cc=cc, dd=dd: dd if t > .82 else cc)
        n0 = (3.0, 0, z+1.8); k1 = (7.0, -2.8, z+4.0); k2 = (4.2, 2.8+P['sway']*.6, z+9.0); k3 = (6.4, .2+P['sway']*1.0, z+12.4)
        if sl: k1, k2, k3 = (6.0, 1.0, z+4.6), (3.0, 2.0, z+7.0), (1.2, 2.6, z+5.2)
        m.taper(n0, k1, 1.9, 1.45, 'corail', 'neck', n=8); m.taper(k1, k2, 1.45, 1.3, 'corail', 'neck', n=10, bend=(1.2, -.6, 0)); m.taper(k2, k3, 1.3, 1.5, 'corail', 'neck', n=8, bend=(-1.2, .9, .6))
        with m.push((k3[0]+.8, k3[1], k3[2]+.4), ('s', -6+sin(w*2)*6*P['walk'])):
            H = m.ell((0, 0, 0), (3.4, 3.4, 3.1), 'corail', 'head'); m.taper((2.4, 0, -.3), (5.0, 0, -1.2), 1.7, 1.4, 'creme', 'beak', n=5); m.taper((5.0, 0, -1.2), (5.8, 0, -3.8), 1.4, .6, 'noir', 'beak', n=6)
            for k in range(5): a = 2*pi*k/5; m.ell((-1.2, 2.2+cos(a)*1.3, 2.6+sin(a)*1.3), 1.15, 'rouge', 'fleur')
            m.ell((-.4, 2.3, 2.7), .85, 'or', 'fleur')
    if not sl:
        for i, d in enumerate(S2):
            a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*4.0*P['walk']; df = sin(a)*2.6*P['walk']; up = 1 if (d > 0 and P['anim'] == 'idle') else 0          # une patte repliee au repos
            kn = (-1.6+df*.4+up*2.6, d*1.7, 7.0+du*.5+up*1.6); ft = (.2+df-up*2.6, d*1.8, .7+du+up*6.0-q*.6)
            m.taper((-.4, d*1.6, z-2.6), kn, .85, .8, 'patte', f'l{d}', n=7); m.ell(kn, 1.05, 'rouge', f'l{d}'); m.taper(kn, ft, .75, .7, 'patte', f'l{d}', n=8); m.ell((ft[0]+1.0, ft[1], ft[2]), (1.9, 1.4, .65), 'patte', f'l{d}')
    eyes(m, H, P, f=.62, s=.76, u=.16, kind='eye', col='or')


def jade(m, P):
    with m.push(scale=(1.12, 1.12, 1.12)): return _jade(m, P)


def _jade(m, P):
    """crocodile de mosaique, un petit temple sur le dos."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*.6*P['walk']; lo = -1.8 if sl else 0; z = 6.4+bob+lo; lit = 'or2' if (b > .5 or P['air'] > .3) else 'or'; sw = -sin(w)*3.0*P['walk']+P['sway']*2.2
    def mosa(kf, q=0):
        def pat(f, s, u):
            a = np.arctan2(s, u)/pi*5.0; r = np.floor(f*kf+q); x = (f*kf+q) % 1; y = (a+r*.5) % 1; i = (r*3+np.floor(a+r*.5)*5) % 4
            return [((i == 0), 'jade2'), ((i == 1), 'jade3'), ((x < .16) | (y < .14), 'joint'), ((u < -.42), 'ventre')]
        return pat
    m.ell((-2.4, 0, z+b*.25), (9.4, 6.0, 4.3+b*.3), 'jade', 'body', pat=mosa(3.4))
    for i in range(13):
        t = i/12; m.ell((-9.6-11.0*t, sw*t*t*1.5, z-.2-(z-1.7)*t+P['air']*4*t), (1.7, 3.5*(1-t)+.7, 3.0*(1-t)+.7), 'jade' if i % 3 else 'jade3', 'tail', pat=lambda f, s, u: [(u < -.45, 'ventre')])
        for d in ((-1, 1) if t < .5 else (0,)): m.taper((-9.6-11.0*t, sw*t*t*1.5+d*1.8*(1-t), z+2.2-(z-1.2)*t+P['air']*4*t), (-10.6-11.0*t, sw*t*t*1.5+d*2.0*(1-t), z+4.8-(z-.4)*t+P['air']*4*t), .95, .35, 'or' if i % 2 else 'jade2', 'crete', n=4)
    # temple a degres
    for k, (a, c_) in enumerate(((4.6, 4.0), (3.4, 2.9), (2.2, 1.9))): m.convex((-2.6, 0, z+4.4+k*1.9+b*.2), (a, c_, 1.0), BOX, 'pierre', f'py{k}', pat=lambda f, s, u: [((np.abs(s) < .26) & (f > .97), 'ventre'), ((u > .97), 'pierre2'), ((np.abs(u+.2) < .16) & (np.abs(s*3 % 1-.5) < .3) & (f < .97), 'jade2'), ((np.abs(u+.2) < .16) & (np.abs(f*3 % 1-.5) < .3) & (np.abs(s) > .97), 'jade2')])
    m.convex((-2.6, 0, z+10.4+b*.2), (1.3, 1.2, 1.0), BOX, 'pierre2', 'top', pat=lambda f, s, u: [((np.abs(s) < .5) & (np.abs(f) > .9) & (u < .4), lit), ((np.abs(f) < .5) & (np.abs(s) > .9) & (u < .4), lit)]); m.convex((-2.6, 0, z+11.8+b*.2), (1.8, 1.7, .4), BOX, 'or', 'top')
    for k, (f, s) in enumerate(((-6.4, 3.4), (.8, -3.6), (-5.6, -3.4))): m.ell((f, s, z+4.0), (1.6, 1.3, .9), 'mousse', f'mo{k}'); m.taper((f, s*1.1, z+3.6), (f+.6, s*1.6, z+.2), .7, .4, 'mousse', f'mo{k}', n=5)
    with m.push((7.6, 0, z+.8+b*.3), ('s', 4 if not sl else 0), ('u', -sw*2.0)):
        H = m.ell((.6, 0, .6), (4.6, 4.8, 3.6), 'jade', 'head', pat=mosa(2.4, .3)); gu = 14*(P['air'] > .2)
        with m.push((3.4, 0, -.4), ('s', gu*.6)):
            m.ell((4.2, 0, .5), (6.0, 3.3, 1.7), 'jade', 'gueule', pat=mosa(2.8, .1))
            for d in S2:
                m.ell((9.2, d*1.2, 1.7), (.8, .8, .7), 'jade3', 'gueule')
                for k in range(4): m.taper((2.6+k*1.9, d*(3.0-k*.24), -.4), (2.7+k*1.9, d*(3.1-k*.24), -1.9), .6, .3, 'dent', 'gueule', n=3)
        with m.push((3.0, 0, -1.7), ('s', -gu)): m.ell((4.0, 0, 0), (5.6, 3.0, 1.1), 'ventre', 'mach')
        for d in S2: m.ell((1.2, d*2.7, 3.6), (1.7, 1.6, 1.7), 'jade2', f'oe{d}'); m.ell((-2.6, d*4.4, .8), (.9, .8, 1.7), 'or', f'bo{d}', pat=lambda f, s, u: [((f*f+u*u < .28), 'jade3')])
        for d in S2:
            E = m.ell((1.21, d*2.7, 3.6), (1.7, 1.6, 1.7), 'jade2', f'oe{d}'); m.decal(E, (.80, d*.45, .30), 'closed' if P['eye'] == 'closed' else 'fierce', None if P['eye'] == 'closed' else 'or2')
    for i, (f, d) in enumerate(((4.4, 1), (4.4, -1), (-7.2, 1), (-7.2, -1))):
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.6*P['walk']+(1.4 if sl else 0); du = max(0, cos(a))*1.5*P['walk']
        m.taper((f, d*4.4, z-1.0), (f+.6, d*6.8, 3.0+du*.6+lo*.5), 2.0, 1.7, 'jade', f'l{i}', n=5); m.taper((f+.6, d*6.8, 3.0+du*.6+lo*.5), (f+.8+df, d*7.2, 1.2+du), 1.6, 1.4, 'jade3', f'l{i}', n=4); m.ell((f+.7+df*.7, d*7.0, 2.4+du*.8+lo*.4), (1.75, 1.75, .5), 'or', f'l{i}')
        for k in (-1, 0, 1): m.taper((f+1.4+df, d*7.2+k*.9, .9+du), (f+3.6+df, d*7.2+k*1.3, .5+du), .65, .3, 'dent', f'l{i}', n=4)


# ------------------------------------------------------------------ lot 10
def escale(m, P):
    """pelican facteur : casquette, sacoche, et du courrier plein le bec."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.1*P['walk']; lean = sin(w)*7*P['walk']; lo = -3.6 if sl else 0; fl = P['flap'] if P['anim'] == 'hop' else 0
    with m.push((0, 0, bob+lo), ('f', lean)):
        m.ell((-1.4, 0, 8.4+b*.2), (6.4, 5.0, 5.0+b*.25), 'plume', 'body', ('s', 16))
        for k in (-1, 0, 1): m.taper((-6.0, k*1.2, 7.4), (-10.4, k*2.1+P['sway']*.5, 7.0), 1.5, .8, 'plume', 'tail', n=6)
        for d in S2:
            if P['vol']: voile(m, P, d, (-.4, 3.0, 11.6), 'plume', 'noir', 'plume', 1.2); continue
            with m.push((.2, d*3.9, 11.4+b*.3), ('f', d*(2+fl*98)), ('s', 10)):
                m.ell((-1.8, d*.7, -2.4), (4.5, 1.4, 3.2), 'plume', f'wing{d}', pat=lambda f, s, u: [((f < -.2) & (u < .1), 'ombre')])
                for k in range(4): m.taper((-.6-k*1.0, d*.8, -4.2+k*.8), (-6.6-k*.9+fl*3.0, d*.5, -5.4+k*.8-fl*3.4), 1.35, .7, 'noir', f'wing{d}', n=9, mats=lambda t: 'plume' if t < .25 else 'noir')
        # sacoche
        for A, B, bd in (((1.8, -4.6, 12.6), (5.0, -.6, 10.2), (.9, 0, .3)), ((5.0, -.6, 10.2), (1.4, 5.4, 6.8), (1.6, .8, 0))): m.taper(A, B, .75, .75, 'cuir2', 'sangle', n=9, bend=bd)
        with m.push((-.4, 6.4, 5.0+P['lag']*.6+q*.8), ('f', -4-q*16)):
            m.convex((0, 0, 0), (3.3, 1.35, 2.5), BOX, 'cuir', 'sac', pat=lambda f, s, u: [((u > .1) & (np.abs(f)+u*0 < 1.1) & (u > .1+.5*np.abs(f)*0), 'cuir2'), ((np.abs(f) < .16) & (np.abs(u) < .24), 'or')]); m.convex((.6, -.2, 2.9), (1.9, .4, 1.3), BOX, 'papier', 'lettre2')
        hz = 17.4+b*.6-(3.4 if sl else 0); hf = 4.8-(1.6 if sl else 0)
        m.taper((2.6, 0, 10.8), (hf-.8, 0, hz-1.6), 2.5, 1.9, 'plume', 'neck', n=9, bend=(1.5, 0, -.4))
        with m.push((hf, 0, hz), ('s', 20 if sl else sin(w*2)*5*P['walk']-q*14), ('f', P['sway']*5)):
            H = m.ell((0, 0, 0), (4.2, 4.6, 4.0), 'plume', 'head', pat=lambda f, s, u: [((u > .1) & (f < .2), 'huppe')])
            m.taper((2.6, 0, .2), (12.6, 0, -2.4), 1.7, .85, 'bec', 'beak', n=14, bend=(0, 0, .3)); m.taper((12.6, 0, -2.4), (13.0, 0, -3.6), .8, .5, 'rouge', 'beak', n=3)
            g = 1.2*(q > .2)+b*.35; m.ell((6.4, 0, -2.7-g*.5), (4.6, 2.1, 2.2+g), 'poche', 'poche'); m.taper((8.0, 0, -3.0), (12.2, 0, -3.2), 1.3, .6, 'poche', 'poche', n=6)
            for d, x, a in ((1, 5.8, 14), (-1, 7.4, -18)):
                with m.push((x, d*1.6, .2), ('u', a), ('s', -a)): m.convex((0, 0, .2), (2.1, .4, 1.6), BOX, 'pli' if d < 0 else 'bleue', f'let{d}', pat=lambda f, s, u: [((np.abs(f) < .20) & (np.abs(u) < .28), 'rouge'), ((np.abs(u-.95+np.abs(1-np.abs(f))*.9) < .14), 'papier')])
            m.ell((-1.0, 0, 3.5), (3.0, 3.3, 1.5), 'marine', 'cap', pat=lambda f, s, u: [((u < -.1), 'or')]); m.ell((-1.2, 0, 4.7), (3.5, 3.8, 1.0), 'marine', 'cap'); m.ell((1.9, 0, 3.0), (1.3, 2.4, .5), 'noir', 'visiere'); m.ell((1.9, 0, 4.5), (.7, 1.0, .9), 'or', 'cap')
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); df = sin(a)*2.2*P['walk']; du = max(0, cos(a))*2.0*P['walk']-q*.8
        if not sl: m.taper((-.4, d*2.2, 4.6), (.4+df*.8, d*2.5, 1.4+du), 1.0, .85, 'bec', f'ft{d}', n=5)
        m.ell((2.0+df, d*2.6, .85+du), (2.6, 2.1, .8), 'bec', f'ft{d}')
    eyes(m, H, P, f=.74, s=.62, u=.16, kind='eyeB', col='iris')


def varech(m, P):
    """iguane marin : crete d'algues dressee comme une crete de punk."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*.6*P['walk']; lo = -2.2 if sl else 0; z = 6.0+bob+lo; sw = sin(w)*2.4*P['walk']+P['sway']*2.0; q = P['air']
    def peau(k):
        def pat(f, s, u):
            a = np.arctan2(s, u); n = np.sin(f*7+k)*np.sin(a*4+k*2+f*3)
            return [((n > .42) & (u > -.45), 'corail'), ((n < -.55) & (u > -.45), 'ecaille'), (u < -.5, 'ventre')]
        return pat
    m.ell((-2.6, sw*.05, z+b*.3), (7.6, 4.9, 4.3+b*.35), 'peau', 'body', pat=peau(1)); m.ell((3.0, 0, z+1.0), (4.2, 4.4, 4.2), 'peau', 'body', pat=peau(3))
    tail = [(-8.6-10.0*t, -sw*1.5*t*t+(2.6*t*t if sl else 0), z-.4-(z-1.6)*t+q*5*t) for t in (i/11 for i in range(12))]
    for i, p in enumerate(tail): t = i/11; m.ell(p, (1.7, 2.7*(1-t)+.6, 2.7*(1-t)+.8), 'peau' if i % 3 else 'ecaille', 'tail', pat=lambda f, s, u: [(u < -.5, 'ventre')])
    # crete d'algues
    vent = P['sway']*1.6+P['lag']*1.4
    def algue(p, h, k, lean=0):
        m.taper(p, (p[0]-1.6-h*.22-vent*.5, p[1]+sin(k*2.1)*1.0+vent*.35, p[2]+h), 1.35, .5, 'algue', 'crete', n=9, bend=(.9, sin(k*1.7)*.8, 0), mats=lambda t, k=k: ('algue2' if k % 2 else 'algue') if t < .74 else 'pointe')
    for k in range(6): algue((3.6-k*2.3, 0, z+4.4-abs(k-1.5)*.25), 6.4-k*.55-(1.6 if sl else 0), k+4)
    for k in range(4): algue((tail[1+k*2][0], tail[1+k*2][1], tail[1+k*2][2]+2.2-k*.3), 3.4-k*.5, k+10)
    with m.push((7.6, -sw*.15, z+4.4+b*.4-(3.2 if sl else 0)), ('s', 4 if sl else -16-q*10), ('u', -sw*2)):
        H = m.ell((0, 0, 0), (4.6, 4.9, 4.2), 'peau', 'head', pat=lambda f, s, u: [((u > .74) & (f > -.2), 'sel'), ((np.sin(f*8)*np.sin(s*7+1) > .5) & (u > -.2), 'ecaille'), (u < -.55, 'ventre')])
        m.ell((3.4, 0, -.9), (3.2, 3.8, 2.5), 'peau', 'mufle', pat=lambda f, s, u: [((np.abs(u+.30) < .10) & (f > -.2), 'ligne'), (u < -.40, 'ventre'), ((u > .84), 'sel')])
        for d in S2:
            m.ell((6.0, d*1.4, .5), (.7, .6, .6), 'ligne', f'na{d}'); m.ell((-1.4, d*4.5, -1.6), (1.9, .8, 1.8), 'corail', f'jo{d}')
            for k in range(3): m.taper((1.6-k*1.7, d*3.1, 2.8), (1.3-k*2.0, d*4.4, 4.9-k*.3), .8, .35, 'sel', f'ep{d}', n=4)
        for k in range(7): a = pi*k/6; m.ell((6.4+sin(a)*.5, cos(a)*.0+1.0*cos(a), -.7-sin(a)*1.4), .5, 'or', 'anneau')
        for k in range(4): algue((2.2-k*1.5, 0, 3.8-abs(k-1)*.3), 7.4-abs(k-1)*.9-(1.8 if sl else 0), k)
    for i, (f, d) in enumerate(((3.6, 1), (3.6, -1), (-6.0, 1), (-6.0, -1))):
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.4*P['walk']+(1.2 if sl else 0); du = max(0, cos(a))*1.5*P['walk']
        m.taper((f, d*3.6, z-1.0), (f+.4, d*6.2, 3.0+du*.5+lo*.4), 1.8, 1.45, 'peau', f'l{i}', n=5); m.taper((f+.4, d*6.2, 3.0+du*.5+lo*.4), (f+.8+df, d*6.7, 1.1+du), 1.4, 1.2, 'peau', f'l{i}', n=4)
        for k in (-1, 0, 1): m.taper((f+1.2+df, d*6.7+k*.8, .8+du), (f+3.3+df, d*6.7+k*1.4, .45+du), .6, .35, 'ligne', f'l{i}', n=4)
        if f > 0: m.ell((f+.6+df*.6, d*6.5, 2.0+du*.8), (1.5, 1.5, .5), 'or', f'l{i}')
    eyes(m, H, P, f=.72, s=.62, u=.40, kind='fierce', col='or')


def refuge(m, P):
    """chiot saint-bernard, un sac de secours plus gros que lui."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.0*P['walk']; q = P['air']; lo = -2.2 if sl else 0; z = 6.4+bob+lo
    m.ell((-1.8, 0, z+b*.2), (5.6, 5.0, 4.6+b*.3), 'fur', 'body', pat=lambda f, s, u: [((np.sin(f*4+.6)*.3+u > .05) & (f < .5), 'roux')])
    wag = P['sway']*3.4+sin(w*2)*2.4*P['walk']+(sin(P['ph2']*4*pi)*3*q)
    if not sl: m.taper((-6.4, 0, z+1.4), (-10.6, wag, z+5.6), 1.9, 1.2, 'roux', 'tail', n=9, bend=(-1.0, 0, -.8), mats=lambda t: 'fur' if t > .62 else 'roux')
    else: m.taper((-6.6, -1.0, 2.4), (-1.6, 6.8, 1.9), 1.8, 1.3, 'roux', 'tail', n=10, bend=(-3.0, 1.6, 0), mats=lambda t: 'fur' if t > .62 else 'roux')
    # sac
    with m.push((-3.0, 0, z+5.6+P['lag']*.7+q*1.6), ('s', -8-P['lag']*5), ('f', -sin(w)*4*P['walk'])):
        m.convex((0, 0, 1.2), (3.5, 4.7, 3.2), BOX+[((.7, 0, .7), 1.22), ((-.7, 0, .7), 1.22), ((0, .7, .7), 1.22), ((0, -.7, .7), 1.22)], 'sac', 'sac', pat=lambda f, s, u: [((f < -.95) & (np.abs(u+.25) < .42) & (np.abs(s) < .5), 'sac2'), ((np.abs(s) > .95) & (np.abs(u+.2) < .38) & (np.abs(f) < .5), 'sac2'), ((np.abs(np.abs(s)-.62) < .09) & (np.abs(u) < 2), 'sangle')])
        m.taper((0, -5.4, 5.4), (0, 5.4, 5.4), 1.9, 1.9, 'natte', 'natte', n=13, mats=lambda t: 'sangle' if abs(abs(t-.5)-.28) < .05 else 'natte')
        for d in S2: m.ell((0, d*6.6, 5.4), (1.4, .7, 1.4), 'natte2', 'natte')
        m.taper((-2.6, -4.6, 3.8), (-2.8, -5.8, 2.6), .5, .5, 'or', 'lampe', n=3); m.ell((-2.8, -6.1, .9+P['lag']*.3), (1.3, 1.3, 1.6), 'lueur', 'lampe'); m.ell((-2.8, -6.1, 2.5+P['lag']*.3), (1.3, 1.3, .5), 'or', 'lampe'); m.ell((-2.8, -6.1, -.6+P['lag']*.3), (1.3, 1.3, .5), 'or', 'lampe')
    for d in S2: m.taper((-1.0, d*4.4, z+5.2), (2.4, d*4.0, z+1.6), .8, .8, 'sangle', f'br{d}', n=7, bend=(1.4, d*.6, .4))
    with m.push((3.6, 0, 12.8+bob+b*.6+lo*2.0), ('f', P['sway']*6), ('s', (2 if sl else 0)-q*8)):
        H = m.ell((0, 0, 0), (6.7, 7.5, 6.3), 'fur', 'head', pat=lambda f, s, u: [((np.abs(s) > .22+.26*np.clip(-u+.05, 0, 1)*2) & (u > -.36) , 'roux'), ((f < -.35), 'roux')])
        for d in S2:
            la = P['lag']*1.2; m.ell((-.6, d*6.4, 3.0), (2.4, 2.2, 1.9), 'brun', f'ear{d}'); m.taper((-.6, d*7.0, 2.8), (.2-la*.6, d*(8.6+q*2.2+la*.4), -2.6+q*4.6+la), 2.3, 1.7, 'brun', f'ear{d}', n=7, bend=(0, d*.8, 0))
            m.ell((5.6, d*1.4, -2.2), (1.9, 1.9, 1.5), 'fur', 'muz')
        m.ell((7.2, 0, -.9), (1.0, 1.5, 1.0), 'ligne', 'nose')
        if q > .2 or (P['walk'] and sin(w) > -.4): m.ell((6.6, .2, -4.0), (1.0, 1.2, 1.3), 'rose', 'langue')
    for i, (f, d) in enumerate(((2.4, 1), (2.4, -1), (-5.0, 1), (-5.0, -1))):
        if sl: m.ell((f+(4.6 if f > 0 else 1.0), d*3.6, 1.3), (2.2, 1.7, 1.3), 'fur', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.2*P['walk']+(2.0 if f > 0 else -1.2)*q; du = max(0, cos(a))*1.7*P['walk']+(2.4*q if f > 0 else 0)
        m.taper((f, d*2.8, 5.0+bob), (f+df, d*3.0, 2.0+du), 1.9, 1.8, 'fur', f'l{i}', n=4); m.ell((f+df+.6, d*3.0, 1.35+du), (2.4, 2.0, 1.35), 'fur', f'l{i}')
    frimousse(m, H, P, s=.50, u=.14, bs=.72, bu=-.14)


def solstice(m, P):
    with m.push(scale=(1.05, 1.05, 1.05)): return _solstice(m, P)


def _solstice(m, P):
    """renard polaire coupe en deux : pelage d'hiver d'un cote, d'ete de l'autre."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; z = 9.6+bob
    demi = lambda f, s, u: [((s > 0) & (u < -.35), 'ete2'), ((s > 0), 'ete'), ((u < -.45), 'hiver2')]
    def queue(A, B, bd, r0, r1, r2, n=16):
        for i in range(n):
            t = i/(n-1); p = tuple(A[j]+(B[j]-A[j])*t+bd[j]*4*t*(1-t) for j in range(3)); r = r0+(r1-r0)*sin(pi*min(1, t*1.25)/2)*1 if t < .72 else r1+(r2-r1)*((t-.72)/.28)**1.4
            m.ell(p, r, 'hiver', 'tail', pat=(lambda f, s, u: [((s > 0), 'pointe1')]) if t > .86 else demi)
    if sl:
        m.ell((-1.0, 0, 4.4+b*.4), (7.4, 6.0, 4.5+b*.4), 'hiver', 'body', pat=demi); queue((-7.4, -2.0, 2.8), (7.6, 6.2, 2.4), (-3.0, 5.6, .6), 1.8, 2.9, 1.0, 20)
        with m.push((5.4, -1.2, 5.2+b*.2), ('s', 8)): H = renardhead(m, 0)
    else:
        m.ell((-2.6, 0, z+b*.2), (6.2, 3.8, 4.0+b*.25), 'hiver', 'body', pat=demi); m.ell((3.0, 0, z+.9), (4.0, 4.1, 4.8), 'hiver', 'body', pat=demi); m.ell((5.0, 0, z+3.0+b*.3), (3.2, 3.9, 3.9), 'hiver', 'jabot', pat=demi)
        sw = P['sway']*2.6-sin(w)*2.4*P['walk']; queue_souple(m, (-6.4, 0, z+.8), (-11.0, .4, z-.4), (-14.4, 2.2+sw*.6, z+1.8+q), (-13.2, 5.0+sw*1.2, z+5.8+q*2), lambda t: 1.9+1.4*sin(pi*min(1, max(0, t-.12)*1.15))-1.1*max(0, t-.82)/.18, lambda t: 'hiver', n=22, fondu=.22, pat=lambda t: (lambda f, s, u: [((s > 0), 'pointe1')]) if t > .84 else demi)
        with m.push((7.2, 0, 16.0+bob+b*.6), ('s', -6-q*8+sin(w*2)*3*P['walk']), ('f', P['sway']*4)): H = renardhead(m, P['lag'])
        for i, (f, d) in enumerate(((3.8, 1), (3.8, -1), (-6.4, 1), (-6.4, -1))):
            leg(m, f, d*2.4, 7.4+bob, 1.45, 'ete2' if d > 0 else 'hiver', P, (0, .5, .5, 0)[i], f'l{i}', 'noir' if d > 0 else 'hiver2', amp=3.2, lift=2.2, fr=1.6)
    k = {'open': 'eyeB', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.80, d*.50, .20), k, ('oeil1' if d > 0 else 'oeil2') if k == 'eyeB' else None)
    m.decal(H, (.70, 0, .66), 'dot2', 'or')


def renardhead(m, lag):
    H = m.ell((0, 0, 0), (5.2, 6.4, 5.0), 'hiver', 'head', pat=lambda f, s, u: [((s > 0) & (u < -.22) & (f > .1), 'creme'), ((s > 0), 'ete'), ((u < -.5), 'hiver2')])
    m.taper((3.2, 0, -1.3), (7.4, 0, -2.0), 2.4, 1.1, 'hiver', 'snout', n=7, pat=lambda f, s, u: [((s > 0) & (u > .2), 'ete'), ((s > 0), 'creme')]); m.ell((8.3, 0, -1.6), (.9, 1.15, .85), 'noir', 'nose')
    for d in S2:
        A, B_ = ('ete', 'noir') if d > 0 else ('hiver', 'givre'); m.taper((-.8, d*3.6, 2.8), (-1.6-lag, d*5.2, 9.0), 2.4, .6, A, f'ear{d}', n=9, mats=lambda t: B_ if t > .72 else A); m.taper((.4, d*3.7, 3.2), (-.4-lag, d*4.8, 7.4), 1.3, .5, 'rose', f'ear{d}', n=6)
        m.taper((-.2, d*4.8, -1.4), (-1.8, d*8.0, -3.0), 1.9, .5, A, f'jaw{d}', n=5)
    for k in range(5): a = 2*pi*k/5; m.ell((.8+cos(a)*.3, 5.0+cos(a)*1.15, 4.0+sin(a)*1.15), .95, 'fleur', 'fleur')     # cote ete : une fleur
    m.ell((1.6, 5.0, 4.0), .8, 'or', 'fleur')
    for dx, dz, r in ((0, 3.0, .75), (-1.4, 2.0, .65), (1.3, 1.8, .65)): m.taper((.8, -4.8, 3.4), (.9, -5.0+dx*1.1, 3.6+dz), r, .3, 'glace', 'glace', n=5)   # cote hiver : du givre
    return H


def ronin(m, P):
    with m.push(scale=(1.06, 1.06, 1.06)): return _ronin(m, P)


def _ronin(m, P):
    """scorpion en armure laquee ; son dard est un sabre."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w*2))*.5*P['walk']; lo = -2.2 if sl else 0; z = 5.6+bob+lo+b*.2
    lame = lambda f, s, u: [((u < -.10) & (u > -.42), 'or'), ((u < -.42), 'noir'), ((np.abs(np.sin(s*9)) < .28) & (u > -.1) & (u < .35), 'corde')]
    for k, (f, rf, rs, ru) in enumerate(((-6.6, 2.4, 3.1, 2.4), (-4.2, 2.6, 4.0, 2.9), (-1.4, 2.8, 4.8, 3.3), (1.6, 3.0, 5.1, 3.5))): m.ell((f, 0, z+k*.12), (rf, rs, ru), 'laque', f'pl{k}', pat=lame)
    # queue-sabre
    sw = P['sway']*1.4+sin(w)*1.0*P['walk']; hz = -6.6 if sl else P['lag']*-1.0+q*2.4
    pts = [(-8.6, 0, z+.6), (-11.8, sw*.3, z+4.0), (-12.6, sw*.7, z+8.2+hz*.5), (-10.6, sw*1.0, z+12.0+hz*.9), (-6.6, sw*1.2, z+13.8+hz)]
    for k, p in enumerate(pts): m.ell(p, (2.1-k*.12, 2.3-k*.15, 2.1-k*.12), 'laque', f'q{k % 2}', pat=lambda f, s, u: [((np.abs(f) > .62), 'or')])
    p = pts[-1]; m.ell((p[0]+2.2, p[1], p[2]+.2), (.8, 2.2, 1.8), 'or', 'garde'); m.taper((p[0]+3.0, p[1], p[2]+.2), (p[0]+13.4, p[1]+sw*.3, p[2]-1.4-(1.0 if sl else 0)), 1.15, .4, 'lame', 'sabre', n=17, bend=(0, 0, 1.5), mats=lambda t: 'eclat' if .30 < t < .40 else 'lame')
    # pattes
    for i in range(4):
        for j, d in enumerate(S2):
            a = 2*pi*(P['ph']+.5*((i+j) % 2)); df = sin(a)*1.7*P['walk']; du = max(0, cos(a))*1.5*P['walk']-q*.8; f0 = 2.4-i*2.6; f1 = 4.4-i*3.7
            kn = (f1*.8+df*.5, d*(7.6+q*.5), 5.0+lo*.7+du*.6+q*.8); m.taper((f0, d*3.6, z-.6), kn, 1.0, .85, 'noir', f'pt{i}{d}', n=6); m.taper(kn, (f1+df, d*(9.8-q*1.2), .6+du), .85, .45, 'laque', f'pt{i}{d}', n=6, mats=lambda t: 'or' if t < .2 else 'laque')
    # pinces
    ou = .7*b+q*1.6+.3*P['walk']
    for d in S2:
        up = q*7.0; A = (4.4, d*4.2, z+.2); B = (8.6, d*(8.0+q), z-1.0+up*.6); m.taper(A, B, 1.5, 1.3, 'noir', f'br{d}', n=6)
        with m.push((9.8, d*(7.6+q), z-.6+up-(.8 if sl else 0)), ('u', -d*14), ('s', -q*30)):
            m.ell((.8, 0, 0), (3.1, 2.3, 2.3), 'laque', f'pi{d}', pat=lambda f, s, u: [((f < -.45), 'or'), ((np.abs(np.sin(s*8)) < .26) & (u > .2), 'corde')])
            m.taper((2.6, d*1.1, .2), (7.4, d*(.3+ou), .2), 1.4, .5, 'laque', f'pi{d}', n=8, bend=(0, d*1.2, 0), mats=lambda t: 'or' if t > .82 else 'laque'); m.taper((2.6, -d*1.1, -.2), (6.8, -d*(.2+ou*.7), -.2), 1.15, .45, 'noir', f'pj{d}', n=7, bend=(0, -d*.9, 0))
    # kabuto
    with m.push((5.4, 0, z+3.4-(.8 if sl else 0)+b*.4), ('s', (6 if sl else -16)-q*6), ('u', P['sway']*8)):
        H = m.ell((0, 0, 0), (3.9, 4.5, 3.5), 'visage', 'head'); m.ell((-.9, 0, 2.5), (4.4, 5.0, 3.4), 'laque', 'casque', pat=lambda f, s, u: [((u < -.12), 'or'), ((np.abs(np.sin(np.arctan2(s, f)*4)) < .16) & (u < .85), 'or'), ((u > .92), 'or')])
        for k in range(9):
            a = pi*(.36+1.28*k/8)
            for r in (0, 1): m.taper((cos(a)*(4.0+r*.9)-.5, sin(a)*(4.5+r*.9), 1.0-r*1.3), (cos(a)*(5.4+r*.9)-.5, sin(a)*(6.0+r*.9), -.6-r*1.4), 1.0, .9, 'noir' if r else 'laque', f'sh{r}', n=4, mats=lambda t, r=r: 'or' if t > .8 else ('noir' if r else 'laque'))
        for d in S2: m.taper((3.2, d*.8, 3.6), (-.2, d*5.6, 11.6), 1.1, .45, 'or', 'corne', n=14, bend=(1.2, d*1.9, -1.0))
        m.ell((3.5, 0, 3.4), (.8, 1.3, 1.2), 'or', 'corne')
        m.ell((2.4, 0, -1.7), (2.2, 3.0, 1.6), 'noir', 'menpo', pat=lambda f, s, u: [((np.abs(u-.1) < .16) & (f > .3) & (np.abs(np.sin(s*7)) > .45), 'os')])
    k = 'closed' if P['eye'] == 'closed' else 'glow'
    for d in S2: m.decal(H, (.84, d*.44, .06), k, 'oeil' if k == 'glow' else None)


def paillette(m, P):
    """chinchilla qui se roule dans la poudre de gemmes."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; bob = abs(sin(w))*1.8*P['walk']; q = P['air']; lo = -1.6 if sl else 0
    # queue touffue
    sw = P['sway']*1.8+sin(w)*1.4*P['walk']; T = [(-5.6, 0, 4.0+bob), (-9.4, sw*.4, 5.4+bob+q*1.6), (-10.6, sw*.9, 9.4+bob+q*2.4), (-8.8, sw*1.2, 12.6+bob+q*2.4)] if not sl else [(-5.4, 1, 2.8), (-6.6, 5.4, 2.8), (-2.8, 8.0, 2.8), (1.6, 7.8, 2.6)]
    for k, (A, B_, r0, r1) in enumerate(zip(T, T[1:], (1.6, 2.4, 2.9), (2.4, 2.9, 2.1))): m.taper(A, B_, r0, r1, 'fonce' if k else 'fur', 'tail', n=7)
    Q = m.ell(T[2], 3.0, 'fonce', 'tail')
    with m.push((0, 0, bob+lo), ('f', sin(w)*4*P['walk'])):
        B = m.ell((-1.4, 0, 6.2+b*.25), (6.0, 6.3, 5.8+b*.35), 'fur', 'body', pat=lambda f, s, u: [((f > .22) & (np.abs(s) < .66), 'blanc')])
        with m.push((1.2, 0, 13.0+b*.6-(1.4 if sl else 0)), ('f', P['sway']*5), ('s', (4 if sl else 0)-q*6)):
            H = m.ell((0, 0, 0), (6.6, 7.6, 6.2), 'fur', 'head', pat=lambda f, s, u: [((f > .2) & (u < -.24), 'blanc')])
            for d in S2:
                with m.push((-1.0, d*5.0, 4.6), ('f', -d*(24+P['lag']*9-q*10)), ('u', d*14)): m.ell((0, d*.6, 3.4), (1.6, 4.0, 4.4), 'fur', f'ear{d}', pat=lambda f, s, u: [((f > .1) & (s*s+(u+.05)**2 < .56), 'rose')])
                for k in (0, 1): m.taper((5.4, d*2.8, -1.8-k*.8), (5.4, d*8.0, -1.3-k*1.8), .42, .36, 'blanc', f'mo{d}', n=8)
            m.ell((6.4, 0, -1.2), (.7, 1.0, .7), 'rose2', 'nose')
        for d in S2: m.taper((3.4, d*3.4, 7.2), (5.4, d*1.5, 6.4+q*2.0), 1.25, 1.05, 'fur', f'ar{d}', n=4); m.ell((5.7, d*1.3, 6.3+q*2.0), (.95, 1.0, .9), 'rose2', f'ar{d}')
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.12); m.ell((1.8+sin(a)*2.2*P['walk']+(1.0 if sl else 0), d*3.6, 1.1+max(0, cos(a))*1.8*P['walk']-q*.5), (3.0, 1.7, 1.1), 'rose2', f'ft{d}')
    # paillettes qui scintillent
    ph = int(round(P['ph2']*6)) if P['anim'] != 'sleep' else int(b)
    cols = ('g1', 'g2', 'g3', 'g4')
    for k, (f, s, u) in enumerate(((-.75, .30, .55), (-.85, -.35, .30), (-.60, .75, .20), (-.95, .10, -.05), (-.55, -.75, .10), (-.70, .55, -.35), (-.80, -.40, -.35), (-.35, .85, .45), (-.35, -.88, .40), (-.55, 0, .85))):
        if (k+ph) % 4: m.decal(B, (f, s, u), 'dot', cols[k % 4], part='body')
    for k, (f, s, u) in enumerate(((-.7, .5, .5), (-.6, -.6, .5), (-.9, 0, .2), (.3, .85, .2), (.3, -.85, .3), (-.2, .3, .9), (-.7, .3, -.5), (-.5, -.7, -.4))):
        if (k+ph+1) % 4: m.decal(Q, (f, s, u), 'dot', cols[(k+1) % 4], part='tail')
    for k, (f, s, u) in enumerate(((-.55, .45, .70), (-.80, -.30, .50), (-.85, .35, .05), (-.60, -.70, .20), (-.1, .25, .96), (.45, -.30, .84))):
        if (k+ph+2) % 4: m.decal(H, (f, s, u), 'dot', cols[(k+2) % 4])
    frimousse(m, H, P, s=.48, u=.10, bs=.70, bu=-.20)


# ------------------------------------------------------------------ lot 11
def souche(m, P):
    """vrai blaireau, trapu et bas sur pattes ; ses flancs portent les cernes d'un vieil arbre."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.8*P['walk']; lo = -2.8 if sl else 0; z = 6.9+bob+lo; roll = sin(w)*4*P['walk']
    def cernes(f, s, u):
        r = np.sqrt((f*.98+.12)**2+(u*1.12-.16)**2); k = np.floor(r*4.6+.35).astype(int); c_ = (np.abs(s) > .22) & (r < .80)
        return [(c_ & (r > .70), 'coeur'), (c_ & (k == 0), 'coeur'), (c_ & (k % 2 == 0), 'cerne'), (c_, 'bois'), ((np.sin(s*13+np.sin(f*5)) > .55) & (u > 0), 'ecorce2'), ((u < -.62), 'noir')]
    with m.push((0, 0, 0), ('f', roll)):
        m.ell((-3.0, 0, z+b*.25), (7.6, 6.5, 5.2+b*.35), 'ecorce', 'body', pat=cernes); m.ell((3.6, 0, z+.4), (4.4, 5.3, 4.7), 'ecorce', 'body', pat=lambda f, s, u: [((np.sin(s*12+f*3) > .55) & (u > 0), 'ecorce2'), ((u < -.5), 'noir')])
        for k in range(9): a = pi*(.55+.9*k/8); m.taper((-4.2+cos(a)*5.4, sin(a)*5.4, z-1.6), (-4.8+cos(a)*6.8, sin(a)*6.2, z-4.2+(1.6 if sl else 0)), 1.5, .6, 'ecorce2' if k % 2 else 'ecorce', 'frange', n=5)
        # rejet de feuilles sur l'echine
        sw = P['sway']*1.0+P['lag']*.8; T = (-3.4-sw*.4, sw*.6, z+7.6+q*.6); m.taper((-3.0, 0, z+4.6), T, .7, .5, 'tige', 'pousse', n=6)
        for d in S2: m.ell((T[0]-d*1.3, T[1]+d*2.0, T[2]+.5+q*.8), (2.1, 2.5, .75), 'feuille' if d > 0 else 'feuille2', f'pousse{d}', ('u', -d*32), ('f', d*(16+q*18)))
    m.taper((-10.0, 0, z+.6), (-13.6, P['sway']*1.4-sin(w)*1.0*P['walk'], z-.4+q*3), 1.7, .9, 'blanc', 'tail', n=6)
    with m.push((8.4, 0, z+1.4+b*.4-(1.2 if sl else 0)), ('s', (6 if sl else -6)-q*10+sin(w*2)*3*P['walk']), ('u', P['sway']*8)):
        H = m.ell((0, 0, 0), (4.9, 5.5, 4.4), 'blanc', 'head', pat=lambda f, s, u: [((np.abs(np.abs(s)-.50) < .21) & (u > -.40), 'noir'), ((f < -.55), 'ecorce')])
        m.taper((3.0, 0, -.9), (7.6, 0, -1.9), 2.7, 1.5, 'blanc', 'snout', n=7); m.ell((8.7, 0, -1.5), (1.0, 1.45, 1.0), 'ligne', 'nose')
        for d in S2: m.ell((-1.6, d*4.6, 2.6), (1.2, 1.5, 1.6), 'noir', f'ear{d}', pat=lambda f, s, u: [((u > .35), 'blanc')]); m.taper((.4, d*4.8, -1.6), (-1.4, d*6.6, -2.8), 1.5, .6, 'blanc', f'jaw{d}', n=4)
    for i, (f, d) in enumerate(((4.0, 1), (4.0, -1), (-6.6, 1), (-6.6, -1))):
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.6*P['walk']+((1.6 if f > 0 else -1.2)*q if not sl else 2.2); du = max(0, cos(a))*1.7*P['walk']
        m.taper((f, d*3.9, 4.8+bob+lo*.7), (f+df, d*4.4, 1.7+du), 2.1, 1.75, 'noir', f'l{i}', n=5)
        for k in (-1, 0, 1): m.taper((f+df+1.2, d*4.4+k*1.0, 1.0+du), (f+df+3.6, d*4.4+k*1.35, .5+du), .75, .35, 'griffe', f'l{i}', n=4)
    eyes(m, H, P, f=.78, s=.52, u=.22, kind='eyeB', col='iris')


def ronce(m, P):
    with m.push(scale=(1.06, 1.06, 1.06)): return _ronce(m, P)


def _ronce(m, P):
    """sanglier dont la criniere est un roncier en fleur."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.9*P['walk']; lo = -4.4 if sl else 0; z = 8.6+bob+lo; v = P['sway']*.9+P['lag']*1.2
    soie = lambda k: lambda f, s, u: [((np.sin(np.arctan2(s, u)*11+f*4+k) > .62) & (u > -.4), 'poil2'), ((u < -.55), 'sombre')]
    m.ell((-4.0, 0, z-.6+b*.25), (6.4, 4.9, 4.8+b*.3), 'poil', 'body', pat=soie(0)); m.ell((2.0, 0, z+1.0+b*.2), (5.4, 5.5, 6.1), 'poil', 'body', pat=soie(2))
    m.taper((-10.0, 0, z+1.0), (-12.8, v*1.4, z-1.6+q*4), .7, .5, 'poil', 'tail', n=6, bend=(-.6, 0, .4)); m.ell((-13.0, v*1.5, z-2.2+q*4), (1.0, 1.0, 1.6), 'sombre', 'tail')
    with m.push((7.6, 0, z+.8+b*.4-(.6 if sl else 0)), ('s', (8 if sl else 4)-q*16+sin(w*2)*3*P['walk']), ('u', P['sway']*6)):
        H = m.ell((0, 0, 0), (4.8, 4.8, 4.8), 'poil', 'head', pat=lambda f, s, u: [((np.sin(s*10+f*4) > .7) & (u > .1), 'poil2'), ((f > .2) & (u < -.35), 'joue')])
        m.taper((3.0, 0, -.9), (8.0, 0, -2.4), 2.9, 2.0, 'poil', 'snout', n=8, mats=lambda t: 'poil' if t < .45 else 'joue')
        m.ell((9.2, 0, -2.6), (.9, 2.2, 2.0), 'groin', 'groin', pat=lambda f, s, u: [((np.abs(np.abs(s)-.42) < .17) & (np.abs(u-.05) < .34) & (f > 0), 'sombre')])
        for d in S2:
            m.taper((6.0, d*1.9, -3.2), (6.6, d*4.0, -2.6), 1.0, .95, 'ivoire', f'def{d}', n=4); m.taper((6.6, d*4.0, -2.6), (5.8, d*4.6, 1.4), .95, .35, 'ivoire', f'def{d}', n=7, bend=(.5, d*.6, 0))
            m.taper((-1.4, d*3.4, 3.2), (-2.4-P['lag'], d*6.0, 6.4), 1.8, .5, 'poil', f'ear{d}', n=7); m.taper((-.7, d*3.6, 3.4), (-1.6-P['lag'], d*5.4, 5.4), .9, .4, 'joue', f'ear{d}', n=4)
    # roncier : tiges arquees, epines, feuilles, fleurs et mures
    ech = [(5.4, 5.4), (3.2, 7.0), (.8, 7.4), (-1.6, 6.8), (-4.0, 5.0), (-6.4, 4.2), (-8.6, 3.2)]
    for k, (f, h) in enumerate(ech):
        for j, d in enumerate((1, -1, 0)):
            if d == 0 and k % 2: continue
            L = 5.2-k*.42-(1.0 if sl else 0); A = (f, d*1.0, z+h-1.0); B = (f-2.2-v*.7-abs(d)*.2, d*(3.0+(k % 2)*.8)+v*.4, z+h+L*(.62 if d else 1.0)+q*1.0)
            m.taper(A, B, .95, .55, 'tige' if (k+j) % 2 else 'tige2', 'roncier', n=9, bend=(.5, d*.3, 1.4))
            for t, e in ((.35, 1), (.62, -1), (.88, 1)):
                p = tuple(A[n]+(B[n]-A[n])*t+(.5, d*.3, 1.4)[n]*4*t*(1-t) for n in range(3)); m.taper(p, (p[0]+e*1.2, p[1]+(d or e)*.6, p[2]+1.0), .5, .3, 'epine', 'roncier', n=3)
            if (k*3+j) % 4 == 0:
                for n in range(5): a = 2*pi*n/5; m.ell((B[0]+cos(a)*.9, B[1]+sin(a)*1.15, B[2]+.2+cos(a)*.5), .95, 'fleur', f'fl{k}{j}')
                m.ell((B[0]+.1, B[1], B[2]+.9), .75, 'or', f'fl{k}{j}')
            elif (k*3+j) % 4 == 2:
                for n in range(4): a = 2*pi*n/4; m.ell((B[0]+cos(a)*.6, B[1]+sin(a)*.7, B[2]-.2+(n % 2)*.7), .85, 'mure', f'mu{k}{j}')
            else: m.taper(B, (B[0]-1.8, B[1]+d*1.4, B[2]-.4), 1.15, .5, 'feuille', 'roncier', n=4)
    for i, (f, d) in enumerate(((3.6, 1), (3.6, -1), (-6.6, 1), (-6.6, -1))):
        if sl: m.ell((f+2.4, d*4.0, 1.3), (2.6, 1.5, 1.3), 'sombre', f'l{i}'); continue
        leg(m, f, d*3.1, 6.4+bob, 1.8, 'sombre', P, (0, .5, .5, 0)[i], f'l{i}', 'sabot', amp=2.9, lift=2.0, fr=1.6)
    eyes(m, H, P, f=.70, s=.62, u=.36, kind='fierce', col='oeil')


# ------------------------------------------------------------------ lot 12
def pattes4(m, P, pts, top, r, mat, foot, amp=2.6, lift=1.9, fr=None):
    for i, (f, d) in enumerate(pts): leg(m, f, d, top, r, mat, P, (0, .5, .5, 0)[i], f'l{i}', foot, amp=amp, lift=lift, fr=fr)


def volute(m, P):
    """ecureuil dont la queue s'enroule comme une jeune fougere."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.4*P['walk']; lo = -1.6 if sl else 0; z = 6.0+bob+lo
    m.ell((-1.2, 0, z+b*.2), (4.7, 4.6, 5.0+b*.3), 'fur', 'body', pat=lambda f, s, u: [((f > .25) & (np.abs(s) < .62), 'creme')])
    N = 40; serre = b*.10-q*.35+P['lag']*.12; lat = P['sway']*1.2+sin(w)*1.0*P['walk']
    C_ = (-8.2, 0, 11.6+bob+q*1.2) if not sl else (-6.6, 0, 8.0)
    for i in range(N):
        t = i/(N-1); a = -.42*pi-t*(2.75+serre)*pi; r = (6.6 if not sl else 5.4)*(1-.78*t**.8); th = 2.0+1.0*sin(pi*min(1, t*1.6)/2)-1.7*t; ca, sa = cos(a), sin(a)
        m.ell((C_[0]+ca*r, lat*t, C_[2]+sa*r), (max(.9, th), max(1.0, th*1.05), max(.9, th)), 'queue', f'tail{int(t*2.99)}', pat=(lambda ca, sa: lambda f, s, u: [((f*ca+u*sa) > .42, 'clair'), ((f*ca+u*sa) < -.5, 'fonce')])(ca, sa))
    m.taper((-4.2, 0, z-2.6), (C_[0]+cos(-.42*pi)*6.2, 0, C_[2]+sin(-.42*pi)*(6.6 if not sl else 5.4)), 1.7, 2.0, 'queue', 'tail0', n=5)
    with m.push((1.8, 0, 12.4+bob+b*.6+lo*1.6), ('f', P['sway']*5), ('s', (4 if sl else 0)-q*6)):
        H = m.ell((0, 0, 0), (6.2, 6.9, 5.8), 'fur', 'head', pat=lambda f, s, u: [((f > .3) & (u < -.22), 'creme')])
        for d in S2:
            m.taper((-.8, d*4.2, 3.8), (-1.6-P['lag'], d*5.6, 8.4), 2.0, .7, 'fur', f'ear{d}', n=7); m.taper((-1.4-P['lag'], d*5.5, 7.8), (-2.4-P['lag']*1.4, d*6.2, 11.4), .9, .35, 'fonce', f'ear{d}', n=6); m.ell((.6, d*4.7, 5.2), (.8, 1.0, 1.5), 'rose', f'ear{d}')
        m.ell((6.0, 0, -.9), (.8, 1.1, .75), 'ligne', 'nose')
    for d in S2: m.taper((2.4, d*3.2, z+1.2), (4.6, d*1.5, z-.2+q*3.0), 1.25, 1.05, 'fur', f'ar{d}', n=5)
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.16); m.ell((1.2+sin(a)*2.4*P['walk']+(1.2 if sl else 0), d*3.2, 1.2+max(0, cos(a))*1.9*P['walk']-q*.5), (3.0, 1.7, 1.2), 'fonce', f'ft{d}')
    frimousse(m, H, P, s=.48, u=.10, bs=.70, bu=-.20)


def giboulee(m, P):
    """paon : une averse et un arc-en-ciel dans la traine, qui s'ouvre quand il est content."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -4.6 if sl else 0; z = 8.8+bob+lo; o = min(1, q*1.5); cols = ('v1', 'v2', 'v3', 'v4', 'v5', 'v6')
    n = 13
    for k in range(n):
        x = 2*k/(n-1)-1; a = x*1.52; L = 15.6-(k % 2)*3.4
        F = (-17.0+abs(x)*3.4+(k % 2)*3.6, x*5.0+P['sway']*1.0*(1-abs(x)*.3)-sin(w)*1.6*P['walk'], 3.2+(1-abs(x))*1.8+bob*.5-(1.2 if sl else 0)); O = (-6.0+abs(x)*.8, sin(a)*L, z+1.0+cos(a)*L)
        E = tuple(F[i]+(O[i]-F[i])*o for i in range(3)); A = (-4.4, x*2.0, z+.6)
        m.taper(A, E, .95, .7, 'plume' if k % 2 else 'plume2', 'traine', n=20, bend=(0, 0, 1.0*(1-o)))
        c1 = cols[min(5, int(abs(x)*5.99))] if k % 2 == 0 else cols[min(5, int((1-abs(x))*5.99))]
        m.ell(E, (1.3+.5*(1-o), 1.9, 1.4+.9*o), c1, f'oc{k%2}', pat=lambda f, s, u: [((s*s+(u if o > .5 else f)**2 < .26), 'goutte')])
    m.ell((-1.2, 0, z+b*.2), (5.2, 3.9, 4.2+b*.25), 'bleu', 'body', ('s', 14), pat=lambda f, s, u: [((np.sin(f*9)*np.sin(np.arctan2(s, u)*5) > .45) & (f < .4), 'plume')])
    for d in S2: m.ell((-2.2, d*3.4, z+.6), (4.2, 1.1, 2.6), 'aile', f'wing{d}', ('s', 12), ('f', d*q*30), pat=lambda f, s, u: [((np.sin(f*14) > .3), 'aile2')])
    kf = 0 if not sl else -2.4; hz = z+11.4+b*.5 if not sl else z+4.6
    m.taper((2.6, 0, z+1.6), (5.0+kf, P['sway']*.3, hz-1.0), 2.5, 1.35, 'bleu', 'neck', n=12, bend=(1.6, 0, -.6))
    with m.push((5.6+kf, P['sway']*.4, hz), ('s', 16 if sl else sin(w*2)*8*P['walk'])):
        H = m.ell((0, 0, 0), (2.9, 2.8, 2.7), 'bleu', 'head', pat=lambda f, s, u: [((np.abs(u-.1) < .34) & (np.abs(s) > .55), 'blanc')]); m.taper((2.4, 0, -.3), (5.2, 0, -1.2), 1.1, .45, 'bec', 'beak', n=5)
        for k in range(5): y = (k-2)*1.15; T = (-1.6-P['lag']*.6, y*1.5+P['sway']*.4, 6.4-abs(k-2)*.7); m.taper((-.2, y*.35, 2.2), T, .45, .4, 'bleu', 'aigrette', n=8); m.ell(T, (.8, .85, .95), cols[k], 'aigrette')
    if not sl:
        for i, d in enumerate(S2):
            a = 2*pi*(P['ph']+i*.5); df = sin(a)*2.6*P['walk']; du = max(0, cos(a))*2.4*P['walk']-q*.8; m.taper((-.4, d*1.7, z-3.0), (df-.2, d*2.0, 1.2+du), .8, .7, 'patte', f'ft{d}', n=6)
            for t in (-1, 0, 1): m.taper((df-.2, d*2.0, .9+du), (2.6+df, d*2.0+t*1.4, .6+du), .6, .4, 'patte', f'ft{d}', n=4)
    eyes(m, H, P, f=.70, s=.70, u=.10, kind='eyeB', col='iris')


def ombrelle(m, P):
    """meduse qui derive dans l'air ; ses bras froufroutent."""
    b = P['br']; sl = P['sleep']; w2 = P['ph2']*2*pi*(2 if P['anim'] == 'hop' else 1); p = .5+.5*sin(w2) if not sl else b*.5; q = P['air']; z = (12.6+p*1.6+q*.6) if not sl else 6.2+b*.4; R = 7.2-p*.8; h = 5.6+p*.9; incl = 9*P['walk']
    with m.push((0, 0, z), ('s', incl), ('f', P['sway']*3)):
        H = m.ell((0, 0, 0), (R, R+.3, h), 'cloche', 'head', pat=lambda f, s, u: [((np.abs(np.sin(np.arctan2(s, f)*4)) < .20) & (u > .28) & (u < .90), 'nerv'), ((u > .62) & (np.sqrt((np.abs(f)-.2)**2+(np.abs(s)-.2)**2) < .13), 'coeur')])
        for k in range(16): a = 2*pi*k/16; m.ell((cos(a)*(R-.5), sin(a)*(R-.2), -2.0-p*.7-(k % 2)*.4), (1.75, 1.75, 1.4), 'ourlet' if k % 2 else 'cloche2', 'bord')
        g = 1 if not sl else .32
        for k in range(10):
            a = 2*pi*(k+.5)/10; wv = sin(w2+k*1.3); L = (8.2+(k % 2)*1.6)*g; A = (cos(a)*(R-1.2), sin(a)*(R-1.0), -2.4); B = (cos(a)*(R-1.0+(1-g)*4.5)-P['walk']*3.0+wv*.8, sin(a)*(R-.8+(1-g)*4.5)+wv*.9, -2.4-L)
            m.taper(A, B, .6, .4, 'fil', 'fils', n=13, bend=(cos(a)*1.0+wv*.7, sin(a)*1.0-wv*.7, 0), mats=lambda t: 'lueur' if t > .90 else 'fil')
        for k in range(4):
            a = 2*pi*(k+.5)/4; wv = sin(w2+k*1.7+1); L = 7.6*g
            for n in range(9): t = n/8; r = 1.9-1.1*t; m.ell((cos(a)*(2.2+.8*sin(t*9+w2))-P['walk']*2.4*t, sin(a)*(2.2+.8*cos(t*9+w2))+wv*t, -2.2-L*t), (r, r, 1.0), 'bras' if n % 2 else 'bras2', 'bras')
    frimousse(m, H, P, f=.84, s=.42, u=-.02, bs=.62, bu=-.26)


def houle(m, P):
    with m.push(scale=(1.08, 1.08, 1.08)): return _houle(m, P)


def _houle(m, P):
    """requin-marteau qui nage a ras du sol."""
    b = P['br']; sl = P['sleep']; w2 = P['ph2']*2*pi*(2 if P['anim'] == 'hop' else 1); A = 1.1+1.5*P['walk']+1.4*P['air'] if not sl else .5; z = (6.6+sin(w2)*.5+b*.2) if not sl else 3.8+b*.3
    lat = lambda t: A*sin(w2-t*3.6)*(.25+t*1.25)
    def peau(k):
        def pat(f, s, u):
            e = -.26+.16*np.sin(f*5+k*1.4+s*2); return [((u < e), 'ventre'), ((u < e+.17), 'ecume'), ((u > .55) & (np.sin(f*6+k*2)*np.sin(s*7) > .5), 'dos')]
        return pat
    N = 14
    for i in range(N):
        t = i/(N-1); r = (3.0+1.6*sin(pi*min(1, (t+.18)*1.15)))*(1-.0*t) if t < .55 else 4.3*(1-(t-.55)/.45*.82); m.ell((6.4-20.0*t, lat(t), z), (2.4, max(.8, r*.86), max(.9, r)), 'peau', 'body', pat=peau(i))
    T = (-14.2, lat(1.0), z); g = lat(1.18)-lat(1.0)
    m.tri(T, (T[0]-6.4, T[1]+g*2.2, z+7.6), (T[0]-3.0, T[1]+g*1.2, z+.6), .7, 'peau', 'caud'); m.tri(T, (T[0]-4.4, T[1]+g*1.8, z-4.2 if not sl else z-2.4), (T[0]-3.0, T[1]+g*1.2, z+.2), .7, 'peau', 'caud')
    y = lat(.38); m.tri((1.4, lat(.25), z+3.4), (-4.6, lat(.5), z+9.8), (-4.8, lat(.55), z+3.0), .85, 'peau', 'dors'); m.taper((-9.4, lat(.78), z+2.2), (-11.2, lat(.86), z+4.2), .9, .35, 'peau', 'dors2', n=4)
    for d in S2:
        fl = sin(w2+1)*.9-P['air']*2.5; m.tri((2.4, d*2.6, z-1.0), (-4.4, d*9.8, z-1.6+fl), (-2.2, d*2.6, z-1.2), .75, 'peau', f'nag{d}'); m.taper((-8.6, d*1.6+lat(.75), z-1.2), (-10.8, d*3.8+lat(.85), z-2.0), .8, .35, 'peau', f'pel{d}', n=4)
        for k in range(3): m.taper((3.6-k*1.3, d*(3.6+.1*k), z+.8), (3.2-k*1.3, d*(3.75+.1*k), z-1.6), .42, .42, 'dos', 'body', n=4)
    with m.push((8.6, 0, z+.2), ('u', -A*sin(w2)*4), ('s', -P['air']*8)):
        H = m.ell((0, 0, 0), (3.2, 3.6, 2.5), 'peau', 'head', pat=lambda f, s, u: [(u < -.3, 'ventre')])
        for d in S2:
            m.taper((.6, d*2.0, .2), (1.2, d*7.4, .3), 2.0, 1.55, 'peau', 'head', n=10, pat=lambda f, s, u: [(u < -.4, 'ventre')])
            E = m.ell((1.2, d*8.0, .4), (1.9, 1.5, 1.7), 'peau', 'head', pat=lambda f, s, u: [(u < -.5, 'ventre')]); m.decal(E, (.80, d*.18, .30), 'closed' if P['eye'] == 'closed' else 'fierce', None if P['eye'] == 'closed' else 'oeil')
        o = .5+1.4*P['air']; m.ell((1.6, 0, -1.9-o*.3), (2.0, 2.5, .8+o*.3), 'gueule', 'mach')
        for k in range(6): s = (k-2.5)*.8; m.taper((3.0-abs(s)*.35, s, -1.5), (3.2-abs(s)*.35, s, -2.4), .42, .28, 'dent', 'mach', n=3)


def trompette(m, P):
    """elephanteau encore trop petit pour ses oreilles."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -2.6 if sl else 0; z = 7.0+bob+lo
    m.ell((-2.6, 0, z+b*.25), (6.0, 5.5, 5.2+b*.35), 'fur', 'body', pat=lambda f, s, u: [((u > .42+.16*np.sin(f*6+s*4)), 'terre')])
    sw = P['sway']*2.4+sin(w)*1.6*P['walk']; m.taper((-8.0, 0, z+1.6), (-10.4, sw, z-1.4+q*5), .7, .55, 'fur', 'tail', n=6); m.ell((-10.7, sw*1.1, z-2.0+q*5), (.9, .9, 1.3), 'houppe', 'tail')
    with m.push((3.6, 0, 13.0+bob+b*.6+lo*1.8), ('f', P['sway']*5), ('s', (4 if sl else 0)-q*8)):
        H = m.ell((0, 0, 0), (6.6, 7.2, 6.4), 'fur', 'head', pat=lambda f, s, u: [((u > .60+.14*np.sin(s*7+f*3)), 'terre')])
        bat = P['sway']*12+P['lag']*16+q*24
        for d in S2:
            with m.push((-1.6, d*5.6, 1.2), ('u', d*(28-bat)), ('f', d*(q*18))):
                m.ell((-.4, d*4.6, -.6), (1.2, 5.6, 6.0), 'fur', f'ear{d}', pat=lambda f, s, u: [((f > .05) & (s*s+(u+.04)**2 < .62), 'rose')])
        Tr = [(5.6, 0, -1.8), (8.6, 0, -4.6), (9.8, 0, -7.6), (12.0, 0, -8.0)] if not (q > .2) else [(5.6, 0, -1.8), (9.8, 0, -2.6), (11.6, 0, 1.2), (10.6, 0, 4.8)]
        if sl: Tr = [(5.6, 0, -1.8), (8.4, .6, -3.8), (9.6, 2.4, -5.4), (8.6, 4.4, -5.8)]
        sv = P['sway']*1.2+sin(w)*1.0*P['walk']; Tr = [(x, y+sv*i/3, u) for i, (x, y, u) in enumerate(Tr)]
        for A_, B_, r0, r1 in zip(Tr, Tr[1:], (2.5, 2.0, 1.6), (2.0, 1.6, 1.35)): m.taper(A_, B_, r0, r1, 'fur', 'trompe', n=8)
        m.ell(Tr[-1], (1.0, 1.2, 1.2), 'rose', 'trompe')
        for k in range(5): m.taper((-.4-(k % 2)*1.2, (k-2)*.8, 5.4), (-1.0-(k % 2)*2.0, (k-2)*1.9+P['sway']*.6, 9.6-(k % 2)*1.4-abs(k-2)*.6), .95, .4, 'houppe', 'tuft', n=6)
    for i, (f, d) in enumerate(((1.8, 1), (1.8, -1), (-6.0, 1), (-6.0, -1))):
        if sl: m.ell((f+(3.4 if f > 0 else 1.0), d*4.0, 1.5), (2.4, 2.0, 1.5), 'fur', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.0*P['walk']+(1.8 if f > 0 else -1.0)*q; du = max(0, cos(a))*1.6*P['walk']+(2.0*q if f > 0 else 0)
        m.taper((f, d*3.2, 5.4+bob), (f+df, d*3.3, 1.9+du), 2.3, 2.2, 'fur', f'l{i}', n=5)
        for k in (-1, 0, 1): m.ell((f+df+1.9, d*3.3+k*1.2, .8+du), (.6, .65, .7), 'ongle', f'l{i}')
    frimousse(m, H, P, f=.82, s=.52, u=.16, bs=.74, bu=-.12)


def relief(m, P):
    with m.push(scale=(1.08, 1.08, 1.08)): return _relief(m, P)


def _relief(m, P):
    """lynx dont le pelage suit les courbes de niveau de la montagne."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.9*P['walk']; z = 9.0+bob
    def niv(k, bas=-.52):
        def pat(f, s, u):
            h = 1.5*np.exp(-((f-.3)**2+(u-.35)**2)*2.2)+1.25*np.exp(-((f+.55)**2+(u-.1)**2)*3.2)+.18*np.sin(s*4+k); x = (h*2.5+k*.3+.1) % 1
            return [((u < bas), 'creme'), ((x < .36), 'courbe'), ((h > 1.15), 'sommet')]
        return pat
    def queue(A, B, bd=(0, 0, 0)): m.taper(A, B, 1.8, 1.7, 'fauve', 'tail', n=8, bend=bd, mats=lambda t: 'noir' if t > .66 else 'fauve')
    if sl:
        m.ell((-1.0, 0, 4.4+b*.4), (7.4, 6.0, 4.6+b*.4), 'fauve', 'body', pat=niv(0)); queue((-7.4, -1.6, 2.6), (-4.6, 5.8, 2.2), (-2.2, 1.6, 0))
        with m.push((5.6, -.6, 5.4+b*.2), ('s', 8)): H = lynxhead(m, 0)
        for d in S2: m.ell((7.6, d*3.6, 1.4), (2.6, 1.8, 1.4), 'fauve', f'p{d}')
    else:
        m.ell((-3.0, 0, z+b*.2), (6.8, 4.4, 4.5+b*.3), 'fauve', 'body', pat=niv(0)); m.ell((2.8, 0, z+.6), (4.2, 4.6, 5.0), 'fauve', 'body', pat=niv(1, -.6))
        sw = P['sway']*2.0-sin(w)*1.6*P['walk']; queue_souple(m, (-7.6, 0, z+1.6), (-10.4, sw*.2, z+1.6), (-11.6, .4+sw*.5, z+3.4+q*.6), (-10.8, 1.0+sw*.9, z+6.0+q), lambda t: 2.3-.6*t, lambda t: 'noir' if t > .66 else 'fauve', n=14, fondu=.34)
        with m.push((6.8, 0, 14.2+bob+b*.5), ('s', -4-q*8+sin(w*2)*3*P['walk'])): H = lynxhead(m, P['lag'])
        for i, (f, d) in enumerate(((3.4, 1), (3.4, -1), (-7.0, 1), (-7.0, -1))): leg(m, f, d*2.9, 7.0+bob, 1.9, 'fauve', P, (0, .5, .5, 0)[i], f'l{i}', 'creme', amp=3.0, lift=2.0, fr=2.2)
    eyes(m, H, P, f=.78, s=.54, u=.18, kind='fierce', col='iris')


def lynxhead(m, lag):
    H = m.ell((0, 0, 0), (4.9, 5.7, 4.7), 'fauve', 'head', pat=lambda f, s, u: [((f > .3) & (u < -.24), 'creme'), ((np.abs(np.abs(s)-.24) < .07) & (u > .42), 'courbe'), ((np.abs(s) < .06) & (u > .5), 'courbe')])
    for d in S2:
        m.ell((4.0, d*1.4, -1.7), (1.8, 1.9, 1.5), 'creme', 'muz')
        m.taper((-.8, d*3.6, 3.0), (-1.2-lag*.6, d*5.0, 7.4), 2.1, .7, 'fauve', f'ear{d}', n=7); m.taper((-1.2-lag*.6, d*5.0, 7.2), (-1.8-lag*1.4, d*5.9, 11.8), .75, .35, 'noir', f'ear{d}', n=8); m.taper((.2, d*3.8, 3.4), (-.3-lag*.5, d*4.7, 6.2), 1.1, .5, 'creme', f'ear{d}', n=5)
        m.taper((-.2, d*4.4, -1.2), (-1.0, d*7.4, -5.0), 2.2, .5, 'creme', f'jaw{d}', n=7, mats=lambda t: 'noir' if t > .72 else 'creme')
    m.ell((5.5, 0, -.7), (.9, 1.3, .8), 'nez', 'nose'); return H


def pelote(m, P):
    """lagopede tout rond, des chaussons de plumes aux pattes."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.3*P['walk']; lean = sin(w)*11*P['walk']; lo = -2.0 if sl else 0
    with m.push((0, 0, bob+lo), ('f', lean)):
        H = m.ell((0, 0, 8.4+b*.3), (7.3, 7.9, 7.0+b*.4), 'fur', 'body', pat=lambda f, s, u: [((f < .1) & (np.sin(f*11+s*3)*np.sin(np.arctan2(s, u+.2)*6) > .72) & (u > -.4), 'brun'), ((u < -.62), 'ombre')])
        for k in (-1, 0, 1): m.taper((-6.0, k*1.4, 6.6), (-10.2, k*2.6+P['sway']*.6, 7.6+q*1.6), 1.6, .9, 'fur', 'tail', n=6, mats=lambda t: 'noir' if t > .62 else 'fur')
        for d in S2:
            with m.push((-.6, d*6.6, 10.0), ('f', d*(P['flap']*105 if P['anim'] == 'hop' else 4+P['sway']*5)), ('s', 12)): m.ell((-.8, d*.7, -2.4), (3.9, 1.4, 3.2), 'fur', f'wing{d}', pat=lambda f, s, u: [((f < -.25) & (u < .1), 'ombre')])
        m.taper((6.8, 0, 8.4+b*.3), (8.8, 0, 7.5+b*.3), 1.25, .6, 'bec', 'beak', n=4)
        for k in range(3): m.taper((-.4, (k-1)*.9, 14.8), (-1.4, (k-1)*2.2+P['sway']*.5, 17.4-abs(k-1)*.7), .9, .4, 'fur', 'tuft', n=5)
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); m.ell((1.6+sin(a)*2.0*P['walk'], d*3.3, 1.5+max(0, cos(a))*2.0*P['walk']-q*.9), (3.0, 2.3, 1.5), 'chausson', f'ft{d}')
    for d in S2: m.decal(H, (.72, d*.44, .52), 'dot2', 'rouge')
    frimousse(m, H, P, f=.82, s=.44, u=.20, bf=.80, bs=.60, bu=-.10)


def hargne(m, P):
    """glouton : petit, trapu, et personne ne lui prend sa place."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.1*P['walk']; lo = -3.0 if sl else 0; z = 7.6+bob+lo; gro = (b > .5 or q > .2 or P['walk']) and not sl
    bande = lambda k: lambda f, s, u: [((u > .72+.10*np.sin(f*7+s*5)), 'neige'), ((np.abs(u-.02-.16*np.sin(f*2.2+k)) < .19) & (np.abs(s) > .35), 'miel'), ((np.sin(np.arctan2(s, u)*13+f*3) > .72), 'poil2')]
    m.ell((-3.4, 0, z+.6+b*.25), (6.8, 5.3, 5.0+b*.35), 'poil', 'body', pat=bande(0)); m.ell((2.6, 0, z), (4.6, 5.0, 4.8), 'poil', 'body', pat=bande(1.6))
    for k in range(8): a = pi*(.6+.8*k/7); m.taper((-3.4+cos(a)*5.2, sin(a)*4.6, z-1.4), (-4.2+cos(a)*6.8, sin(a)*5.4, z-4.4+(1.6 if sl else 0)), 1.4, .5, 'poil', 'frange', n=5)
    sw = P['sway']*1.8-sin(w)*1.8*P['walk']
    for k in (-1, 0, 1): m.taper((-9.0, k*.8, z+1.6), (-16.0+abs(k)*1.4, sw+k*2.0, z+.6+q*3-(1.0 if sl else 0)), 2.2, .8, 'poil' if k else 'poil2', 'tail', n=9, bend=(0, 0, 1.4))
    with m.push((7.6, 0, z+1.8+b*.4-(1.0 if sl else 0)), ('s', (8 if sl else -14)-q*6+sin(w*2)*3*P['walk']), ('u', P['sway']*7)):
        H = m.ell((0, 0, 0), (4.8, 5.6, 4.5), 'poil', 'head', pat=lambda f, s, u: [((u > .30-.1*np.abs(s)) & (u < .66) & (np.abs(s) > .12) & (f > -.3), 'miel'), ((f > .5) & (u < -.1), 'sombre')])
        for d in S2: m.ell((-1.2, d*4.8, 2.8), (1.4, 1.6, 1.6), 'poil', f'ear{d}', pat=lambda f, s, u: [((f > .2) & (s*s+u*u < .45), 'miel')]); m.taper((0, d*5.0, -1.0), (-1.8, d*7.0, -3.0), 1.7, .5, 'poil2', f'jaw{d}', n=4)
        m.ell((4.4, 0, -.6), (2.6, 2.9, 1.7), 'sombre', 'muf'); m.ell((6.8, 0, .1), (.9, 1.4, .9), 'ligne', 'nose')
        o = 1.5 if gro else .2
        with m.push((2.8, 0, -1.9), ('s', o*9)): m.ell((1.8, 0, -.5), (2.6, 2.4, .9), 'sombre', 'mach')
        if gro:
            m.ell((4.4, 0, -2.4), (2.0, 2.1, .9), 'gueule', 'gueule')
            for d in S2: m.taper((5.8, d*1.5, -1.6), (6.0, d*1.6, -3.5), .6, .3, 'dent', 'dent', n=4); m.taper((5.0, d*1.2, -3.8), (5.2, d*1.3, -2.6), .5, .3, 'dent', 'dent2', n=3)
    for i, (f, d) in enumerate(((3.6, 1), (3.6, -1), (-6.6, 1), (-6.6, -1))):
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*3.0*P['walk']+(2.4 if sl else (1.8 if f > 0 else -1.4)*q); du = max(0, cos(a))*2.0*P['walk']
        m.taper((f, d*3.6, 5.4+bob+lo*.7), (f+df, d*4.2, 1.8+du), 2.2, 1.9, 'sombre', f'l{i}', n=5)
        for k in (-1, 0, 1): m.taper((f+df+1.4, d*4.2+k*1.1, 1.1+du), (f+df+4.0, d*4.2+k*1.5, .5+du), .75, .3, 'griffe', f'l{i}', n=5)
    Q = dict(P); Q['eye'] = 'closed' if P['eye'] == 'closed' else 'open'; eyes(m, H, Q, f=.80, s=.50, u=.14, kind='fierce', col='iris')


def panache(m, P):
    with m.push(scale=(1.06, 1.06, 1.06)): return _panache(m, P)


def _panache(m, P):
    """lion de basalte ; sa criniere est un panache de fumee."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.9*P['walk']; z = 9.6+bob; w2 = P['ph2']*2*pi if not sl else b*pi
    fiss = lambda k: lambda f, s, u: [((np.abs(np.sin(f*5+k+np.sin(np.arctan2(s, u)*3)*1.6)) < .10) & (u > -.5), 'braise'), ((np.abs(np.sin(f*5+k+np.sin(np.arctan2(s, u)*3)*1.6)) < .20) & (u > -.5), 'rouge')]
    def criniere(c, k0=1.0):
        cx, cz = c
        for r, (R, rr, mt, back) in enumerate(((5.4, 2.7, 'fum1', -1.4), (7.4, 2.7, 'fum2', -3.4), (8.2, 2.3, 'fum3', -6.0))):
            n = 11-r
            for k in range(n):
                a = 2*pi*(k+.5*(r % 2))/n+.10*sin(w2+k); g = 1+.10*sin(w2+k*1.9+r); up = max(0, sin(a)); m.ell((cx+back-up*.8*r, cos(a)*R*k0, cz+sin(a)*R*.92*k0+up*r*1.2*(1+.3*q)), rr*g, mt, f'crin{r}')
        for k in range(4): m.ell((cx-7.6-k*1.9, sin(w2+k)*1.0+P['sway']*k*.4, cz+7.0*k0+k*(1.4+q*.8)), 2.4-k*.36+.2*sin(w2+k), 'fum3' if k else 'fum2', 'crin3')
    if sl:
        m.ell((-2.0, 0, 4.4+b*.4), (7.6, 5.8, 4.5+b*.4), 'basalte', 'body', pat=fiss(0)); m.taper((-9.0, -1.4, 2.6), (1.4, 7.4, 1.9), 1.1, .9, 'basalte', 'tail', n=14, bend=(-3.0, 3.0, 0)); m.ell((3.0, 7.4, 2.2), 1.9, 'fum2', 'tail'); criniere((5.6, 6.4), .72)
        with m.push((6.6, 0, 6.0+b*.2), ('s', 8)): H = lionhead(m)
        for d in S2: m.ell((9.4, d*3.0, 1.4), (2.8, 1.7, 1.4), 'basalte', f'p{d}')
    else:
        m.ell((-4.0, 0, z-.2+b*.2), (6.2, 3.9, 4.0+b*.3), 'basalte', 'body', pat=fiss(0)); m.ell((2.2, 0, z+.4), (4.6, 4.5, 5.0), 'basalte', 'body', pat=fiss(1.4))
        sw = P['sway']*2.6-sin(w)*2.4*P['walk']; T = (-12.6, 2.4+sw*.9, z+5.6+q*2); queue_souple(m, (-8.0, 0, z+1.0), (-11.8, sw*.1, z+.4), (-13.6, 1.0+sw*.4, z+2.6+q), T, lambda t: 2.0-1.1*min(1, t*2), lambda t: 'basalte', n=18)
        for k in range(3): m.ell((T[0]-.2+k*.3, T[1]+.2+k*.5+sin(w2+k)*.5, T[2]+.9+k*1.4), 1.9-k*.3, 'fum1' if k == 0 else 'fum2' if k == 1 else 'fum3', 'tail')
        criniere((6.4, 14.4+bob+b*.4))
        with m.push((7.6, 0, 14.0+bob+b*.5), ('s', -6-q*8+sin(w*2)*3*P['walk'])): H = lionhead(m)
        for i, (f, d) in enumerate(((3.2, 1), (3.2, -1), (-7.4, 1), (-7.4, -1))): leg(m, f, d*2.7, 7.4+bob, 1.8, 'basalte', P, (0, .5, .5, 0)[i], f'l{i}', 'basalte2', amp=3.2, lift=2.0, fr=2.0)
    k = 'closed' if P['eye'] == 'closed' else 'fierce'
    for d in S2: m.decal(H, (.80, d*.50, .22), k, None if k == 'closed' else 'oeil')


def lionhead(m):
    H = m.ell((0, 0, 0), (4.7, 4.9, 4.6), 'basalte', 'head', pat=lambda f, s, u: [((np.abs(s) < .09) & (u > .25), 'braise'), ((np.abs(s) < .17) & (u > .20), 'rouge')])
    for d in S2: m.ell((3.8, d*1.4, -1.6), (2.0, 1.9, 1.6), 'basalte2', 'muz'); m.ell((-1.0, d*4.2, 3.4), (1.2, 1.7, 1.7), 'basalte', f'ear{d}', pat=lambda f, s, u: [((f > .2) & (s*s+u*u < .45), 'rouge')])
    m.ell((3.2, 0, -3.4), (1.5, 1.9, 1.3), 'fum1', 'barbe'); m.ell((5.4, 0, -.5), (1.0, 1.6, .9), 'ligne', 'nose'); return H


def scorie(m, P):
    """scarabee d'obsidienne : sous ses elytres, il fait encore chaud."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w*2))*.5*P['walk']; lo = -1.8 if sl else 0; z = 5.4+bob+lo; o = min(1, q*1.4); fente = .35*b+.2
    verre = lambda d: lambda f, s, u: [((s*d < -.62) & (u > -.3), 'lave'), ((np.abs(np.sin(s*5+.8)) < .16) & (u > .0), 'reflet'), ((u > .62) & (f > .1) & (f < .55) & (s*d > .1), 'eclat')]
    m.ell((-3.4, 0, z-.2), (6.4, 4.8, 3.2), 'lave', 'body', pat=lambda f, s, u: [((np.sin(f*12) > .4), 'rouge')])
    for d in S2:
        with m.push((2.6, d*(.5+fente*.4), z+1.0), ('u', -d*(o*40+fente*2)), ('f', d*o*24), ('s', -o*9)): m.ell((-6.0, d*2.3, .2), (6.6, 3.3, 4.2+b*.15), 'verre', f'el{d}', pat=verre(d))
        if o > .1:
            v = .5+.5*sin(P['ph2']*20); m.tri((1.0, d*1.4, z+2.4), (-8.0, d*(5+7*o), z+3.0+v*3), (-11.6, d*(1.6+3*o), z+1.2+v*1.2), .35, 'aile', f'ai{d}'); m.taper((1.0, d*1.4, z+2.4), (-8.0, d*(5+7*o), z+3.0+v*3), .5, .4, 'lave', f'ai{d}', n=9)
    m.ell((3.2, 0, z+.6), (3.0, 4.9, 3.6), 'verre', 'pron', pat=lambda f, s, u: [((u > .55) & (f > -.1) & (f < .4) & (s > .05) & (s < .5), 'eclat'), ((f < -.72), 'lave'), ((np.abs(np.abs(s)-.55) < .10) & (np.abs(f) < .4) & (u > .2), 'lave')])
    with m.push((6.4, 0, z-.2+b*.3-(.4 if sl else 0)), ('s', (6 if sl else -6)-q*8)):
        H = m.ell((0, 0, 0), (2.9, 3.6, 2.7), 'verre2', 'head', pat=lambda f, s, u: [((u > .6) & (np.abs(s) < .3), 'eclat')])
        for d in S2:
            m.taper((1.8, d*1.4, -.8), (5.0, d*2.6, -.6), .95, .4, 'verre', f'mand{d}', n=6, bend=(0, d*1.0, 0)); A = (4.4, d*(4.8+P['sway']*.4), 5.0+P['lag']*.8+q); m.taper((1.6, d*1.8, 1.6), A, .85, .75, 'verre2', f'ant{d}', n=11, bend=(.6, d*.8, .4))
            for k in (-1, 0, 1): m.taper(A, (A[0]+2.0, A[1]+d*(.6+k*.7), A[2]+.9+k*.9), .55, .7, 'lave', f'ant{d}', n=4)
    for i in range(3):
        for j, d in enumerate(S2):
            a = 2*pi*(P['ph']+.5*((i+j) % 2)); df = sin(a)*1.8*P['walk']; du = max(0, cos(a))*1.5*P['walk']-q*.6; f0 = 3.6-i*3.6; f1 = 5.4-i*5.0
            kn = (f1*.85+df*.5, d*(7.4-q*.8), 4.4+lo*.7+du*.6); m.taper((f0, d*3.4, z-1.4), kn, 1.05, .9, 'verre2', f'pt{i}{d}', n=6); m.taper(kn, (f1+df, d*(9.0-q*1.8), .6+du), .85, .5, 'verre2', f'pt{i}{d}', n=6, mats=lambda t: 'lave' if t < .22 else 'verre2')
    k = 'closed' if P['eye'] == 'closed' else 'glow'
    for d in S2: m.decal(H, (.76, d*.62, .20), k, None if k == 'closed' else 'oeil')


def filon(m, P):
    """serpent noir veine d'or."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; w2 = P['ph']*2*pi
    def veine(i):
        def pat(f, s, u):
            a = np.arctan2(s, u); x = np.sin(a*1.6+i*.42+np.sin(i*.27+a)*1.3); return [((np.abs(x) < .30) & (u > -.35), 'or'), ((u < -.45), 'ventre'), ((np.sin(a*5+i*1.9) > .72) & (u > 0), 'ecaille')]
        return pat
    pts = []
    if sl:
        for i in range(44): t = i/43; a = t*2.35*2*pi; r = 8.4-4.8*t; pts.append((cos(a)*r-1.0, sin(a)*r, 2.1+t*4.0+b*.2*t, .7+2.2*min(1, t*2.2)))
        hp = (pts[-1][0]+3.0, pts[-1][1]*.6, 8.0+b*.3); hs = 8
    else:
        amp = 6.6+.5*b
        for i in range(34): t = i/33; pts.append((-14.6+17.0*t, amp*sin(t*2.3*pi-w2*1.0+.6)*(1-.45*t)+P['sway']*.6*(1-t), 1.6+1.2*min(1, t*2), .6+2.5*min(1, t*1.9)))
        x0, y0, z0, r0 = pts[-1]; hx = 6.8+P['walk']*1.4; hy = P['sway']*1.0-sin(w2)*.8*P['walk']; hz = 15.6+b*.7-P['walk']*3.0+q*1.6
        for i in range(1, 15): t = i/14; e = t*t*(3-2*t); pts.append((x0+(hx-x0)*t+sin(t*pi)*2.4, y0+(hy-y0)*e, z0+(hz-z0)*t, 3.1-.8*t))
        hp = (hx+1.6, hy, hz+.4); hs = -4-q*10
    for i, (x, y, u, r) in enumerate(pts): m.ell((x, y, max(u, r*.9)), (r*1.05, r, r), 'peau', 'corps' if sl or i < 34 else 'cou', pat=veine(i))
    with m.push(hp, ('s', hs), ('u', P['sway']*8), scale=(1.28, 1.28, 1.28)):
        H = m.ell((0, 0, 0), (3.9, 3.9, 3.0), 'peau', 'head', pat=lambda f, s, u: [((np.abs(np.abs(s)-.30+.3*f) < .07) & (u > .3), 'or'), ((u < -.35), 'ventre')]); m.ell((3.0, 0, -.5), (2.9, 2.5, 1.8), 'peau', 'head', pat=lambda f, s, u: [((np.abs(u+.22) < .10) & (f > -.1), 'ligne'), ((u < -.3), 'ventre')])
        for d in S2: m.taper((1.0, d*2.4, 2.0), (-1.2, d*3.2, 3.4), .85, .4, 'or', f'corne{d}', n=4)
        if P['anim'] == 'hop' or b > .8 or (P['walk'] and sin(w) > .3):
            if not sl: m.taper((5.6, 0, -1.0), (8.2, 0, -1.4), .42, .38, 'langue', 'langue', n=5); [m.taper((8.2, 0, -1.4), (9.6, d*.9, -1.0), .38, .35, 'langue', 'langue', n=3) for d in S2]
    eyes(m, H, P, f=.72, s=.58, u=.30, kind='fierce', col='oeil')


def lueur(m, P):
    """gecko phosphorescent : il s'allume quand il fait nuit."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.5*P['walk']; lo = -1.6 if sl else 0; z = 5.0+bob+lo; sw = sin(w)*2.4*P['walk']+P['sway']*1.8
    bandes = lambda k: lambda f, s, u: [((u < -.42), 'ventre'), ((np.sin(f*6+k) > .55), 'bande')]
    B = m.ell((-3.4, sw*.08, z+b*.3), (6.4, 4.3, 3.7+b*.35), 'peau', 'body', pat=bandes(0))
    T = []
    for i in range(12):
        t = i/11; r = 2.6+1.3*sin(pi*min(1, t*1.5))-2.9*t; p = (-9.0-10.0*t, -sw*1.6*t*t+(5.0*t*t if sl else 1.6*sin(t*3)), z-.4-(z-2.0)*t+q*5*t); T.append(m.ell(p, (1.5, max(.7, r), max(.7, r*.95)), 'bande' if i % 3 == 1 else 'peau', 'tail', pat=lambda f, s, u: [((u < -.5), 'ventre')]))
    with m.push((5.0, -sw*.12, z+3.0+b*.5-(1.4 if sl else 0)), ('s', (4 if sl else -4)-q*10), ('u', -sw*2.2)):
        H = m.ell((0, 0, 0), (6.0, 6.6, 4.9), 'peau', 'head', pat=lambda f, s, u: [((u < -.36), 'ventre'), ((np.abs(u+.33) < .07) & (f > .1), 'sourire')])
        for d in S2: m.ell((2.2, d*4.0, 3.2), (2.5, 2.3, 2.2), 'peau', 'head')
        if (P['anim'] == 'hop' and q > .2): m.ell((5.6, 0, -2.0), (1.3, 1.2, .8), 'langue', 'langue')
    for i, (f, d) in enumerate(((1.6, 1), (1.6, -1), (-6.8, 1), (-6.8, -1))):
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.6*P['walk']+(1.0 if f > 0 else -1.0)*(q*1.6+.4); du = max(0, cos(a))*1.6*P['walk']
        m.taper((f, d*3.4, z-1.0), (f+df+.4, d*7.0, 1.3+du), 1.45, 1.15, 'peau', f'l{i}', n=7, bend=(0, 0, .8))
        for k in range(4): an = (k-1.5)*.55; m.ell((f+df+.6+cos(an)*2.1, d*(7.6+0*k)+sin(an)*2.3, .75+du), (.95, .9, .65), 'doigt', f'l{i}')
    ph = int(round(P['ph2']*6)) if not sl else int(b)
    for k, (f, s, u) in enumerate(((.3, .5, .8), (.2, -.55, .8), (-.35, .15, .93), (-.6, -.55, .55), (-.7, .55, .45), (0, .8, .55), (.05, -.85, .5))): m.decal(B, (f, s, u), 'dot2' if (k+ph) % 3 else 'dot', 'lumi', part='body')
    for k, (f, s, u) in enumerate(((-.4, .5, .75), (-.45, -.45, .75), (-.1, 0, .99), (-.75, .1, .6))): m.decal(H, (f, s, u), 'dot2' if (k+ph) % 3 else 'dot', 'lumi')
    for k in (2, 5, 8): m.decal(T[k], (0, .3*(-1)**k, .95), 'dot2' if (k+ph) % 3 else 'dot', 'lumi', part='tail')
    frimousse(m, H, P, f=.74, s=.58, u=.34, bf=.84, bs=.62, bu=-.12)


# ------------------------------------------------------------------ lot 13
def semis(n):
    """directions bien reparties sur une sphere"""
    g = pi*(3-math.sqrt(5)); return [(cos(g*i)*math.sqrt(1-(1-2*(i+.5)/n)**2), sin(g*i)*math.sqrt(1-(1-2*(i+.5)/n)**2), 1-2*(i+.5)/n) for i in range(n)]


def bogue(m, P):
    """herisson chataigne : tout brun et brillant, la base claire et la petite pointe du fruit."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -.6 if sl else 0; z = 7.1+bob+lo; c0 = (-1.2, 0, z+b*.2); R = (7.0, 7.3, 6.3)
    def coque(f, s, u):
        return [((f < -.52) & (u < .30) & (np.abs(np.sin(s*10+u*4)) < .22), 'hile2'), ((f < -.52) & (u < .30), 'hile'), ((np.abs(np.arctan2(s, u)-.62) < .13) & (f > -.45) & (f < .50), 'eclat'), ((np.abs(np.arctan2(s, u)-.62) < .26) & (f > -.60) & (f < .60), 'clair'), ((np.abs(np.arctan2(s, u)+.95) < .10) & (f > -.40) & (f < .45), 'clair'), ((np.abs(np.arctan2(s, u)) > 1.55), 'sombre')]
    with m.push((0, 0, 0), ('f', sin(w)*5*P['walk'])):
        m.ell(c0, R, 'marron', 'body', pat=coque)
        for i, (f, s, u) in enumerate(semis(60)):
            if f > .16 or u < -.36 or (f < -.55 and u < .34) or (u > .80): continue
            L = 1.17+.04*b+.12*q+.04*(i % 2); m.taper((c0[0]+f*R[0]*.93, s*R[1]*.93, c0[2]+u*R[2]*.93), (c0[0]+f*R[0]*L-1.0, s*R[1]*L, c0[2]+u*R[2]*L), .95, .4, 'marron', 'body', n=5, mats=lambda t: 'clair' if t > .70 else 'marron')
        m.taper((-.6, 0, z+4.8), (-1.4-P['lag']*.4, P['sway']*.5, z+9.4), 3.3, .8, 'marron', 'body', n=9); [m.taper((-1.4-P['lag']*.4, P['sway']*.5, z+9.0), (-1.6-P['lag']*.8+k*.5, P['sway']*.8+k*1.1, z+11.6-abs(k)*.7), .7, .35, 'hile', 'pointe', n=5) for k in (-1, 0, 1)]       # la pointe de la chataigne
        x = 0 if not sl else -1.0
        H = m.ell((3.0+x, 0, z-.7+b*.3), (4.9, 5.9, 4.6), 'creme', 'head'); m.taper((6.4+x, 0, z-1.6+b*.3), (8.6+x, 0, z-1.8+b*.3), 1.6, .8, 'creme', 'snout', n=4); m.ell((9.1+x, 0, z-1.5+b*.3), (.85, 1.05, .8), 'sombre', 'nose')
        for d in S2: m.ell((3.0+x, d*5.4, z+3.6), (1.0, 1.6, 1.6), 'marron', f'ear{d}', pat=lambda f, s, u: [((f > .2) & (s*s+u*u < .5), 'rose')]); m.ell((5.8+x, d*2.4, z-4.2+q*3.0), (1.3, 1.1, 1.2), 'patte', f'm{d}')
    if not sl:
        for i, (f, d) in enumerate(((2.8, 1), (2.8, -1), (-4.0, 1), (-4.0, -1))):
            a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); m.ell((f+sin(a)*1.9*P['walk'], d*3.3, 1.2+max(0, cos(a))*1.4*P['walk']-q*.4), (2.0, 1.5, 1.2), 'patte', f'l{i}')
    frimousse(m, H, P, f=.82, s=.50, u=.12, bf=.76, bs=.70, bu=-.18)


def lavande(m, P):
    """moufette dont la queue est un brin de lavande."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -2.4 if sl else 0; z = 6.4+bob+lo
    raie = lambda f, s, u: [((np.abs(s) < .24) & (u > 0), 'blanc'), ((np.abs(np.abs(s)-.62) < .10) & (u > -.1) & (f < .3), 'blanc')]
    m.ell((-1.8, 0, z+b*.2), (5.8, 4.7, 4.5+b*.3), 'noir', 'body', pat=raie)
    sw = P['sway']*1.8+sin(w)*1.4*P['walk']; T = [(-6.0, 0, z+1.6), (-9.6, sw*.3, z+6.4), (-9.0, sw*.8, z+12.4), (-4.6, sw*1.2, z+15.6+q*.8)] if not sl else [(-6.4, -.6, 3.0), (-7.4, 5.0, 2.6), (-2.4, 8.4, 2.6), (3.6, 7.8, 2.4)]
    n = 24
    for i in range(n):
        t = i/(n-1); u = 1-t; p = tuple(u**3*T[0][k]+3*u*u*t*T[1][k]+3*u*t*t*T[2][k]+t**3*T[3][k] for k in range(3)); r = (1.1+2.5*min(1, t*3.2))*(1-.72*max(0, t-.35)/.65)
        if t < .16: m.ell(p, max(.9, r*.7), 'tige', 'tail'); continue
        for k in range(6): a = 2*pi*(k+.5*(i % 2))/6; m.ell((p[0]+cos(a)*r*.62, p[1]+sin(a)*r*.75, p[2]+(0 if not sl else abs(sin(a))*.4)), .62*r, ('lav1', 'lav2', 'lav3')[(i+k) % 3], f'tail{i%2}')
    with m.push((3.4, 0, 12.2+bob+b*.6+lo*1.9), ('f', P['sway']*5), ('s', (4 if sl else 0)-q*7)):
        H = m.ell((0, 0, 0), (6.0, 7.0, 5.7), 'noir', 'head', pat=lambda f, s, u: [((np.abs(s) < .15+.12*np.clip(u, 0, 1)) & (u > -.1), 'blanc'), ((f > .3) & (u < -.30), 'gris')])
        for d in S2: m.ell((-1.0, d*5.0, 4.2), (1.3, 1.9, 1.9), 'noir', f'ear{d}', pat=lambda f, s, u: [((f > .15) & (s*s+u*u < .5), 'lav1')]); m.taper((-.6, d*5.6, -1.4), (-2.2, d*8.2, -2.8), 1.7, .5, 'blanc', f'jaw{d}', n=5)
        m.taper((4.6, 0, -1.0), (6.6, 0, -1.4), 1.8, 1.1, 'gris', 'snout', n=4); m.ell((7.3, 0, -1.0), (.8, 1.1, .75), 'nez', 'nose')
    for i, (f, d) in enumerate(((1.8, 1), (1.8, -1), (-4.8, 1), (-4.8, -1))):
        if sl: m.ell((f+3.0, d*3.4, 1.2), (2.0, 1.5, 1.2), 'noir', f'l{i}'); continue
        leg(m, f, d*2.6, 4.6+bob, 1.5, 'noir', P, (0, .5, .5, 0)[i], f'l{i}', 'noir', amp=2.1, lift=1.6)
    frimousse(m, H, P, s=.50, u=.12, bs=.72, bu=-.18)


def embrun(m, P):
    """baleineau a bosse qui flotte et souffle une petite pluie."""
    b = P['br']; sl = P['sleep']; w2 = P['ph2']*2*pi*(2 if P['anim'] == 'hop' else 1); q = P['air']; z = (8.4+sin(w2)*.7) if not sl else 5.6+b*.3; tq = sin(w2-1)*(8+10*P['walk']+10*q) if not sl else 0
    ventre = lambda f, s, u: [((u < -.12) & (f > -.45) & (np.abs(np.sin(s*13)) < .22), 'pli'), ((u < -.12) & (f > -.45), 'blanc')]
    with m.push((0, 0, z), ('s', -sin(w2)*3-q*10), ('f', P['sway']*4)):
        H = m.ell((.8, 0, 0), (8.2, 7.2, 5.9+b*.2), 'peau', 'body', pat=ventre)
        for d in S2: m.taper((6.6, d*1.4, 3.4), (7.0, d*2.2, 3.6), .6, .5, 'peau2', 'bosses', n=2)
        with m.push((-5.8, 0, .4), ('s', tq)):
            m.taper((0, 0, 0), (-7.6, 0, 1.0), 4.0, 1.3, 'peau', 'tail', n=10)
            with m.push((-7.8, 0, 1.0), ('s', tq*1.4)):
                for d in S2: m.taper((.4, d*.4, 0), (-4.6, d*5.6, .6), 1.5, .75, 'peau', f'cau{d}', n=9, bend=(.8, 0, .4), mats=lambda t: 'blanc' if t > .82 else 'peau')
        m.taper((-3.4, 0, 5.2), (-5.4, 0, 6.8), 1.3, .6, 'peau', 'dors', n=4)
        fl = sin(w2+.6)*(3.2+2*P['walk'])+q*7.5
        for d in S2: m.taper((2.0, d*5.8, -2.4), (-3.6, d*12.4, -4.6+fl), 1.7, .9, 'peau2', f'nag{d}', n=13, bend=(1.4, d*.4, .8), mats=lambda t: 'blanc' if t > .55 else 'peau2')
        if q > .25 or (P['anim'] == 'idle' and b > .9):
            h = 2.2+4.2*q; m.taper((.4, 0, 5.4), (.2, 0, 5.8+h), .85, .75, 'eau', 'jet', n=8)
            for d in S2: m.taper((.2, 0, 5.8+h), (-.4, d*(2.0+1.6*q), 5.0+h), .85, .6, 'eau', 'jet', n=6, bend=(0, 0, 1.4)); m.taper((.2, 0, 5.8+h), (1.8*d, d*.5, 5.8+h), .7, .5, 'ecume', 'jet', n=4, bend=(0, 0, 1.0))
    for k, (f, s, u) in enumerate(((-.2, .35, .92), (-.45, -.3, .84), (.15, -.45, .88), (-.6, .5, .6), (.45, .1, .88), (-.3, -.75, .58))): m.decal(H, (f, s, u), 'dot2' if k % 2 else 'dot', 'etoile', part='body')
    frimousse(m, H, P, f=.74, s=.62, u=.06, bf=.70, bs=.70, bu=-.20)


def estran(m, P):
    """heron des marees ; le bas de ses plumes garde la couleur de l'eau."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.9*P['walk']; lo = -9.4 if sl else 0; z = 14.8+bob+lo; fl = P['flap'] if P['anim'] == 'hop' else .06*b
    m.ell((-1.6, 0, z+b*.2), (6.0, 3.9, 3.9+b*.2), 'plume', 'body', ('s', 12), pat=lambda f, s, u: [((u < -.30), 'fume'), ((f > .55), 'blanc')])
    for k in (-1, 0, 1): m.taper((-6.4, k*.9, z-1.4), (-10.6, k*1.6+P['sway']*.4, z-3.6), 1.3, .6, 'plume2', 'tail', n=6, mats=lambda t: 'fume2' if t > .7 else 'plume2')
    with m.push((.2, 0, z-9.2)):
        for d in S2: aile_corbeau(m, P, d, b, fl)
    # cou en S, bec long
    if not sl: N = [(3.2, 0, z+1.4), (7.2-P['walk']*.6, 0, z+3.6), (3.4, P['sway']*.4, z+8.6), (5.8+P['walk']*1.2, P['sway']*.7, z+11.6+b*.4)]
    else: N = [(3.2, 0, z+1.0), (5.6, 0, z+3.4), (2.0, 0, z+5.4), (3.6, 0, z+5.8+b*.2)]
    for A, B, r0, r1 in zip(N, N[1:], (1.9, 1.5, 1.25), (1.5, 1.25, 1.35)): m.taper(A, B, r0, r1, 'blanc', 'neck', n=9, pat=lambda f, s, u: [((np.abs(s) < .28) & (f > .3) & (np.sin(u*9) > 0), 'noir')])
    with m.push((N[3][0]+.6, N[3][1], N[3][2]+.6), ('s', 14 if sl else sin(w*2)*9*P['walk']-q*8)):
        H = m.ell((0, 0, 0), (3.2, 2.9, 2.7), 'blanc', 'head', pat=lambda f, s, u: [((u > .15) & (np.abs(s) > .35), 'noir')]); m.taper((2.4, 0, -.2), (10.4, 0, -1.4), 1.2, .45, 'bec', 'beak', n=13)
        for k, L in enumerate((7.4, 6.0)): m.taper((-1.8, 0, 1.6-k*.5), (-1.8-L, P['sway']*.8+(k-.5)*.8, 1.2-k*1.6-P['lag']*1.2+q*1.4), .8, .4, 'noir', 'huppe', n=9, bend=(0, 0, 1.0))
    if not sl:
        for i, d in enumerate(S2):
            a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*4.4*P['walk']; df = sin(a)*3.0*P['walk']; up = 1 if (d > 0 and P['anim'] == 'idle') else 0
            kn = (-1.4+df*.4+up*3.0, d*1.6, 7.6+du*.5+up*1.4); ft = (.2+df-up*2.0, d*1.7, .7+du+up*7.2-q*.6); m.taper((-.6, d*1.5, z-3.2), kn, .95, .85, 'patte', f'l{d}', n=8); m.ell(kn, 1.1, 'patte2', f'l{d}'); m.taper(kn, ft, .8, .75, 'patte', f'l{d}', n=9)
            for t in (-1, 0, 1): m.taper(ft, (ft[0]+2.8*(1-up*.6), ft[1]+t*1.4, ft[2]-.1-up*1.4), .6, .4, 'patte2', f'l{d}', n=4)
    eyes(m, H, P, f=.66, s=.74, u=.10, kind='eyeB', col='iris')


def meche(m, P):
    """veau des hautes terres, la frange dans les yeux."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -2.6 if sl else 0; z = 7.0+bob+lo; v = P['sway']*.8+P['lag']*1.0
    poil = lambda k: lambda f, s, u: [((np.sin(np.arctan2(s, u)*9+f*4+k) > .45), 'poil2')]
    m.ell((-2.4, 0, z+b*.2), (6.2, 5.4, 4.9+b*.3), 'poil', 'body', pat=poil(0))
    for k in range(14):
        a = 2*pi*k/14; m.taper((-2.2+cos(a)*5.2, sin(a)*4.8, z-1.4), (-2.4+cos(a)*6.0-v*.3, sin(a)*5.5, z-5.0+(k % 2)*.9+(1.9 if sl else 0)+q*.6), 1.7, .7, 'poil' if k % 2 else 'poil2', 'frange', n=6)
    m.taper((-8.0, 0, z+1.6), (-10.0, v*1.6, z-1.4+q*4), .8, .65, 'poil2', 'tail', n=5); m.taper((-10.0, v*1.6, z-1.4+q*4), (-10.6, v*2.2, z-4.0+q*5), 1.2, .5, 'poil', 'tail', n=5)
    with m.push((3.8, 0, 12.8+bob+b*.6+lo*1.8), ('f', P['sway']*5), ('s', (4 if sl else 0)-q*7)):
        H = m.ell((0, 0, 0), (6.3, 7.0, 6.0), 'poil', 'head', pat=poil(1))
        m.ell((4.6, 0, -2.6), (3.0, 3.9, 2.4), 'mufle', 'muz', pat=lambda f, s, u: [((np.abs(np.abs(s)-.40) < .11) & (np.abs(u-.22) < .20) & (f > .3), 'ligne')])
        for d in S2:
            m.taper((-.8, d*5.4, 3.0), (-1.4, d*8.6, 4.4), 1.5, 1.1, 'corne', f'corne{d}', n=5); m.taper((-1.4, d*8.6, 4.4), (-1.0, d*9.6, 7.0), 1.1, .5, 'corne', f'corne{d}', n=5, mats=lambda t: 'corne2' if t > .55 else 'corne')
            m.taper((-1.0, d*6.0, .8), (-1.6-v*.3, d*9.8, -.6+q*2.2), 1.8, 1.0, 'poil', f'ear{d}', n=6); m.taper((-1.4, d*8.4, -.2), (-1.8-v*.4, d*10.2, -2.6+q*2.0), 1.1, .45, 'poil2', f'ear{d}', n=5)
        for k in range(9):
            s = (k-4)*1.18; L = 1.2 if abs(k-4) == 2 else 0; m.taper((.2, s*.55, 6.0), (6.2-abs(s)*.28+v*.3, s*1.18+v*.7, 1.0+L*1.1-(1.2 if k == 4 else 0)), 1.35, .65, 'poil3' if k % 2 else 'poil', 'meche', n=11, bend=(1.6, 0, 1.6))
    for i, (f, d) in enumerate(((2.2, 1), (2.2, -1), (-6.0, 1), (-6.0, -1))):
        if sl: m.ell((f+3.0, d*3.8, 1.3), (2.2, 1.6, 1.3), 'poil2', f'l{i}'); continue
        leg(m, f, d*3.1, 5.0+bob, 1.8, 'poil', P, (0, .5, .5, 0)[i], f'l{i}', 'sabot', amp=2.2, lift=1.7)
    frimousse(m, H, P, f=.82, s=.52, u=.02, bs=.74, bu=-.22)


def aiguille(m, P):
    """porc-epic : ses piquants sont une chaine de sommets enneiges."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.9*P['walk']; lo = -2.6 if sl else 0; z = 6.6+bob+lo; o = min(1, .16+.12*b+.10*P['walk']+q*1.1)-(.10 if sl else 0); v = P['sway']*.5
    m.ell((-2.8, 0, z+b*.2), (6.8, 5.6, 5.0+b*.3), 'poil', 'body'); m.ell((3.0, 0, z+.2), (4.0, 4.6, 4.3), 'poil', 'body')
    n = 0
    for i in range(7):
        for j in range(7):
            y = (j-3)/3.0; f0 = 3.6-i*1.9; e = math.sqrt(max(0, 1-(y*.82)**2)); A = (f0, y*4.6, z+4.6*e*(1-.05*abs(i-3)**1.4)); L = (6.4+1.3*sin(pi*(i+1)/7)+(1.4 if (i+j) % 3 == 0 else 0)-(1.6 if sl else 0))*(1-.18*abs(y))
            an = (.24+.95*o+(6-i)*.03)*pi/2+.10*(j % 2); dx, dz = -cos(an), sin(an)*e+.10; B = (A[0]+dx*L, A[1]+y*(1.4+4.2*o)+v*(i % 2), max(.9, A[2]+dz*L))
            m.taper(A, B, .78, .42, 'quill', f'quill{(i+j)%2}', n=12, mats=lambda t: 'neige' if t > .74 else 'roche2' if .50 < t < .62 else 'roche' if t > .12 else 'poil')
    m.taper((-8.6, 0, z-.6), (-12.0, v*2, z-1.6+q*2), 1.4, .7, 'poil', 'tail', n=5)
    with m.push((7.0, 0, z+.6+b*.4-(.6 if sl else 0)), ('s', (8 if sl else -4)-q*8+sin(w*2)*3*P['walk']), ('u', P['sway']*7)):
        H = m.ell((0, 0, 0), (4.4, 4.9, 4.2), 'poil', 'head', pat=lambda f, s, u: [((f > .45) & (u < .0), 'museau')]); m.ell((3.4, 0, -1.0), (2.4, 2.7, 2.0), 'museau', 'muz'); m.ell((5.6, 0, -.5), (.9, 1.5, .9), 'ligne', 'nose')
        for d in S2:
            m.ell((-1.0, d*4.4, .6), (1.0, 1.2, 1.4), 'museau', f'ear{d}')
            m.taper((4.6, d*.5, -2.6), (4.8, d*.5, -4.0), .55, .45, 'dent', 'dent', n=3)
        for k in range(5): y = (k-2)/2; m.taper((-.4, y*2.4, 3.6), (-5.4+2*o, y*(3.8+2*o)+v, 6.0+3.0*o-abs(y)), .75, .4, 'roche', 'crest', n=9, mats=lambda t: 'neige' if t > .72 else 'roche2' if .4 < t < .55 else 'roche')
    for i, (f, d) in enumerate(((3.2, 1), (3.2, -1), (-5.8, 1), (-5.8, -1))):
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.4*P['walk']+(2.0 if sl else (1.4 if f > 0 else -1.0)*q); du = max(0, cos(a))*1.6*P['walk']; m.taper((f, d*3.4, 4.6+bob+lo*.7), (f+df, d*3.9, 1.6+du), 1.8, 1.5, 'museau', f'l{i}', n=5)
        for k in (-1, 0, 1): m.taper((f+df+1.0, d*3.9+k*.8, .9+du), (f+df+2.6, d*3.9+k*1.1, .5+du), .6, .35, 'ligne', f'l{i}', n=3)
    eyes(m, H, P, f=.74, s=.58, u=.24, kind='eyeB', col='iris')




def opale(m, P):
    """cygne dont les plumes prennent les couleurs de la glace au soleil."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lean = sin(w)*6*P['walk']; lo = -2.6 if sl else 0; z = 7.4+bob+lo; ouv = P['flap'] if P['anim'] == 'hop' else 0; nac = ('op1', 'op2', 'op3', 'op4')
    with m.push((0, 0, 0), ('f', lean)):
        m.ell((-1.6, 0, z+b*.2), (7.8, 5.2, 4.9+b*.25), 'plume', 'body', ('s', 8), pat=lambda f, s, u: [((u < -.5), 'ombre')])
        for k in (-1, 0, 1): m.taper((-7.6, k*1.2, z+1.0), (-12.2, k*2.0+P['sway']*.4, z+3.6), 1.7, .7, 'plume', 'tail', n=7, mats=lambda t, k=k: nac[k+1] if t > .66 else 'plume')
        for d in S2:
            o = ouv; g = .5+.3*b+.4*P['walk']*abs(sin(w))
            m.ell((-.6, d*4.3, z+2.0), (5.0, 1.7, 3.3), 'plume', f'wing{d}', ('s', 14), ('f', d*(10+30*o)))
            for k in range(8):
                t = k/7; A = (2.2-4.6*t, d*4.4, z+2.6-t*.8); F = (-6.4-3.6*(1-abs(t-.45)*1.2), d*(4.8+1.1*g), z+8.0-5.8*t+g); O = (1.4-7.0*t, d*(15.4-4.6*t), z+9.4*(1.15*o-.25)-6.0*t+5.0)
                E = tuple(F[i]+(O[i]-F[i])*min(1, o*1.6 if o < .5 else 1)*(1 if P['anim'] == 'hop' and q > .1 else 0) for i in range(3)); m.taper(A, E, 1.5, .75, 'plume', f'wing{d}', n=13, bend=(-.6, d*.8, 1.6), mats=lambda t_, k=k: nac[k % 4] if t_ > .76 else 'plume' if k % 2 else 'plume2')
        if not sl: N = [(4.4, 0, z+1.8), (9.0, 0, z+4.6), (4.6, P['sway']*.4, z+10.6), (7.0, P['sway']*.7, z+14.6+b*.4)]
        else: N = [(4.4, 0, z+1.4), (7.4, 1.0, z+3.8), (3.2, 2.6, z+5.6), (.6, 3.0, z+4.6+b*.2)]
        for i, (A, B, r0, r1) in enumerate(zip(N, N[1:], (2.5, 1.8, 1.55), (1.8, 1.55, 1.6))): m.taper(A, B, r0, r1, 'plume', 'neck', n=10, bend=((1.0, 0, -.6), (.8, 0, 0), (-1.4, 0, .6))[i])
        with m.push((N[3][0]+.8, N[3][1], N[3][2]+.5), ('s', 12 if sl else 4+sin(w*2)*5*P['walk']-q*14), ('u', 150 if sl else 0)):
            H = m.ell((0, 0, 0), (3.4, 3.1, 2.9), 'plume', 'head', pat=lambda f, s, u: [((f > .62) & (np.abs(u) < .5), 'noir')]); m.taper((2.6, 0, -.3), (6.6, 0, -1.7), 1.5, .9, 'bec', 'beak', n=7, mats=lambda t: 'noir' if t < .22 or t > .9 else 'bec'); m.ell((3.0, 0, .8), (.9, .9, .8), 'noir', 'beak')
            for k in range(3): m.taper((-1.4, (k-1)*.7, 2.0), (-4.2-(k % 2)*.8, (k-1)*1.4+P['sway']*.3, 3.6-abs(k-1)*.6), .7, .4, nac[k], 'aigrette', n=5)
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); df = sin(a)*2.2*P['walk']; du = max(0, cos(a))*1.8*P['walk']-q*.7
        if not sl: m.taper((-1.0, d*2.4, 3.6), (df, d*2.7, 1.2+du), 1.0, .85, 'noir', f'ft{d}', n=4); m.ell((1.4+df, d*2.8, .8+du), (2.6, 2.0, .75), 'noir', f'ft{d}')
    eyes(m, H, P, f=.66, s=.74, u=.24, kind='eyeB', col='iris')


def toundra(m, P):
    """elan geant : des lichens poussent sur ses bois."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.8*P['walk']; lo = -8.0 if sl else 0; z = 13.2+bob+lo; v = P['sway']*.7+P['lag']*1.0
    poil = lambda k: lambda f, s, u: [((u < -.55), 'sombre'), ((np.sin(np.arctan2(s, u)*11+f*5+k) > .66), 'poil2')]
    m.ell((-4.0, 0, z-.4+b*.2), (6.4, 4.4, 4.4+b*.25), 'poil', 'body', pat=poil(0)); m.ell((2.0, 0, z+1.4+b*.2), (5.0, 4.8, 5.6), 'poil', 'body', pat=poil(1)); m.ell((-10.0, 0, z+.8), (1.4, 1.1, 1.8), 'sombre', 'tail')
    m.taper((4.6, 0, z+3.0), (7.8, 0, z+4.0), 3.4, 2.8, 'poil', 'neck', n=6)
    for k in range(5): m.taper((3.6+k*.9, (k % 2-.5)*1.2, z+.4), (3.8+k*.9, (k % 2-.5)*1.4, z-3.4+(2.0 if sl else 0)), 1.2, .5, 'sombre', 'neck', n=5)
    with m.push((9.0, 0, z+4.6+b*.4-(2.0 if sl else 0)), ('s', (10 if sl else 8)-q*18+sin(w*2)*4*P['walk'])):
        H = m.ell((0, 0, 0), (3.7, 3.6, 3.7), 'poil', 'head'); m.taper((1.6, 0, -.8), (7.4, 0, -3.2), 2.9, 2.6, 'poil', 'mufle', n=9, bend=(0, 0, .8), mats=lambda t: 'mufle' if t > .66 else 'poil'); m.ell((8.4, 0, -4.0), (2.2, 2.8, 2.4), 'mufle', 'mufle', pat=lambda f, s, u: [((np.abs(np.abs(s)-.44) < .13) & (np.abs(u-.2) < .24) & (f > .2), 'sombre')])
        m.taper((3.4, 0, -4.0), (2.8, v*.4, -8.0+(3.0 if sl else 0)), 1.6, .6, 'sombre', 'barbe', n=6)
        for d in S2:
            m.taper((-1.4, d*3.0, 1.6), (-3.0, d*6.4, 1.6+q), 1.4, .6, 'poil2', f'ear{d}', n=6)
            m.taper((-.4, d*1.8, 3.0), (-1.4, d*6.0, 5.0), 1.1, 1.3, 'bois', f'bois{d}', n=7)
            with m.push((-1.8, d*9.4, 7.0), ('f', d*30), ('s', -10)):
                m.ell((0, 0, 0), (1.3, 4.6, 3.0), 'bois', f'bois{d}', pat=lambda f, s, u: [((np.sin(s*7)*np.sin(u*6+1) > .48), 'lichen')])
                for k in range(6): y = (k-2.2)*1.7; m.taper((0, d*y*.95, 1.8-abs(y)*.18), (.6, d*y*1.35, 6.4-abs(k-2.5)*.75), 1.05, .45, 'bois', f'bois{d}', n=6, mats=lambda t: 'givre' if t > .62 else 'bois')
                m.taper((.6, -d*3.0, -.6), (4.8, -d*4.2, 2.2), 1.05, .4, 'bois', f'bois{d}', n=6, mats=lambda t: 'givre' if t > .7 else 'bois')
                for k in range(3): m.taper((-.4, d*(k-.6)*2.2, -2.2), (-.7-v*.4, d*(k-.6)*2.3+v*.3, -5.0-(k % 2)*1.2), .9, .4, 'lichen2' if k % 2 else 'lichen', f'li{d}', n=5)
    for i, (f, d) in enumerate(((3.6, 1), (3.6, -1), (-6.8, 1), (-6.8, -1))):
        if sl: m.ell((f+2.6, d*3.8, 1.2), (3.2, 1.4, 1.2), 'jambe', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*3.4*P['walk']+(1.8 if f > 0 else -1.8)*q; du = max(0, cos(a))*2.8*P['walk']-q*.5
        kn = (f+df*.35+(.6 if f > 0 else -.9), d*2.7, 6.4+du*.7); m.taper((f, d*2.6, z-2.4), kn, 2.0, 1.35, 'poil', f'l{i}', n=6); m.taper(kn, (f+df, d*2.8, 1.8+du), 1.25, 1.1, 'jambe', f'l{i}', n=6); m.ell((f+df+.5, d*2.8, 1.0+du), (1.7, 1.4, 1.05), 'sombre', f'l{i}')
    eyes(m, H, P, f=.56, s=.80, u=.22, kind='eyeB', col='iris')


def furie(m, P):
    """casoar : un oiseau qui se souvient d'avoir ete dinosaure."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.4*P['walk']; lo = -8.0 if sl else 0; z = 13.0+bob+lo; v = P['lag']*1.4+P['sway']*.6
    m.ell((-2.4, 0, z+b*.2), (6.8, 5.2, 5.2+b*.3), 'noir', 'body', ('s', 6))
    for i in range(6):
        for j in range(9):
            y = (j-4)/4; f0 = 3.4-i*2.0; e = math.sqrt(max(0, 1-(y*.88)**2)); m.taper((f0, y*4.8, z+4.2*e), (f0-3.0-.5*i-v*.5, y*(5.8+q*1.6), z+4.2*e-4.6-(1-e)*1.4+(1.6 if sl else 0)), 1.15, .42, 'noir' if (i+j) % 2 else 'noir2', f'pl{(i+j)%2}', n=7, bend=(-.4, 0, .9), mats=lambda t, i=i, j=j: 'braise' if t > .84 and (i*2+j) % 3 == 0 else 'noir' if (i+j) % 2 else 'noir2')
    hz = z+10.4+b*.5 if not sl else z+4.8; hf = 7.2+P['walk']*1.4 if not sl else 5.6
    m.taper((3.0, 0, z+1.8), (hf-.6, P['sway']*.3, hz-1.6), 2.4, 1.6, 'bleu', 'neck', n=12, bend=(1.2, 0, -.8), mats=lambda t: 'noir' if t < .14 else 'rouge' if .20 < t < .36 else 'bleu')
    with m.push((hf, P['sway']*.4, hz), ('s', 14 if sl else -2+sin(w*2)*8*P['walk']-q*14)):
        H = m.ell((0, 0, 0), (3.4, 3.0, 3.0), 'bleu', 'head', pat=lambda f, s, u: [((u < -.3), 'bleu2')]); m.taper((2.6, 0, .1), (7.6, 0, -1.4), 1.5, .5, 'bec', 'beak', n=8); m.taper((2.4, 0, -1.2), (6.0, 0, -1.9-q*1.4), 1.0, .4, 'bec', 'beak2', n=6)
        for k in range(8): t = k/7; m.ell((2.0-4.6*t, 0, 2.2+3.8*sin(pi*(.18+.66*t))), (1.5, 1.05, 2.2-.5*t), 'casque', 'casque', pat=lambda f, s, u: [((np.abs(np.sin(u*4+f*3)) < .20), 'braise')])
        for d in S2: m.taper((1.6, d*.9, -2.4), (1.4+v*.3, d*1.2, -5.8+(2 if sl else 0)), 1.0, 1.15, 'rouge', f'barb{d}', n=6)
    if not sl:
        for i, d in enumerate(S2):
            a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*3.8*P['walk']; df = sin(a)*3.6*P['walk']; kick = q*(1 if d > 0 else .2); kn = (-2.2+df*.4+kick*5.0, d*2.6, 6.6+du*.6+kick*2.6); ft = (.2+df+kick*7.0, d*2.8, 1.2+du+kick*4.4-q*.4)
            m.taper((-1.0, d*2.4, z-3.0), kn, 2.2, 1.3, 'noir', f'l{d}', n=7, mats=lambda t: 'patte' if t > .72 else 'noir'); m.taper(kn, ft, 1.25, 1.05, 'patte', f'l{d}', n=8)
            for t in (-1, 0, 1): m.taper(ft, (ft[0]+3.8, ft[1]+t*1.8, ft[2]-.5+kick*1.2), .95, .45, 'patte', f'l{d}', n=6, mats=lambda t_: 'griffe' if t_ > .66 else 'patte')
    eyes(m, H, P, f=.68, s=.72, u=.22, kind='fierce', col='oeil')


def sirocco(m, P):
    """fennec des sables chauds, tout en oreilles."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.2*P['walk']; lo = -2.2 if sl else 0; z = 6.0+bob+lo
    dune = lambda f, s, u: [((u > .15) & (np.sin(f*9+np.sin(s*4)*1.6) > .55), 'dune'), ((u < -.35), 'blanc')]
    m.ell((-1.8, 0, z+b*.2), (5.2, 4.4, 4.3+b*.3), 'sable', 'body', pat=dune)
    sw = P['sway']*2.0+sin(w)*1.8*P['walk']; T = [(-6.0, 0, z+.6), (-10.4, sw*.6, z+2.6+q*2), (-12.6, sw*1.2, z+7.6+q*2)] if not sl else [(-6.0, -1, 2.6), (-5.6, 5.8, 2.6), (1.6, 7.4, 2.4)]
    if sl: m.taper(T[0], T[1], 1.5, 2.6, 'sable', 'tail', n=8); m.taper(T[1], T[2], 2.6, .9, 'sable', 'tail', n=9, mats=lambda t: 'nuit' if t > .55 else 'sable')
    else: queue_souple(m, (-4.8, 0, z+.6), (-8.4, sw*.1, z), (-11.4, .8+sw*.5, z+2.6+q), (-10.4, 2.0+sw*1.0, z+7.4+q*2), lambda t: 1.9+.8*sin(pi*min(1, max(0, t-.1)*1.2))-1.1*max(0, t-.78)/.22, lambda t: 'nuit' if t > .76 else 'sable', n=18, fondu=.24)
    with m.push((3.0, 0, 11.6+bob+b*.6+lo*1.8), ('f', P['sway']*5), ('s', (4 if sl else 0)-q*7)):
        H = m.ell((0, 0, 0), (5.9, 6.9, 5.5), 'sable', 'head', pat=lambda f, s, u: [((f > .15) & (u < -.16+.5*np.clip(np.abs(s)-.3, 0, 1)), 'blanc'), ((u > .55) & (np.sin(s*9) > .5) & (f > -.2), 'dune')])
        for d in S2:
            fo = P['lag']*7+P['sway']*4-q*9
            with m.push((-1.0, d*4.0, 3.6), ('f', -d*(26+fo)), ('u', d*12)):
                m.taper((0, 0, 0), (-.8, d*.8, 6.4), 2.6, 3.0, 'sable', f'ear{d}', n=8); m.taper((-.8, d*.8, 6.4), (-1.6, d*.4, 13.0), 3.0, .6, 'sable', f'ear{d}', n=10, mats=lambda t: 'nuit' if t > .78 else 'sable')
                m.taper((1.5, d*.4, 1.4), (1.3, d*.8, 6.2), 1.5, 2.1, 'soir1', f'ear{d}', n=6); m.taper((1.3, d*.8, 6.2), (-.2, d*.5, 11.0), 2.1, .5, 'soir2', f'ear{d}', n=8, mats=lambda t: 'soir1' if t < .3 else 'soir2')
            m.taper((-.4, d*5.4, -1.2), (-1.8, d*8.2, -2.4), 1.8, .5, 'blanc', f'jaw{d}', n=5)
        m.taper((4.6, 0, -1.0), (7.0, 0, -1.5), 1.6, .8, 'blanc', 'snout', n=4); m.ell((7.6, 0, -1.1), (.75, 1.0, .7), 'nuit', 'nose')
    for i, (f, d) in enumerate(((1.6, 1), (1.6, -1), (-4.6, 1), (-4.6, -1))):
        if sl: m.ell((f+3.2, d*3.2, 1.1), (1.9, 1.3, 1.1), 'blanc', f'l{i}'); continue
        leg(m, f, d*2.3, 4.4+bob, 1.35, 'sable', P, (0, .5, .5, 0)[i], f'l{i}', 'blanc', amp=2.3, lift=1.8)
    frimousse(m, H, P, s=.48, u=.10, bs=.72, bu=-.20)


def abysse(m, P):
    """baudroie des grottes inondees : elle promene sa petite lumiere."""
    b = P['br']; sl = P['sleep']; w2 = P['ph2']*2*pi*(2 if P['anim'] == 'hop' else 1); q = P['air']; z = (8.6+sin(w2)*.7) if not sl else 6.0+b*.3; o = (.35*b+q*1.0+.25*P['walk']) if not sl else 0
    R = (6.9, 6.7, 6.3)
    def peau(f, s, u):
        g = (f > .30) & (u < .10+.30*(1-f)*0) & (u > -.46-.10*o); return [(g & (np.abs(u+.17) < .235+.07*o), 'gueule'), ((u < -.5), 'ventre'), ((np.sin(f*9+2)*np.sin(s*8)*np.sin(u*8+1) > .30), 'verrue')]
    with m.push((0, 0, z), ('s', -sin(w2)*4), ('f', P['sway']*4)):
        H = m.ell((0, 0, 0), R, 'peau', 'body', pat=peau); m.ell((2.4, 0, -3.4-o*.8), (5.2, 6.0, 2.4), 'peau', 'mach', pat=lambda f, s, u: [((u > .34) & (f > -.2), 'gueule'), ((u < -.35), 'ventre')])
        for k in range(9):
            a = (k-4)/4*1.12; ca, sa = cos(a), sin(a); L = 2.5 if k % 2 else 1.7; m.taper((2.4+ca*4.7, sa*5.5, -2.4-o*.8), (2.7+ca*5.0, sa*5.7, -2.4-o*.8+L), .62, .32, 'dent', 'dent', n=5)
            if k % 2 == 0: m.taper((ca*6.5, sa*6.3, .5), (.3+ca*6.6, sa*6.3, -1.4), .58, .32, 'dent', 'dent2', n=4)
        # leurre
        v = sin(w2+1)*1.0+P['sway']*1.0; L = (9.0+P['walk']*.8, v*1.2, 7.6+sin(w2*1+.5)*.6+q*1.2) if not sl else (9.6, 2.4, .4); m.taper((1.0, 0, 5.6), L, .8, .5, 'peau2', 'canne', n=16, bend=(-1.4, 0, 3.4)); m.ell(L, (2.0+.25*b, 2.0+.25*b, 2.0+.25*b), 'lumi2', 'leurre'); m.ell((L[0]+.7, L[1], L[2]+.6), 1.35, 'lumi', 'leurre')
        f1 = sin(w2*1+2)*2.2
        for d in S2:
            m.taper((-1.6, d*6.0, -1.0), (-5.2, d*(9.8), -1.6+f1+q*4), 1.5, .7, 'nag', f'nag{d}', n=7); m.taper((-1.6, d*6.0, -1.8), (-4.0, d*(9.4), -3.6+f1*.7+q*3), 1.2, .6, 'nag', f'nag{d}', n=6)
        for k in range(5): m.taper((-3.0-k*.7, 0, 5.2-k*.6), (-5.4-k*.9, sin(w2+k)*.6, 8.4-k*1.0), .8, .4, 'nag', 'dors', n=5)
        tw = sin(w2+2)*(1.4+1.6*P['walk']); m.taper((-5.6, 0, 0), (-9.2, tw*.6, .4), 2.8, 1.5, 'peau', 'tail', n=6)
        for k in range(5): y = (k-2)/2; m.taper((-9.0, tw*.6, .4), (-13.4+abs(y)*1.0, tw*1.6, .4+y*4.0), 1.0, .5, 'nag', 'tail', n=8)
    k = 'closed' if P['eye'] == 'closed' else 'glow'
    for d in S2: m.decal(H, (.66, d*.60, .50), k, None if k == 'closed' else 'oeil')


def agate(m, P):
    """tatou dont la carapace est une tranche d'agate ; content, il se roule en boule."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.8*P['walk']; cols = ('ag1', 'ag2', 'ag3', 'ag4', 'ag5'); boule = sl or q > .62
    def bandes(rot=0):
        def pat(f, s, u):
            x = np.floor((np.sqrt(f*f+(u*.5)**2+.02)*3.6+.12*np.sin(s*5+f*3)+.2)*1.55).astype(int); return [((x % 5) == k, cols[k]) for k in range(5)]
        return pat
    if boule:
        zc = 6.5+b*.25; rot = 0 if sl else (sum(ord(c_) for c_ in '')+P['lag']*160+P['sway']*140)
        with m.push((0, 0, zc), ('s', rot)):
            B = m.ell((0, 0, 0), (6.7, 6.5, 6.4+b*.2), 'ag1', 'body', pat=bandes()); m.ell((4.2, 0, -2.6), (3.0, 3.6, 3.0), 'peau', 'head'); m.taper((5.4, 1.6, -3.6), (2.0, 3.4, -5.6), 1.2, .7, 'peau', 'tail', n=6)
            for d in S2: m.taper((5.0, d*2.4, -.6), (6.2, d*3.8, 2.4), 1.1, .7, 'peau', f'ear{d}', n=5)
            H = B
        if sl: m.decal(B, (.80, .30, -.10), 'dodo'); m.decal(B, (.80, -.30, -.10), 'dodo')
        return
    z = 6.4+bob
    m.ell((-2.0, 0, z-1.2), (6.4, 5.0, 3.6), 'peau', 'ventre'); m.ell((-2.4, 0, z+.4+b*.25), (7.2, 6.4, 5.4+b*.3), 'ag1', 'body', pat=lambda f, s, u: [((u < -.34), 'peau2')]+bandes()(f, s, u))
    sw = P['sway']*1.6-sin(w)*1.2*P['walk']; m.taper((-8.6, 0, z-1.6), (-14.6, sw, z-3.6+q*4), 1.7, .6, 'peau', 'tail', n=12, mats=lambda t: cols[int(t*9.9) % 5] if int(t*10) % 2 else 'peau')
    with m.push((5.6, 0, z+1.8+b*.6), ('f', P['sway']*5), ('s', 2-q*8+sin(w*2)*3*P['walk'])):
        H = m.ell((0, 0, 0), (5.2, 5.8, 4.9), 'peau', 'head', pat=lambda f, s, u: [((u > .50) & (f > -.6), 'ag2'), ((u > .36) & (f > -.6), 'ag1')])
        m.taper((3.6, 0, -1.0), (8.4, 0, -2.0), 2.3, 1.0, 'peau', 'snout', n=7); m.ell((9.2, 0, -1.8), (.8, 1.0, .75), 'nez', 'nose')
        for d in S2: m.taper((-1.0, d*3.4, 3.4), (-1.8-P['lag'], d*5.4, 9.0), 1.5, 1.2, 'peau', f'ear{d}', n=7); m.taper((-.1, d*3.6, 4.4), (-.8-P['lag'], d*5.2, 8.4), .8, .7, 'rose', f'ear{d}', n=5)
    for i, (f, d) in enumerate(((2.4, 1), (2.4, -1), (-5.4, 1), (-5.4, -1))): leg(m, f, d*3.2, 4.2+bob, 1.6, 'peau', P, (0, .5, .5, 0)[i], f'l{i}', 'peau2', amp=2.2, lift=1.6)
    frimousse(m, H, P, f=.80, s=.54, u=.12, bs=.72, bu=-.16)


# ------------------------------------------------------------------ lot 14
def parite(P):
    """1 ou 0 une image sur deux : battement d'ailes tres rapide"""
    return int(round(P['ph2']*(10 if P['anim'] == 'hop' else 6))) % 2


def samare(m, P):
    """libellule dont les ailes sont des graines d'erable."""
    b = P['br']; sl = P['sleep']; q = P['air']; w2 = P['ph2']*2*pi; bat = parite(P) if not sl else 0; z = 9.4+sin(w2)*.7 if not sl else 3.4
    with m.push((0, 0, z), ('s', 5*P['walk']-q*6), ('f', P['sway']*5)):
        for i in range(11):
            t = i/10; m.ell((-2.4-12.0*t, sin(w2-t*2)*.7*t, -.5+1.0*t-2.0*t*t+q*3*t*t), (1.35, 1.55-.75*t+(.35 if i == 10 else 0), 1.45-.7*t+(.35 if i == 10 else 0)), 'corps' if i % 2 else 'bande', 'abdo')
        m.ell((.6, 0, .2), (3.4, 2.8, 2.9), 'corps', 'thorax', pat=lambda f, s, u: [((np.abs(np.abs(s)-.45) < .15) & (u > -.3), 'bande')])
        for j, (x0, sw) in enumerate(((1.6, .5), (-.8, -2.6))):
            an = ((26 if j == 0 else 8) if bat else (-8 if j == 0 else -22)) if not sl else -4
            for d in S2:
                with m.push((x0, d*1.4, 2.0), ('f', d*an), ('u', -d*(-6 if j == 0 else 10))):
                    m.ell((0, d*1.8, .1), (1.5, 1.9, 1.15), 'graine', f'ai{j}{d}')
                    for k in range(11):
                        t = k/10; r = 1.0+2.0*sin(pi*(.12+.80*t)); m.ell((sw*t-.9*sin(pi*t), d*(3.4+10.2*t), .1), (r, 1.05, .38), 'aile', f'ai{j}{d}', pat=(lambda t: lambda f, s, u: [((f > .72), 'nerv'), ((np.abs(np.sin(f*5+t*22)) < .24), 'nerv'), ((f < -.62) & (t > .25), 'pointe')])(t))
        H = m.ell((4.2, 0, .5+b*.2), (2.7, 3.3, 2.7), 'corps', 'head'); m.ell((6.4, 0, -.7), (.9, 1.6, .9), 'bande', 'head')
        for d in S2: m.ell((5.0, d*2.3, 1.2+b*.2), (2.1, 2.0, 2.3), 'oeil', f'oe{d}', pat=lambda f, s, u: [((u > .1) & (f > .1) & (u < .62) & (s < .30) & (s > -.35), 'eclat'), ((u < -.35), 'oeil2')] if not sl else [((u > -.25), 'corps')])
        for i in range(3):
            for d in S2: m.taper((1.8-i*1.3, d*1.4, -1.8), (2.8-i*1.8-P['walk']*1.2, d*(2.6+q), -4.4+q*1.2 if not sl else -3.0), .55, .4, 'graine', f'pt{i}{d}', n=6, bend=(0, d*1.0, .4))


def truffe(m, P):
    """porcelet au nez toujours plein de terre."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.1*P['walk']; lo = -2.2 if sl else 0; z = 6.4+bob+lo
    taches = lambda k: lambda f, s, u: [((np.sin(f*3.1+k)*np.sin(s*3.3+k*1.7+.6)*np.cos(u*2.2+k*.4) > .34), 'tache')]
    m.ell((-2.2, 0, z+b*.25), (6.0, 5.3, 5.0+b*.35), 'rose', 'body', pat=taches(1))
    v = P['sway']*.8; T = (-7.6, 0, z+1.8)
    for i in range(13): t = i/12; a = t*3.6*pi; m.ell((T[0]-t*2.6, cos(a)*1.35*(1-.3*t)+v, T[2]+sin(a)*1.35*(1-.3*t)+q), .72-.2*t, 'rose', 'tail')
    with m.push((3.4, 0, 11.8+bob+b*.6+lo*1.9), ('f', P['sway']*6), ('s', (6 if sl else 0)-q*8)):
        H = m.ell((0, 0, 0), (6.3, 7.1, 5.9), 'rose', 'head', pat=taches(2.6))
        for d in S2: la = P['lag']; m.taper((-.6, d*4.4, 3.8), (1.8+la, d*(7.2+q*1.4), 4.6+q*3.0-la*.6), 2.4, .8, 'rose' if d > 0 else 'tache', f'ear{d}', n=8, bend=(0, d*.6, 1.6)); m.taper((.6, d*4.9, 4.6), (1.9+la, d*(6.8+q*1.4), 5.0+q*3.0-la*.6), 1.2, .5, 'creux', f'ear{d}', n=5, bend=(.5, d*.5, 1.2))
        m.taper((4.4, 0, -1.5), (6.8, 0, -1.7), 2.6, 2.3, 'rose', 'groin', n=4); m.ell((7.9, 0, -1.7), (.9, 2.6, 2.1), 'nez', 'groin', pat=lambda f, s, u: [((np.abs(np.abs(s)-.40) < .15) & (np.abs(u-.05) < .36) & (f > 0), 'trou'), ((u < -.35+.2*np.sin(s*9)), 'terre')]); m.ell((6.0, 0, 1.2), (1.3, 1.7, .7), 'terre', 'groin')
    for i, (f, d) in enumerate(((2.2, 1), (2.2, -1), (-5.6, 1), (-5.6, -1))):
        if sl: m.ell((f+(3.6 if f > 0 else .6), d*3.6, 1.2), (2.0, 1.5, 1.2), 'rose', f'l{i}'); continue
        leg(m, f, d*2.9, 4.4+bob, 1.65, 'rose', P, (0, .5, .5, 0)[i], f'l{i}', 'sabot', amp=2.2, lift=1.7)
    frimousse(m, H, P, f=.80, s=.54, u=.16, bs=.74, bu=-.12)


def bouffi(m, P):
    """petit poisson-globe : content, il se gonfle d'un coup."""
    b = P['br']; sl = P['sleep']; q = P['air']; w2 = P['ph2']*2*pi*(2 if P['anim'] == 'hop' else 1); g = 1+.34*q+.05*b; z = (8.0+sin(w2)*.7+q*1.2) if not sl else 5.6+b*.2
    R = (6.2*g, 6.0*g, 5.5*g)
    with m.push((0, 0, z), ('f', P['sway']*6), ('s', -sin(w2)*3)):
        for i, (f, s, u) in enumerate(semis(70)):
            if (f > .55 and abs(u) < .55): continue
            L = 1.05+.05*b+.20*q; m.taper((f*R[0]*.94, s*R[1]*.94, u*R[2]*.94), (f*R[0]*L, s*R[1]*L, u*R[2]*L), .75, .4, 'dos' if u > -.05 else 'ventre', 'body', n=3, mats=lambda t, u=u: 'pique' if t > .6 and u > -.05 else 'dos' if u > -.05 else 'ventre')
        H = m.ell((0, 0, 0), R, 'dos', 'body', pat=lambda f, s, u: [((u < -.10+.10*np.sin(f*4)), 'ventre'), ((np.sin(f*7.4+1)*np.sin(s*6.6+.4)*np.sin(u*5+1.2) > .42), 'tache')])
        m.ell((R[0]-.1, 0, -1.4), (1.1, 1.5, 1.2), 'levre', 'bouche', pat=lambda f, s, u: [((np.abs(u) < .22) & (f > .2), 'ligne')])
        tw = sin(w2+2)*(1.2+1.2*P['walk']); m.taper((-R[0]+.6, 0, .2), (-R[0]-1.8, tw*.5, .3), 1.8, 1.2, 'dos', 'tail', n=4)
        for k in range(4): y = (k-1.5)/1.5; m.taper((-R[0]-1.6, tw*.5, .3), (-R[0]-4.8+abs(y)*.6, tw*1.6, .3+y*2.6), .95, .6, 'nag', 'tail', n=6)
        fl = sin(w2*2)*1.6
        for d in S2:
            for k in range(3): m.taper((-.6, d*(R[1]-.3), -.4), (-3.2+k*.6, d*(R[1]+2.8), -2.2+k*1.7+fl*.6+q*1.6), .9, .55, 'nag', f'nag{d}', n=5)
        for k in range(3): m.taper((-2.6-k*.8, 0, R[2]*.86), (-4.4-k*1.1, sin(w2+k)*.4, R[2]+1.9-k*.8), .8, .45, 'nag', 'dors', n=4)
    frimousse(m, H, P, f=.76, s=.56, u=.22, bf=.78, bs=.66, bu=-.10)


def nacre(m, P):
    """nautile : une coquille a rayures qui voyage depuis avant les poissons."""
    b = P['br']; sl = P['sleep']; q = P['air']; w2 = P['ph2']*2*pi*(2 if P['anim'] == 'hop' else 1); z = (9.6+sin(w2)*.8) if not sl else 7.0+b*.2
    def coq(f, s, u):
        r = np.sqrt(f*f+u*u); a = np.arctan2(u, f); sp = np.sin(a*7+r*5.0); return [((r < .24), 'perle2'), ((r < .34), 'perle'), ((sp > .05) & (a > -.55) & (r > .40), 'rouille'), ((sp > .05) & (a < -2.5) & (r > .40), 'rouille')]
    with m.push((0, 0, z), ('s', -sin(w2)*5-q*14), ('f', P['sway']*4)):
        m.ell((-1.8, 0, 1.0), (7.0, 4.1, 6.9), 'coque', 'coque', pat=coq); m.ell((2.8, 0, -1.4), (4.4, 4.2, 4.4), 'coque', 'coque', pat=lambda f, s, u: [((f > .35), 'perle')])
        H = m.ell((4.6, 0, -2.2+b*.2), (3.7, 3.6, 3.3), 'chair', 'head', pat=lambda f, s, u: [((u > .5), 'capuche')]); m.taper((3.0, 0, 1.6), (7.0, 0, .0), 2.9, 2.3, 'capuche', 'cap', n=6, pat=lambda f, s, u: [((np.sin(f*6)*np.sin(s*6+1) > .55), 'chair')])
        for k in range(12):
            a = 2*pi*k/12; y = cos(a)*1.9; h = sin(a)*1.5; wv = sin(w2+k*1.4)*(1.0+.6*P['walk']); L = (6.0+(k % 3)*.9)*(1-.45*sl); m.taper((6.8, y, -2.9+h), (6.8+L*(.86-.4*q), y*(2.0+q*1.2)+wv*.6, -3.6+h*(1.9+q)+wv-(1.0 if k % 2 else 0)+(1.8 if sl else 0)), .85, .4, 'chair' if k % 2 else 'tent', 'tent', n=9, bend=(0, wv*.4, 1.0-wv*.5))
    k = {'open': 'eyeB', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.52, d*.80, .10), k, 'iris' if k == 'eyeB' else None)


def crepuscule(m, P):
    """grand-duc : quand il ouvre les yeux, la journee est finie."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.2*P['walk']; lean = sin(w)*7*P['walk']; lo = -1.6 if sl else 0; fl = P['flap'] if P['anim'] == 'hop' else .04*b
    ecorce = lambda k: lambda f, s, u: [((np.abs(s) < .5) & (f > .2) & (np.sin(u*13+np.abs(s)*3) > .55), 'noir'), ((np.abs(s) < .55) & (f > .2), 'creme2'), ((np.sin(f*8+k)*np.sin(np.arctan2(s, u)*7+u*4) > .42), 'noir'), ((np.sin(f*5+k*2)*np.sin(u*9+k) > .62), 'reflet')]
    with m.push((0, 0, bob+lo), ('f', lean)):
        m.ell((-1.0, 0, 8.4+b*.2), (5.4, 5.9, 7.2+b*.3), 'plume', 'body', pat=ecorce(0))
        for k in (-1, 0, 1): m.taper((-4.6, k*1.2, 4.0), (-8.6, k*2.0+P['sway']*.5, 1.6), 1.5, .8, 'plume2', 'tail', n=6, mats=lambda t: 'fume' if t > .7 else 'plume2')
        with m.push((-.6, 0, -1.0)):
            for d in S2:
                with m.push((0, d*1.3, 0)): aile_corbeau(m, P, d, b, fl)
        with m.push((.8, 0, 16.0+b*.5-(1.4 if sl else 0)), ('u', P['sway']*34), ('f', -lean*.6), ('s', 6 if sl else 0)):
            H = m.ell((0, 0, 0), (5.2, 6.3, 4.9), 'plume', 'head', pat=lambda f, s, u: [((f > .30) & ((np.abs(s)-.40)**2/.13+(u-.02)**2/.26 < 1) & ((np.abs(s)-.40)**2/.085+(u-.02)**2/.17 > 1), 'noir'), ((f > .30) & ((np.abs(s)-.40)**2/.085+(u-.02)**2/.17 < 1), 'masque'), ((f > .3) & (u < -.45), 'creme2'), ((np.sin(s*9)*np.sin(f*8) > .5), 'noir')])
            for d in S2: m.taper((.4, d*3.0, 3.4), (-1.2-P['lag'], d*7.0, 8.6+q), 1.9, .5, 'plume', f'aig{d}', n=9, mats=lambda t: 'noir' if t > .45 else 'plume')
            m.taper((4.8, 0, -.4), (6.4, 0, -2.2), 1.2, .45, 'bec', 'beak', n=5)
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); df = sin(a)*2.0*P['walk']; du = max(0, cos(a))*2.0*P['walk']-q*.7; m.ell((.8+df*.7, d*2.7, 2.0+du), (2.0, 1.9, 2.0), 'creme2', f'ft{d}')
        for t in (-1, 0, 1): m.taper((1.6+df, d*2.7+t*.9, 1.0+du), (4.0+df, d*2.7+t*1.5, .5+du), .8, .4, 'serre', f'ft{d}', n=4)
    k = 'closed' if P['eye'] == 'closed' else 'fierce'
    for d in S2: m.decal(H, (.82, d*.40, .10), k, None if k == 'closed' else 'iris')


def pompon(m, c0, r, part, n=34, bas=-.35, L=1.55):
    """fleur de chardon : une boule de petits brins, plus clairs au bout"""
    m.ell(c0, r*.92, 'fleur3', part)
    for k, (f, s, u) in enumerate(semis(n)):
        if u < bas: continue
        g = L+.12*(k % 3); m.taper((c0[0]+f*r*.7, c0[1]+s*r*.7, c0[2]+u*r*.7), (c0[0]+f*r*g, c0[1]+s*r*g, c0[2]+u*r*g+.25*r), .85, .42, 'fleur', part, n=5, mats=lambda t, k=k: 'fleur2' if t > .62 else 'fleur3' if k % 4 == 0 else 'fleur')


def chardon(m, P):
    """anon tout doux ; un gros pompon de chardon sur la tete, un petit au bout de la queue."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -2.8 if sl else 0; z = 6.8+bob+lo; v = P['sway']*.8+P['lag']*.8
    m.ell((-2.4, 0, z+b*.2), (5.9, 5.0, 4.8+b*.3), 'fur', 'body', pat=lambda f, s, u: [((u < -.38), 'creme')])
    T = (-10.0, v*1.3-sin(w)*1.2*P['walk'], z+2.6+q*3.5) if not sl else (-4.6, 6.8, 2.6)
    m.taper((-7.6, 0, z+1.8 if not sl else 3.4), T, .9, .75, 'fur', 'tail', n=8, bend=(-.8, 0, 1.4) if not sl else (-2.6, 1.6, 0)); pompon(m, (T[0]-.5, T[1], T[2]+.2), 1.55, 'tailp', 22, -1.1, 1.5)
    with m.push((3.4, 0, 12.6+bob+b*.6+lo*1.8), ('f', P['sway']*6), ('s', (4 if sl else -3)-q*3)):
        H = m.ell((0, 0, 0), (6.4, 7.1, 6.0), 'fur', 'head', pat=lambda f, s, u: [((f > .25) & ((np.abs(s)-.50)**2/.085+(u-.20)**2/.13 < 1), 'creme')])
        m.ell((4.4, 0, -2.9), (3.1, 4.0, 2.5), 'creme', 'muz', pat=lambda f, s, u: [((np.abs(np.abs(s)-.40) < .10) & (np.abs(u-.30) < .17) & (f > .3), 'ligne'), ((np.abs(u+.28) < .09) & (np.abs(s) < .42) & (f > .3), 'ligne')])
        for d in S2:
            la = P['lag']*10+P['sway']*7-q*10
            with m.push((-1.4, d*4.2, 3.8), ('f', -d*(34+la+(30 if sl else 0))), ('u', d*16)):
                m.taper((0, 0, 0), (-.4, 0, 5.0), 1.7, 2.3, 'fur', f'ear{d}', n=7); m.taper((-.4, 0, 5.0), (-.8, 0, 10.0), 2.3, .7, 'fur', f'ear{d}', n=9, mats=lambda t: 'fonce' if t > .66 else 'fur')
                m.taper((1.2, 0, 1.2), (1.2, 0, 5.0), .9, 1.4, 'rose', f'ear{d}', n=5); m.taper((1.2, 0, 5.0), (.2, 0, 8.4), 1.4, .5, 'rose', f'ear{d}', n=6)
        pompon(m, (.6-P['lag']*.3, P['sway']*.4, 6.6+q*.4), 2.5, 'tuft', 46, -.25, 1.45)
        for k in range(3): pompon(m, (-3.4-k*1.4, 0, 4.4-k*2.4), 1.5-.15*k, 'crin', 20, -.2, 1.5)
    for i, (f, d) in enumerate(((2.0, 1), (2.0, -1), (-5.2, 1), (-5.2, -1))):
        if sl: m.ell((f+3.0, d*3.5, 1.2), (2.2, 1.5, 1.2), 'fur', f'l{i}'); m.ell((f+4.8, d*3.5, 1.1), (1.0, 1.4, 1.05), 'fonce', f'l{i}'); continue
        leg(m, f, d*2.7, 5.2+bob, 1.7, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'fonce', amp=2.3, lift=1.8)
    frimousse(m, H, P, f=.80, s=.52, u=.20, bs=.76, bu=-.10)


def blizzard(m, P):
    with m.push(scale=(1.04, 1.04, 1.04)): return _blizzard(m, P)


def _blizzard(m, P):
    """grand loup blanc : le vent ne quitte jamais son pelage."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; z = 10.4+bob; w2 = P['ph2']*2*pi if not sl else b*2
    dos = lambda k: lambda f, s, u: [((u > .52+.12*np.sin(f*6+k)), 'gris'), ((u < -.55), 'ombre')]
    def meches(A, n, L, r, part, ec=1.0, base=0):
        for k in range(n):
            y = (k-(n-1)/2)/((n-1)/2 or 1); wv = sin(w2+k*1.3)*.8; m.taper((A[0]-abs(y)*.6, A[1]+y*ec, A[2]-abs(y)*abs(y)*ec*.7), (A[0]-L-wv*.6, A[1]+y*ec*1.35+wv*.4, A[2]-abs(y)*ec*.8+1.2+wv+base), r, .45, 'fur' if k % 2 else 'fur2', part, n=10, bend=(0, 0, .8), mats=lambda t, k=k: 'glace' if t > .78 else 'fur' if k % 2 else 'fur2')
    if sl:
        m.ell((-1.0, 0, 4.6+b*.4), (7.8, 6.2, 4.7+b*.4), 'fur', 'body', pat=dos(0)); m.taper((-7.6, -2, 2.8), (6.4, 6.8, 2.2), 1.8, 1.2, 'fur', 'tail', n=18, bend=(-3.0, 5.0, .6), mats=lambda t: 'glace' if t > .82 else 'fur'); meches((3.6, 0, 7.6), 5, 5.4, 1.7, 'crin', 3.6)
        with m.push((6.0, -1.0, 5.8+b*.2), ('s', 8)): H = loupblanc(m, 0)
    else:
        m.ell((-4.0, 0, z-.2+b*.2), (6.4, 4.0, 4.0+b*.25), 'fur', 'body', pat=dos(0)); m.ell((2.4, 0, z+.6), (4.8, 4.7, 5.3), 'fur', 'body', pat=dos(1.4))
        sw = P['sway']*2.4-sin(w)*2.0*P['walk']
        q_ = P['air']; D = (-14.6, 2.6+sw*1.0, z+4.6+q_*2)
        queue_souple(m, (-7.8, 0, z+.8), (-12.0, sw*.1, z-.6), (-15.0, 1.2+sw*.5, z+.8+q_), D, lambda t: 2.3+.7*sin(pi*min(1, t*1.2))-1.0*max(0, t-.7)/.3, lambda t: 'fur' if t < .5 else 'fur2', n=18, fondu=.24)
        for k in range(4): y = (k-1.5)/1.5; m.taper((D[0]+.6, D[1]+y*.8, D[2]-.8), (D[0]-1.6+abs(y)*.6+sin(w2+k)*.5, D[1]+.8+y*1.9, D[2]+3.4-abs(y)*1.2+sin(w2*1+k)*.6), 1.5, .5, 'fur2', 'tail', n=6, mats=lambda t: 'glace' if t > .45 else 'fur2')
        meches((3.6, 0, z+5.4), 7, 8.0, 2.0, 'crin', 4.0); meches((5.8, 0, z+7.2+b*.3), 5, 6.4, 1.7, 'crin2', 3.4, .8)
        for k in range(5): y = (k-2)/2; m.taper((5.6, y*2.6, z+2.0), (6.2-P['walk']*1.6, y*3.0, z-3.4+abs(y)), 1.6, .5, 'fur' if k % 2 else 'fur2', 'jabot', n=6)
        with m.push((8.2, 0, 17.2+bob+b*.6-P['walk']*2.2), ('s', -4-q*14+sin(w*2)*3*P['walk'])): H = loupblanc(m, P['lag'])
        for i, (f, d) in enumerate(((3.4, 1), (3.4, -1), (-7.4, 1), (-7.4, -1))): leg(m, f, d*2.7, 8.4+bob, 1.7, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'ombre', amp=3.6, lift=2.4, fr=1.9)
    eyes(m, H, P, f=.78, s=.52, u=.20, kind='fierce', col='iris')


def loupblanc(m, lag):
    H = m.ell((0, 0, 0), (4.9, 5.3, 4.6), 'fur', 'head', pat=lambda f, s, u: [((np.abs(s) < .16) & (u > .15), 'gris'), ((u > .62), 'gris')])
    m.taper((3.0, 0, -1.0), (8.0, 0, -1.8), 2.5, 1.5, 'fur', 'snout', n=8, pat=lambda f, s, u: [((np.abs(s) < .3) & (u > .4), 'gris'), ((u < -.5), 'ombre')]); m.ell((9.2, 0, -1.2), (1.0, 1.35, .95), 'ligne', 'nose')
    for d in S2:
        m.taper((-1.0, d*3.4, 2.8), (-2.2-lag, d*4.8, 8.6), 2.1, .5, 'fur', f'ear{d}', n=9, mats=lambda t: 'gris' if t > .6 else 'fur'); m.taper((0, d*3.5, 3.4), (-1.1-lag, d*4.5, 6.8), 1.1, .5, 'ombre', f'ear{d}', n=5)
        for k in (0, 1): m.taper((-.2, d*4.2, -.6-k*1.4), (-3.0, d*(7.4-k*.8), -2.2-k*1.8), 1.8, .5, 'fur' if k else 'fur2', f'jaw{d}', n=6)
    return H


def grelot(m, P):
    """souris des neiges, une boule de neige au bout de la queue."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.8*P['walk']; lo = -.8 if sl else 0; z = 5.4+bob+lo; v = P['sway']*1.6+sin(w)*1.6*P['walk']
    m.ell((-1.8, 0, z+b*.2), (5.4, 5.0, 4.5+b*.35), 'fur', 'body', pat=lambda f, s, u: [((f > .3) & (np.abs(s) < .6), 'blanc')])
    T = [(-6.4, 0, z-1.6), (-11.0, v*.5, z-2.0+q*2), (-12.0, v, z+5.0+q*2), (-8.8, v*1.4, z+7.6+q*3)] if not sl else [(-6.2, -1, 2.0), (-8.4, 5.4, 1.4), (-1.6, 8.0, 1.4), (3.4, 6.6, 2.2)]
    for i in range(22): t = i/21; u = 1-t; m.ell(tuple(u**3*T[0][k]+3*u*u*t*T[1][k]+3*u*t*t*T[2][k]+t**3*T[3][k] for k in range(3)), .85-.2*t, 'rose', 'tail')
    m.ell(T[3], 2.4, 'neige', 'boule', pat=lambda f, s, u: [((np.sin(f*6)*np.sin(s*6)*np.sin(u*6+1) > .35), 'ombre')])
    with m.push((2.8, 0, 10.2+bob+b*.6+lo*1.6), ('f', P['sway']*6), ('s', (4 if sl else 0)-q*7)):
        H = m.ell((0, 0, 0), (5.8, 6.5, 5.4), 'fur', 'head', pat=lambda f, s, u: [((f > .25) & (u < -.24), 'blanc')])
        for d in S2:
            with m.push((-1.2, d*4.4, 3.6), ('f', -d*(28+P['lag']*9-q*8)), ('u', d*14)): m.ell((0, d*.6, 3.0), (1.4, 3.9, 3.9), 'fur', f'ear{d}', pat=lambda f, s, u: [((f > .1) & (s*s+u*u < .58), 'rose')])
        m.taper((4.6, 0, -1.2), (6.6, 0, -1.6), 1.6, .8, 'blanc', 'snout', n=4); m.ell((7.2, 0, -1.3), (.7, .9, .7), 'rose2', 'nose')
    for d in S2: m.taper((2.6, d*2.8, z+.4), (4.8, d*1.4, z-.4+q*2.4), 1.0, .8, 'rose', f'ar{d}', n=4)
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); X = (1.0+sin(a)*2.0*P['walk']+(1.0 if sl else 0), d*2.8, .9+max(0, cos(a))*1.3*P['walk']-q*.4)
        m.taper((-.6, d*2.6, z-1.4), (X[0]-.6, d*2.7, X[2]+.7), 2.4, 1.5, 'fur', f'cu{d}', n=6); m.ell(X, (2.5, 1.3, .9), 'rose', f'ft{d}')
    frimousse(m, H, P, s=.50, u=.10, bs=.72, bu=-.20)


def rictus(m, P):
    """hyene des cendres : elle rit, et on ne sait jamais de quoi."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -5.6 if sl else 0; z = 9.4+bob+lo; v = P['sway']*.6+P['lag']*1.0
    tach = lambda k: lambda f, s, u: [((np.sin(f*8+k)*np.sin(np.arctan2(s, u)*4.5+k*2+f*2) > .72), 'braise'), ((np.sin(f*8+k)*np.sin(np.arctan2(s, u)*4.5+k*2+f*2) > .38) & (u > -.6), 'tache'), ((u < -.6), 'sombre')]
    m.ell((-4.4, 0, z-.8+b*.2), (5.8, 4.1, 4.0+b*.25), 'cendre', 'body', pat=tach(0)); m.ell((2.2, 0, z+1.4+b*.2), (4.9, 4.7, 5.3), 'cendre', 'body', pat=tach(1.8))
    m.taper((-9.4, 0, z-.4), (-13.0, v*1.8, z-3.0+q*5), 1.0, 1.4, 'cendre', 'tail', n=6, mats=lambda t: 'sombre' if t > .5 else 'cendre'); m.taper((4.4, 0, z+3.4), (7.0, 0, z+6.2), 3.3, 2.8, 'cendre', 'neck', n=5, pat=tach(3))
    for k in range(9): f = 7.2-k*1.5; h = z+8.4-.55*k-.08*(k-1)**2*.6; m.taper((f, 0, h-1.6), (f-1.8-v*.5, (k % 2-.5)*1.4+v*.3, h+2.2+b*.4+q*.8-k*.15), 1.3, .4, 'sombre' if k % 2 else 'crin', 'crin', n=6)
    with m.push((9.0, 0, z+6.8+b*.5-(2.4 if sl else 0)), ('s', (10 if sl else 0)-q*8+sin(w*2)*4*P['walk']), ('f', P['sway']*8)):
        H = m.ell((0, 0, 0), (4.7, 5.1, 4.5), 'cendre', 'head', pat=lambda f, s, u: [((np.sin(s*7)*np.sin(f*6+1) > .5) & (u > .2), 'tache'), ((f > .55) & (u < .1), 'sombre')])
        m.taper((3.0, 0, -.6), (6.6, 0, -1.2), 2.8, 2.2, 'sombre', 'snout', n=6); m.ell((8.2, 0, -.4), (1.1, 1.7, 1.0), 'ligne', 'nose'); o = 0 if sl else (.7+.5*b+1.1*q)
        with m.push((2.8, 0, -2.0), ('s', o*9)): m.taper((0, 0, -.6), (4.0, 0, -.7), 2.2, 1.7, 'sombre', 'mach', n=5)
        if not sl:
            m.ell((5.0, 0, -2.5-o*.2), (2.6, 2.3, .7+o*.35), 'gueule', 'gueule')
            for d in S2:
                for k in range(4): m.taper((7.2-k*1.1, d*(1.5+k*.22), -1.9), (7.2-k*1.1, d*(1.6+k*.22), -3.1-(.6 if k == 1 else 0)), .5, .3, 'dent', 'dent', n=3)
                m.taper((3.6, d*2.9, -2.2), (2.0, d*3.6, -.4), .5, .35, 'ligne', 'sourire', n=5)      # commissures relevees
        for d in S2: m.ell((-1.4, d*4.3, 3.6), (1.3, 2.1, 2.3), 'cendre', f'ear{d}', pat=lambda f, s, u: [((f > .15) & (s*s+u*u < .5), 'sombre')])
    for i, (f, d) in enumerate(((3.4, 1), (3.4, -1), (-7.0, 1), (-7.0, -1))):
        if sl: m.ell((f+2.8, d*3.6, 1.2), (2.8, 1.4, 1.2), 'sombre', f'l{i}'); continue
        leg(m, f, d*2.7, (8.4 if f > 0 else 6.6)+bob, 1.6, 'cendre', P, (0, .5, .5, 0)[i], f'l{i}', 'sombre', amp=3.2, lift=2.2, fr=1.7)
    Q = dict(P); Q['eye'] = 'closed' if P['eye'] == 'closed' else 'open'; eyes(m, H, Q, f=.74, s=.56, u=.30, kind='fierce', col='iris')


def etincelle(m, P):
    """colibri : on voit d'abord une lueur, et ensuite l'oiseau."""
    b = P['br']; sl = P['sleep']; q = P['air']; w2 = P['ph2']*2*pi; bat = parite(P) if not sl else 0; z = (10.4+sin(w2)*.8) if not sl else 5.4+b*.2
    gorge = lambda f, s, u: [((f > .20) & (u > -.15) & (np.sin(u*14+np.abs(s)*4) > .2), 'gorge'), ((f > .20) & (u > -.15), 'gorge2'), ((f > .1), 'creme'), ((np.sin(f*9)*np.sin(np.arctan2(s, u)*6) > .5), 'reflet')]
    with m.push((0, 0, z), ('s', -34+22*P['walk']-q*12 if not sl else -18), ('f', P['sway']*6)):
        m.ell((0, 0, 0), (4.0, 3.7, 4.0), 'metal', 'body', pat=gorge); m.ell((-3.0, 0, -.4), (3.6, 2.7, 2.9), 'metal', 'body', pat=lambda f, s, u: [((u < -.2), 'creme'), ((np.sin(f*9)*np.sin(np.arctan2(s, u)*6) > .5), 'reflet')])
        for k in range(5): y = (k-2)/2; m.taper((-5.4, y*.8, -.4), (-10.6+abs(y)*1.4, y*(2.0+2.6*q+.5*b), -1.0), 1.0, .6, 'queue' if k % 2 else 'metal', 'tail', n=8, mats=lambda t, k=k: 'gorge2' if t > .8 else 'queue' if k % 2 else 'metal')
        for d in S2:
            if sl: m.ell((-2.0, d*3.0, .6), (4.4, .9, 2.0), 'aile', f'ai{d}', ('s', 8)); continue
            with m.push((-.2, d*2.8, 1.6), ('s', 26), ('f', d*(44 if bat else -26)), ('u', -d*(8 if bat else -14))):
                m.taper((0, 0, 0), (-.6, d*3.2, 0), 1.3, 1.2, 'metal', f'ai{d}', n=4)
                for k in range(5): m.taper((-.2-k*.5, d*(1.2+k*.1), 0), (-1.0-k*1.5, d*(12.0-k*1.7), -.2), 1.05, .55, 'aile' if k % 2 else 'aile2', f'ai{d}', n=12)
    with m.push((2.6 if not sl else 2.2, 0, z+4.2+b*.4-(1.2 if sl else 0)), ('s', (4 if sl else 0)-q*10), ('u', P['sway']*16)):
        H = m.ell((0, 0, 0), (3.9, 4.0, 3.7), 'metal', 'head', pat=lambda f, s, u: [((f > .3) & (u < -.30), 'gorge'), ((u > .4) & (np.sin(s*8)*np.sin(f*8) > .3), 'reflet')]); m.taper((3.4, 0, -.2), (11.4, 0, .2), .85, .45, 'bec', 'beak', n=12)
        for d in S2: m.ell((1.6, d*3.4, .9), (1.2, .7, .5), 'creme', 'head')
    if not sl:
        for d in S2: m.taper((-1.2, d*1.4, z-3.4), (-.2, d*1.6, z-5.0+q*.6), .55, .45, 'bec', f'ft{d}', n=4)
    eyes(m, H, P, f=.70, s=.72, u=.12, kind='eyeB', col='iris')


def gravier(m, P):
    with m.push(scale=(1.04, 1.04, 1.04)): return _gravier(m, P)


def _gravier(m, P):
    """crapaud entierement fait comme un tas de cailloux."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.4*P['walk']; lo = -.8 if sl else 0; z = 5.2+bob+lo
    grain = lambda k: lambda f, s, u: [((np.sin(f*11+k)*np.sin(s*10+k*2)*np.sin(u*9+k) > .40), 'grain'), ((u < -.5), 'ventre')]
    m.ell((-2.0, 0, z+b*.2), (7.2, 7.0, 4.9+b*.3), 'roche', 'body', pat=grain(0)); m.ell((3.2, 0, z+1.0+b*.3), (5.6, 6.9, 4.4), 'roche', 'body', pat=grain(2))
    H = m.ell((4.0, 0, z+1.4+b*.3), (5.6, 6.7, 3.8), 'roche', 'head', pat=lambda f, s, u: [((np.abs(u+.16-.12*s*s) < .075) & (f > -.1), 'ligne'), ((u < -.22), 'ventre'), ((np.sin(f*11)*np.sin(s*10+1) > .62), 'grain')])
    m.ell((5.0, 0, z-1.8+b*.3), (4.2+1.2*b, 5.2+.8*b, 2.2+1.3*b), 'gorge', 'gorge')
    cail = ((-.6, 2.6, 5.2, 1.9), (-3.0, -.4, 5.4, 2.3), (-1.0, -3.2, 4.8, 1.7), (-5.2, 2.6, 4.0, 1.9), (-5.6, -2.8, 3.8, 1.7), (-3.2, 4.8, 3.4, 1.5), (-3.0, -5.2, 3.2, 1.6), (-7.4, .2, 2.8, 1.8), (1.6, 0, 5.2, 1.5), (-6.8, 4.4, 1.4, 1.3), (-7.0, -4.4, 1.2, 1.3), (1.0, 5.4, 3.4, 1.2), (1.2, -5.6, 3.2, 1.2))
    for k, (f, s, u, r) in enumerate(cail): m.ell((f, s, z+u-.7+b*.25), (r*1.15, r, r*.82), ('galet1', 'galet2', 'galet3')[k % 3], f'g{k}', pat=(lambda k: lambda f, s, u: [((np.abs(u-.2+f*.2) < .10), 'grain')] if k % 4 == 0 else [])(k))
    for k, (f, s, u) in enumerate(((-1.8, 1.2, 6.2), (-4.4, -1.4, 5.6), (-4.4, 1.0, 5.2))): m.ell((f, s, z+u-.7+b*.25), (1.3, 1.2, .8), 'mousse', f'mo{k}'); m.taper((f, s, z+u-.4), (f-.3+P['sway']*.3, s+.3, z+u+1.8), .5, .35, 'mousse', f'mo{k}', n=4)
    E = {}
    for d in S2: E[d] = m.ell((4.4, d*3.7, z+4.9+b*.3-(.6 if P['eye'] == 'closed' else 0)), (2.3, 2.1, 2.1), 'roche', f'oe{d}', pat=lambda f, s, u: [((u > .55), 'galet2')])
    for d in S2: m.decal(E[d], (.86, d*.14, .16), 'closed' if P['eye'] == 'closed' else 'fierce', None if P['eye'] == 'closed' else 'iris')
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*1.4*P['walk']; df = sin(a)*1.6*P['walk']
        m.taper((3.2, d*5.4, z-1.6), (5.2+df+q*2.2, d*7.4, 1.4+du-q*.4), 1.9, 1.5, 'roche', f'av{d}', n=5)
        for t in (-1, 0, 1): m.taper((5.2+df+q*2.2, d*7.4, 1.0+du-q*.4), (7.6+df+q*2.2, d*7.4+t*1.4, .6+du-q*.4), .8, .5, 'galet1', f'av{d}', n=4)
        if q < .25: m.ell((-4.8-df*.6, d*6.6, 3.0+du*.5), (4.6, 2.4, 2.9), 'roche', f'ar{d}', pat=grain(4+d)); m.ell((-1.4-df*.6, d*7.6, 1.0+du*.4), (3.2, 1.6, .95), 'galet1', f'ar{d}')
        else: m.taper((-5.0, d*5.0, z-1.0), (-9.4*q-3.0, d*6.8, 2.2), 2.6, 1.6, 'roche', f'ar{d}', n=7); m.taper((-9.4*q-3.0, d*6.8, 2.2), (-12.0*q-3.0, d*7.6, .6), 1.4, .8, 'galet1', f'ar{d}', n=5)


def cortege(m, P):
    """mille-pattes : une vague de petits pas."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; N = 15; pts = []
    if sl:
        for i in range(N): t = i/(N-1); a = -t*1.75*2*pi+.4; r = 2.4+5.4*t; pts.append((cos(a)*r, sin(a)*r, 3.4-1.0*t+b*.2, a-pi/2))
    else:
        for i in range(N):
            t = i/(N-1); x = 8.0-22.5*t; y = 2.9*sin(t*2.2*pi-w+.5)*min(1, .3+t*1.6)+P['sway']*1.0*(1-t); h = 3.6+3.6*max(0, 1-t*4.2)**1.4*(1-.5*P['walk'])+q*2.0*sin(t*pi)+.35*sin(t*9-w*2)*P['walk']; pts.append((x, y, h, 0))
    seg = lambda i: lambda f, s, u: [((np.abs(f) > .66), 'joint'), ((np.abs(s) < .20) & (u > .2) & (i % 2 == 0), 'point'), ((u > .55) & (f > -.2) & (f < .3) & (s > .1), 'eclat'), ((u < -.45), 'joint')]
    for i, (x, y, h, a) in enumerate(pts[1:], 1):
        r = 2.5*(1-.42*(i/(N-1))**2.4)
        with m.push((x, y, h), ('u', a*180/pi if sl else 0)):
            m.ell((0, 0, 0), (1.45, r, r*.92), 'laque' if i % 2 else 'laque2', f'sg{i%2}', pat=seg(i))
            for d in S2:
                if sl: m.taper((0, d*r*.8, -r*.5), (.3, d*(r+1.0), -h+.6), .5, .4, 'patte', f'p{i}{d}', n=4); continue
                ph = 2*pi*(P['ph']-i*.17+(.5 if d > 0 else 0)); m.taper((0, d*r*.8, -r*.4), (sin(ph)*1.3*P['walk'], d*(r+2.3), -h+.6+max(0, cos(ph))*1.4*P['walk']+q*.8), .6, .42, 'patte', f'p{i}{d}', n=7, bend=(0, d*.5, 1.2))
    x, y, h, a = pts[0]
    with m.push((x+.6, y, h+.5+b*.3), ('u', a*180/pi+90*0 if sl else P['sway']*8), ('s', (8 if sl else 0)-q*10)):
        H = m.ell((0, 0, 0), (3.5, 4.0, 3.4), 'laque', 'head', pat=lambda f, s, u: [((u > .60) & (f < .5), 'point')])
        for d in S2:
            v = sin(w+d)*.8*P['walk']+P['sway']*.8; m.taper((1.8, d*1.6, 2.4), (6.0, d*4.4+v, 6.2+P['lag']-(2.6 if sl else 0)), .6, .45, 'patte', f'ant{d}', n=9, bend=(-.6, d*.4, 1.2)); m.ell((6.2, d*4.5+v, 6.4+P['lag']-(2.6 if sl else 0)), .95, 'point', f'ant{d}'); m.taper((3.0, d*1.2, -1.6), (4.4, d*.8, -2.4), .7, .4, 'patte', f'mand{d}', n=3)
    eyes(m, H, P, f=.78, s=.56, u=.14, kind='eyeB', col='iris')


# ------------------------------------------------------------------ lot 15
def loupiote(m, P):
    """luciole qui respire de la lumiere."""
    b = P['br']; sl = P['sleep']; q = P['air']; w2 = P['ph2']*2*pi; bat = parite(P) if not sl else 0; z = (8.6+sin(w2)*.8) if not sl else 4.6+b*.2; fort = b > .5 or q > .3 or (P['walk'] and sin(w2) > 0); L1, L2 = ('lum1', 'lum2') if fort else ('lum2', 'lum3')
    with m.push((0, 0, z), ('s', 4*P['walk']-q*3), ('f', P['sway']*5)):
        for i, (f, r, u) in enumerate(((-3.6, 3.9, -.6), (-5.8, 3.7, -1.2), (-7.9, 2.9, -1.9))): m.ell((f, 0, u), (2.3, r, r*.95), L1 if i % 2 == 0 else L2, f'abdo{i%2}', pat=lambda f, s, u: [((u > .30) & (f > -.2) & (s > .1) & (s < .5), 'eclat')])
        m.ell((-.6, 0, .4), (3.8, 4.3, 4.0), 'corps', 'body')
        for d in S2:
            with m.push((.2, d*1.6, 3.4), ('f', d*(34 if bat else 12)), ('u', -d*(30 if bat else 18))): m.ell((-4.4, d*2.2, .6), (5.2, 2.1, .8), 'voile', f'vo{d}', pat=lambda f, s, u: [((np.abs(np.sin(f*4+s*2)) < .22), 'nerv')])
            with m.push((1.0, d*1.2, 3.2), ('f', d*(20+q*20)), ('u', -d*(26+q*16))): m.ell((-3.2, d*1.4, .8), (4.4, 1.9, 1.2), 'elytre', f'el{d}', pat=lambda f, s, u: [((s*d > .45), 'corps')])
        with m.push((4.2, 0, 2.6+b*.4), ('f', P['sway']*4)):
            H = m.ell((0, 0, 0), (5.7, 6.4, 5.4), 'tete', 'head', pat=lambda f, s, u: [((f > .15) & ((np.abs(s)-.44)**2/.125+(u-.20)**2/.22 < 1), 'lum1')]); m.ell((-2.2, 0, 1.8), (4.8, 6.1, 4.8), 'elytre', 'capuche')
            for d in S2:
                T = (3.4+P['lag']*-1.0, d*(5.4+q), 10.4-P['lag']*.8); m.taper((1.0, d*2.0, 4.6), T, .75, .6, 'corps', f'ant{d}', n=11, bend=(-.8, d*.2, 1.2)); m.ell(T, 1.35, L1, f'ant{d}')
        for i in range(3):
            for d in S2: m.taper((2.0-i*1.7, d*2.6, -2.6), (2.6-i*1.9-P['walk']*1.0, d*(3.4+q*.6), -5.0 if not sl else -3.9), .7, .6, 'corps', f'pt{i}{d}', n=5)
    frimousse(m, H, P, f=.80, s=.48, u=.32, bf=.78, bs=.68, bu=.02)


def toctoc(m, P):
    with m.push(scale=(1.12, 1.12, 1.12)): return _toctoc(m, P)


def _toctoc(m, P):
    """pic epeiche : grands aplats bien separes pour rester lisible en petit."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.2*P['walk']; lean = sin(w)*8*P['walk']; lo = -1.4 if sl else 0; coup = 14*b if P['anim'] == 'idle' else 0
    with m.push((0, 0, bob+lo), ('f', lean)):
        m.ell((-1.0, 0, 6.6+b*.1), (4.8, 5.0, 5.2), 'noir', 'body', ('s', 12), pat=lambda f, s, u: [((f > .02) & (np.abs(s) < .86), 'creme'), ((f > .0) & (u < -.42), 'rouge')])
        for k in (-1, 0, 1): m.taper((-4.4, k*1.0, 4.4), (-9.4, k*1.5+P['sway']*.4, 2.0+q*2.4), 1.5, .8, 'noir', 'tail', n=7)
        for d in S2:
            if P['vol']: voile(m, P, d, (-1.0, 3.4, 9.2), 'noir', 'blanc', 'noir', .85); continue
            with m.push((-1.0, d*4.0, 9.4), ('f', d*(P['flap']*104 if P['anim'] == 'hop' else 2)), ('s', 16)):
                m.ell((-1.0, d*.8, -2.6), (4.0, 1.5, 4.0), 'noir', f'wing{d}', pat=lambda f, s, u: [((f+.02)**2/.20+(u-.22)**2/.16 < 1, 'blanc')]); m.taper((-2.0, d*.8, -4.6), (-5.6, d*.6, -6.4), 1.5, .7, 'noir', f'wing{d}', n=6)
        with m.push((1.4, 0, 13.4-(1.0 if sl else 0)), ('s', (6 if sl else coup)-q*3)):
            H = m.ell((0, 0, 0), (5.8, 6.4, 5.5), 'blanc', 'head', pat=lambda f, s, u: [((f < -.34), 'noir'), ((u > .42) & (f < .52), 'rouge'), ((np.abs(u+.52+.25*f) < .13) & (np.abs(s) > .30), 'noir')])
            m.taper((4.8, 0, -.8), (11.8, 0, -1.6), 1.8, .55, 'bec', 'beak', n=10); m.taper((4.6, 0, -1.9), (9.6, 0, -2.1-q*1.4), 1.1, .45, 'bec2', 'beak', n=8)
            for j in (-1, 0, 1): m.taper((-3.0, j*1.6, 4.0-abs(j)*.4), (-6.4-P['lag'], j*2.4+P['sway']*.6, 4.6-abs(j)*.8+q*1.2), 1.6, .6, 'rouge', 'crete', n=5)      # petit toupet couche sur la nuque
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); df = sin(a)*1.9*P['walk']; du = max(0, cos(a))*1.8*P['walk']-q*.7
        m.taper((-.2, d*2.0, 3.2+lo*.5), (.6+df*.8, d*2.4, 1.2+du), 1.0, .9, 'bec', f'ft{d}', n=5)
        for t in (-1, 1): m.taper((.6+df, d*2.4, .9+du), (3.2+df, d*2.4+t*1.1, .7+du), .8, .55, 'bec', f'ft{d}', n=4)
    frimousse(m, H, P, f=.78, s=.56, u=.10, bs=.74, bu=-.22)


def lagune(m, P):
    """tortue marine ; sur sa carapace, l'eau bouge comme dans un lagon."""
    b = P['br']; sl = P['sleep']; q = P['air']; w2 = P['ph2']*2*pi*(2 if P['anim'] == 'hop' else 1); z = (6.8+sin(w2)*.6) if not sl else 3.8+b*.2; ond = P['ph2']*2*pi
    def lagon(f, s, u):
        r = np.sqrt(f*f+s*s); x = np.sin(f*6.4+np.sin(s*5+ond)*1.1)+np.sin(s*6.8+np.sin(f*5-ond)*1.1)
        return [((r <= .52), 'profond'), ((np.abs(x) < .30), 'reflet'), ((r > .80), 'ecume'), ((r > .90), 'sable'), ((u < -.12), 'ventre')]
    with m.push((0, 0, z), ('s', -sin(w2)*4-q*5), ('f', P['sway']*5)):
        m.ell((-1.2, 0, 0), (8.6, 7.6, 4.4+b*.2), 'eau', 'body', pat=lagon)
        fl = sin(w2)*3.0+q*3.0 if not sl else -1.6
        for d in S2:
            m.taper((4.2, d*4.8, -.8), (1.4, d*12.6, -1.4+fl), 2.2, .9, 'peau', f'nag{d}', n=12, bend=(2.6, 0, .4), pat=lambda f, s, u: [((np.sin(f*7)*np.sin(s*7+1) > .45), 'tache')]); m.taper((-6.6, d*3.8, -.8), (-10.4, d*7.0, -1.2+fl*.5), 1.6, .7, 'peau', f'arr{d}', n=6)
        m.taper((-8.8, 0, -.4), (-11.4, sin(w2)*.6, -.4), 1.0, .5, 'peau', 'tail', n=4)
        with m.push((9.0, 0, 2.6+b*.4), ('s', (6 if sl else 0)+sin(w2+1)*2)):
            H = m.ell((0, 0, 0), (4.9, 5.4, 4.6), 'peau', 'head', pat=lambda f, s, u: [((u > .25) & (np.sin(f*7+1)*np.sin(s*7) > .35), 'tache')]); m.taper((-4.4, 0, -1.4), (-1.4, 0, -.8), 2.6, 2.8, 'peau', 'neck', n=4); m.taper((4.0, 0, -.6), (5.4, 0, -1.8), 1.3, .8, 'ventre', 'bec', n=3)
    frimousse(m, H, P, f=.78, s=.56, u=.14, bs=.74, bu=-.18)


def cobalt(m, P):
    with m.push(scale=(1.06, 1.06, 1.06)): return _cobalt(m, P)


def _cobalt(m, P):
    """homard bleu, un sur deux millions, et il le sait."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w*2))*.5*P['walk']; lo = -1.4 if sl else 0; z = 5.0+bob+lo+b*.2; w2 = P['ph2']*2*pi
    grain = lambda k: lambda f, s, u: [((np.sin(f*10+k)*np.sin(s*9+k*2) > .55) & (u > -.2), 'clair'), ((u < -.45), 'ventre')]
    q2 = q*7
    for i in range(6):
        t = i/5; m.ell((-3.6-7.4*t, P['sway']*.6*t*t-sin(w)*.8*t*P['walk'], z-.4-1.4*t+q2*.10*t-(.6*t if sl else 0)), (1.75, 3.6-1.1*t, 3.0-1.0*t), 'bleu' if i % 2 else 'bleu2', f'ab{i%2}', pat=lambda f, s, u: [((f < -.55), 'fonce'), ((u < -.4), 'ventre')])
    E = (-11.6, P['sway']*.6-sin(w)*.8*P['walk'], z-2.2+q2*.10)
    for k in range(5): y = (k-2)/2; m.taper(E, (E[0]-4.6+abs(y)*1.4, E[1]+y*4.2, E[2]+.2+q*2.0), 1.1, 1.35, 'bleu' if k % 2 else 'bleu2', 'eventail', n=6, mats=lambda t, k=k: 'creme' if t > .84 else 'bleu' if k % 2 else 'bleu2')
    m.ell((1.2, 0, z), (5.8, 4.1, 3.7), 'bleu', 'body', pat=grain(1)); H = m.ell((5.4, 0, z+.8), (3.3, 3.4, 3.0), 'bleu', 'head', pat=grain(3)); m.taper((6.8, 0, z+2.4), (10.6, 0, z+3.4), .9, .35, 'clair', 'rostre', n=6)
    for i in range(4):
        for j, d in enumerate(S2):
            a = 2*pi*(P['ph']+.5*((i+j) % 2)); df = sin(a)*1.6*P['walk']; du = max(0, cos(a))*1.4*P['walk']-q*.6; f0 = 3.6-i*1.9; f1 = 4.6-i*2.9; kn = (f1*.9+df*.5, d*7.2, 4.6+lo*.7+du*.6); m.taper((f0, d*3.2, z-1.2), kn, .85, .75, 'fonce', f'pt{i}{d}', n=6); m.taper(kn, (f1+df, d*9.0, .6+du), .75, .45, 'bleu2', f'pt{i}{d}', n=6)
    for d in S2:
        gros = 1.16 if d > 0 else .94; up = q*5.0+(.6*b); A = (5.0, d*3.6, z-.2); B = (8.6, d*7.4, z-.4+up*.6); m.taper(A, B, 1.4, 1.5, 'fonce', f'br{d}', n=6); ou = .5+.7*b+q*1.6
        with m.push((10.6, d*7.4, z+.2+up-(.8 if sl else 0)), ('u', -d*12), ('s', -q*22), scale=(gros, gros, gros)):
            m.ell((1.2, 0, 0), (4.0, 2.8, 2.6), 'bleu', f'pi{d}', pat=grain(5+d)); m.taper((3.6, d*1.2, .2), (9.0, d*(.4+ou), .2), 1.9, .6, 'bleu', f'pi{d}', n=9, bend=(0, d*1.0, 0), mats=lambda t: 'creme' if t > .82 else 'bleu'); m.taper((3.4, -d*1.4, -.1), (8.0, -d*(.3+ou*.7), -.1), 1.3, .5, 'bleu2', f'pj{d}', n=8, bend=(0, -d*.9, 0), mats=lambda t: 'creme' if t > .82 else 'bleu2')
        v = sin(w2+d)*.9; m.taper((7.0, d*1.4, z+1.8), (13.0-P['walk']*3, d*(5.4+v), z+9.6-(6.0 if sl else 0)+q*1.0), .7, .55, 'corail', f'ant{d}', n=17, bend=(1.4, d*.4, 1.6))
        S = (7.0, d*2.4, z+3.6-(1.2 if P['eye'] == 'closed' else 0)); m.taper((6.2, d*1.8, z+2.0), S, .9, .8, 'bleu2', f'oe{d}', n=3); m.ell(S, (1.45, 1.4, 1.45), 'oeil' if P['eye'] != 'closed' else 'bleu', f'oe{d}', pat=lambda f, s, u: [((u > .15) & (f > .0) & (np.abs(s) < .45), 'eclat')] if P['eye'] != 'closed' else [])


def bambou(m, P):
    """bebe panda : il roule plus qu'il ne marche."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.1*P['walk']; lo = -2.2 if sl else 0; z = 6.4+bob+lo; roul = sin(w)*7*P['walk']
    with m.push((0, 0, 0), ('f', roul)):
        m.ell((-2.4, 0, z+b*.25), (5.9, 5.8, 5.1+b*.35), 'blanc', 'body', pat=lambda f, s, u: [((f > .22), 'noir')]); m.ell((-8.0, P['sway']*.6, z+.6), 1.9, 'blanc', 'tail')
        with m.push((3.2, 0, 11.8+bob+b*.6+lo*1.7), ('f', P['sway']*8-roul*.5), ('s', (4 if sl else 0)-q*4)):
            H = m.ell((0, 0, 0), (6.4, 7.5, 6.0), 'blanc', 'head', pat=lambda f, s, u: [((f > .2) & (((np.abs(s)-.50+.25*(u-.02))**2)/.060+(u-.04)**2/.125 < 1), 'noir')])
            for d in S2: m.ell((-1.0, d*5.4, 5.0-P['lag']*.5+q*.5), (1.5, 2.5, 2.4), 'noir', f'ear{d}')
            m.ell((5.2, 0, -2.0), (1.9, 2.6, 1.8), 'blanc', 'muz'); m.ell((6.9, 0, -1.3), (.8, 1.2, .75), 'ligne', 'nose')
            v = P['sway']*.8; m.taper((-.6, .6, 5.6), (-.8+v*.3, .9+v*.4, 8.0+q*.4), .65, .55, 'tige', 'brin', n=4)
            for d in S2: m.ell((-.8+v*.3, 1.0+v*.4+d*2.1, 8.6+q*.6), (1.2, 2.3, .8), 'feuille', f'brin{d}', ('f', d*(20+q*14)))
    for i, (f, d) in enumerate(((1.8, 1), (1.8, -1), (-5.2, 1), (-5.2, -1))):
        if sl: m.ell((f+(4.0 if f > 0 else .8), d*3.9, 1.5), (2.4, 1.9, 1.5), 'noir', f'l{i}'); continue
        leg(m, f, d*3.1, 5.0+bob, 2.1, 'noir', P, (0, .5, .5, 0)[i], f'l{i}', 'noir', amp=2.0, lift=1.6)
    frimousse(m, H, P, f=.82, s=.48, u=.06, bs=.74, bu=-.30)


def guingois(m, P):
    """dahu : deux pattes courtes d'un cote, parfait en pente, penche sur le plat."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.2*P['walk']; lo = -6.6 if sl else 0; z = 10.4+bob+lo; pen = 15 if not sl else 5; tan_ = math.tan(pen*pi/180)
    poil = lambda k: lambda f, s, u: [((u > .55) & (np.abs(s) < .42), 'fonce'), ((u < -.45), 'creme'), ((np.sin(np.arctan2(s, u)*12+f*5+k) > .74), 'fonce')]
    with m.push((0, 0, z), ('f', -pen+sin(w)*5*P['walk'])):
        m.ell((-2.6, 0, b*.2), (6.6, 4.5, 4.6+b*.3), 'poil', 'body', pat=poil(0)); m.ell((2.6, 0, .6), (4.2, 4.4, 4.9), 'poil', 'body', pat=poil(1)); m.taper((-8.8, 0, 1.8), (-11.0, P['sway'], 4.0+q), 1.3, .6, 'poil', 'tail', n=4, mats=lambda t: 'creme' if t > .5 else 'poil')
        m.taper((4.0, 0, 2.4), (6.6, 0, 6.0), 3.0, 2.6, 'poil', 'neck', n=6)
        with m.push((7.4, 0, 8.6+b*.5-(3.4 if sl else 0)), ('f', pen*.6+P['sway']*10), ('s', (8 if sl else 0)-q*6+sin(w*2)*3*P['walk'])):
            H = m.ell((0, 0, 0), (4.8, 5.1, 4.6), 'poil', 'head', pat=lambda f, s, u: [((np.abs(s) < .24) & (f > .1), 'creme'), ((np.abs(np.abs(s)-.52) < .20) & (f > .1) & (u < .34), 'fonce'), ((u < -.4), 'creme')])
            m.taper((3.4, 0, -1.2), (7.0, 0, -2.2), 2.6, 2.0, 'creme', 'snout', n=6); m.ell((8.6, 0, -1.8), (.9, 1.5, 1.0), 'ligne', 'nose'); m.taper((4.4, 0, -3.8), (3.6, P['sway']*.8, -7.4+(3 if sl else 0)), 1.2, .5, 'fonce', 'barbe', n=5)
            for d in S2:
                h = 7.4 if d > 0 else 5.4                                                 # meme les cornes sont de travers
                m.taper((-.6, d*1.8, 3.8), (-.8, d*3.0, 3.8+h), 1.2, .75, 'corne', f'corne{d}', n=8); m.taper((-.8, d*3.0, 3.8+h), (-3.4, d*3.4, 3.6+h), .75, .4, 'corne', f'corne{d}', n=5, bend=(0, 0, .8)); m.taper((-1.0, d*4.0, 1.8), (-2.0-P['lag'], d*(8.0+q*.6), 2.6+q*1.6), 1.4, .6, 'poil', f'ear{d}', n=6)
    for i, (f, d) in enumerate(((3.4, 1), (3.4, -1), (-6.2, 1), (-6.2, -1))):
        if sl: m.ell((f+2.4, d*3.8, 1.2), (2.8, 1.4, 1.2), 'fonce', f'l{i}'); continue
        top = z-1.6+d*2.6*tan_*1.0*(1); leg(m, f, d*2.6, top, 1.45, 'poil', P, (0, .5, .5, 0)[i], f'l{i}', 'fonce', amp=2.8, lift=2.2, fr=1.5)
    k = {'open': 'eyeB', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.76, d*.52, .16), k, 'iris' if k == 'eyeB' else None)




def perceneige(m, P):
    """narval : sa corne sort de la neige avant lui, comme la fleur."""
    b = P['br']; sl = P['sleep']; w2 = P['ph2']*2*pi*(2 if P['anim'] == 'hop' else 1); q = P['air']; z = (8.0+sin(w2)*.7) if not sl else 5.0+b*.3; tq = sin(w2-1)*(8+8*P['walk']+8*q) if not sl else 0
    dos = lambda k: lambda f, s, u: [((u > .05) & (np.sin(f*9+k)*np.sin(s*8+k*2)*np.sin(u*7+k) > .22), 'tache'), ((u > .48), 'gris'), ((u < -.35), 'blanc')]
    with m.push((0, 0, z), ('s', -sin(w2)*3-q*7), ('f', P['sway']*5)):
        H = m.ell((1.2, 0, 0), (7.2, 6.3, 5.5+b*.2), 'peau', 'body', pat=dos(0))
        with m.push((-4.6, 0, .2), ('s', tq)):
            m.taper((0, 0, 0), (-8.0, 0, .8), 4.2, 1.3, 'peau', 'tail', n=11, pat=dos(1.4))
            with m.push((-8.2, 0, .8), ('s', tq*1.3)):
                for d in S2: m.taper((.4, d*.4, 0), (-3.8, d*4.8, .5), 1.4, .7, 'gris', f'cau{d}', n=8, bend=(.8, 0, .4))
        fl = sin(w2+.6)*1.8+q*4
        for d in S2: m.taper((2.0, d*5.2, -2.6), (-1.2, d*8.6, -4.2+fl), 1.6, .8, 'gris', f'nag{d}', n=7)
        # la corne torsadee
        for i in range(24): t = i/23; r = 1.35*(1-t)+.45; m.ell((7.0+12.6*t, 0, 2.6+3.4*t), (r*.9, r, r), 'vert' if t < .12 else ('corne2' if i % 4 == 0 else 'corne'), 'corne')
    frimousse(m, H, P, f=.76, s=.56, u=.06, bf=.72, bs=.70, bu=-.20)


def congere(m, P):
    """bison blanc : la neige s'arrete sur lui et ne repart plus."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.8*P['walk']; lo = -4.6 if sl else 0; z = 9.4+bob+lo; v = P['sway']*.5
    poil = lambda k: lambda f, s, u: [((np.sin(np.arctan2(s, u)*10+f*4+k) > .62), 'ombre'), ((u < -.6), 'gris')]
    m.ell((-5.0, 0, z-1.0+b*.2), (5.8, 4.5, 4.6+b*.25), 'poil', 'body', pat=poil(0)); m.ell((1.6, 0, z+1.8+b*.3), (6.4, 6.0, 7.0+b*.2), 'laine', 'body', pat=poil(2))
    for k in range(18):
        a = 2*pi*k/18; m.taper((1.8+cos(a)*5.0, sin(a)*4.9, z-.6), (2.2+cos(a)*5.6, sin(a)*5.4, z-5.2+(k % 3)*.7+(2.6 if sl else 0)), 1.8, .7, 'laine' if k % 2 else 'ombre', 'frange', n=6)
    for k in range(6): m.ell((3.6-k*1.7, sin(k*2.3)*2.2, z+7.8-.24*(k-1)**2+b*.4), (2.2, 2.3, 1.5), 'neige', 'neige')
    m.taper((-10.2, 0, z+.8), (-12.6, v*2, z-2.6+q*5), .85, .7, 'poil', 'tail', n=5); m.ell((-12.8, v*2.2, z-3.4+q*5), (1.1, 1.1, 1.7), 'gris', 'tail')
    with m.push((8.2, 0, z+.4+b*.4-(.4 if sl else 0)), ('s', (4 if sl else 0)-q*5+sin(w*2)*3*P['walk']), ('f', P['sway']*5)):
        H = m.ell((0, 0, 0), (5.0, 5.4, 5.0), 'gris', 'head'); m.ell((-.8, 0, 3.0), (4.6, 5.0, 3.0), 'laine', 'toupet', pat=poil(4)); m.ell((3.8, 0, -2.2), (2.8, 3.4, 2.4), 'sombre', 'muz', pat=lambda f, s, u: [((np.abs(np.abs(s)-.40) < .12) & (np.abs(u-.25) < .2) & (f > .3), 'ligne')])
        for k in range(5): y = (k-2)/2; m.taper((3.0-abs(y)*1.4, y*3.0, -3.4), (3.2-abs(y)*1.4, y*2.6+v*.4, -8.0+abs(y)*1.4+(3.4 if sl else 0)), 1.2, .4, 'glace', 'barbe', n=8, mats=lambda t: 'eclat' if .3 < t < .5 else 'glace')
        for d in S2: m.taper((-.6, d*4.4, 2.4), (.4, d*7.8, 3.4), 1.5, 1.2, 'corne', f'corne{d}', n=5); m.taper((.4, d*7.8, 3.4), (1.4, d*8.0, 7.0), 1.2, .45, 'corne', f'corne{d}', n=6, bend=(0, d*.8, 0), mats=lambda t: 'sombre' if t > .6 else 'corne'); m.taper((-1.4, d*4.6, .2), (-2.4, d*7.4, -.8+q), 1.4, .6, 'laine', f'ear{d}', n=4)
    for i, (f, d) in enumerate(((3.6, 1), (3.6, -1), (-7.6, 1), (-7.6, -1))):
        if sl: m.ell((f+2.8, d*4.2, 1.3), (2.8, 1.7, 1.3), 'gris', f'l{i}'); continue
        leg(m, f, d*3.1, 6.4+bob, 1.9, 'gris', P, (0, .5, .5, 0)[i], f'l{i}', 'sombre', amp=2.6, lift=1.9)
    k = {'open': 'eyeB', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.76, d*.58, .16), k, 'iris' if k == 'eyeB' else None)


def coulee(m, P):
    with m.push(scale=(.94, .94, .94)): return _coulee(m, P)


def _coulee(m, P):
    """girafe : ses taches sont des plaques de lave refroidie, et ca luit encore dessous."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.9*P['walk']; lo = -9.4 if sl else 0; z = 14.0+bob+lo; vif = 'lave2' if (b > .5 or q > .3) else 'lave'
    def plaques(x0, r, pas=3.3, n=2.5, ax='u'):
        def pat(f, s, u):
            x = x0+(u if ax == 'u' else f)*r; an = np.arctan2(s, f if ax == 'u' else u)/pi*n; row = np.floor(x/pas); fx = x/pas-row; c_ = an+row*.5; fc = c_-np.floor(c_)
            return [((np.sin(row*2.7+np.floor(c_)*1.9) > .3), 'plaque2'), ((fx < .20) | (fc < .17), vif)]
        return pat
    m.ell((-3.0, 0, z+b*.2), (5.4, 4.0, 4.1+b*.25), 'plaque', 'body', pat=plaques(-3, 5.4, 3.4, 2.5, 'f')); m.ell((1.8, 0, z+.8+b*.2), (4.2, 4.0, 4.8), 'plaque', 'body', pat=plaques(2.6, 4.2, 3.4, 2.5, 'f'))
    m.taper((-8.0, 0, z+1.2), (-10.6, P['sway']*1.4, z-3.4+q*5), .75, .6, 'plaque2', 'tail', n=6); m.ell((-10.8, P['sway']*1.5, z-4.2+q*5), (1.1, 1.1, 1.8), vif, 'tail')
    A = (3.4, 0, z+3.4); hx = 8.2+P['walk']*1.6; B = (hx, P['sway']*1.4, z+14.6+b*.5-P['walk']*1.2+q*.6) if not sl else (3.0, 5.4, z+4.6)
    N = 15
    for i in range(N):
        t = i/(N-1); r = 2.9-1.1*t; p = tuple(A[k]+(B[k]-A[k])*t for k in range(3)) if not sl else (A[0]+4.4*sin(pi*t)-.4*t, 5.4*t*t, z+3.4+4.0*sin(pi*min(1, t*1.1))*.7); m.ell(p, (r, r*.95, r*1.05), 'plaque', 'neck', pat=plaques(t*13.0, r, 3.3, 1.5))
    for k in range(8): t = k/7; m.taper((A[0]+(B[0]-A[0])*t-2.3+.5*t, B[1]*t, A[2]+(B[2]-A[2])*t+.4), (A[0]+(B[0]-A[0])*t-4.0+.5*t-P['lag']*.6, B[1]*t, A[2]+(B[2]-A[2])*t+1.6), 1.0, .5, 'creme', 'crin', n=3) if not sl else None
    with m.push((B[0]+1.4, B[1], B[2]+2.0+(0 if not sl else -.6)), ('s', (10 if sl else 4)-q*8+sin(w*2)*4*P['walk']), ('f', P['sway']*6)):
        H = m.ell((0, 0, 0), (3.9, 4.2, 3.7), 'plaque', 'head', pat=lambda f, s, u: [((np.abs(s) < .12) & (u > .2), vif), ((u < -.3), 'creme')]); m.taper((2.6, 0, -1.0), (6.6, 0, -2.4), 2.4, 1.9, 'creme', 'snout', n=6, pat=lambda f, s, u: [((np.abs(np.abs(s)-.45) < .16) & (u > .25) & (f > .2), 'ligne')])
        for d in S2: m.taper((-.6, d*1.5, 3.0), (-1.0, d*2.0, 6.4), .85, .75, 'plaque2', f'oss{d}', n=5); m.ell((-1.0, d*2.0, 6.8), 1.25, vif, f'oss{d}'); m.taper((-1.0, d*3.2, 1.6), (-2.2-P['lag'], d*(6.8+q*.5), 2.4+q*1.4), 1.4, .55, 'creme', f'ear{d}', n=6)
    for i, (f, d) in enumerate(((3.2, 1), (3.2, -1), (-6.0, 1), (-6.0, -1))):
        if sl: m.ell((f+2.6, d*3.6, 1.1), (3.0, 1.3, 1.1), 'plaque2', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*3.4*P['walk']+(1.6 if f > 0 else -1.6)*q; du = max(0, cos(a))*2.8*P['walk']-q*.5; kn = (f+df*.4, d*2.5, 6.6+du*.7)
        m.taper((f, d*2.4, z-2.2), kn, 1.8, 1.25, 'plaque', f'l{i}', n=7, mats=lambda t: vif if .44 < t < .60 else 'plaque'); m.taper(kn, (f+df, d*2.6, 1.6+du), 1.2, 1.0, 'creme', f'l{i}', n=7); m.ell((f+df+.4, d*2.6, .95+du), (1.5, 1.3, 1.0), 'ligne', f'l{i}')
    k = {'open': 'eyeB', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.64, d*.74, .12), k, 'iris' if k == 'eyeB' else None)


def bourbe(m, P):
    """bebe hippopotame qui sort de son bain de boue chaude."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -2.0 if sl else 0; z = 6.4+bob+lo
    boue = lambda k, h: lambda f, s, u: [((u < h+.16*np.sin(np.arctan2(s, f)*5+k)), 'boue'), ((u > .52) & (f > -.2) & (f < .35) & (s > .08) & (s < .42), 'eclat')]
    m.ell((-2.6, 0, z+b*.25), (6.7, 5.9, 5.3+b*.35), 'peau', 'body', pat=boue(0, -.16)); m.taper((-8.8, 0, z+1.0), (-10.4, P['sway']*1.0, z+.2+q*1.6), 1.0, .7, 'peau', 'tail', n=3)
    with m.push((3.4, 0, 11.2+bob+b*.6+lo*1.8), ('f', P['sway']*6), ('s', (5 if sl else 0)-q*5)):
        H = m.ell((0, 0, 0), (6.3, 7.0, 5.7), 'peau', 'head', pat=lambda f, s, u: [((u > .62+.12*np.sin(s*8)), 'boue'), ((u > .36) & (u < .58) & (s > .12) & (s < .44) & (f > .2), 'eclat')])
        for d in S2: m.ell((-1.0, d*5.0, 4.8+P['lag']*-.4+q*.5), (1.1, 1.6, 1.8), 'peau', f'ear{d}', pat=lambda f, s, u: [((f > .15) & (s*s+u*u < .5), 'rose')])
        m.ell((5.0, 0, -2.4), (3.9, 5.5, 3.1), 'peau', 'muz', pat=lambda f, s, u: [((np.abs(np.abs(s)-.40) < .12) & (np.abs(u-.52) < .16) & (f > .0), 'ligne'), ((np.abs(u+.30-.12*s*s) < .08) & (f > .1), 'ligne'), ((u < -.36), 'rose')])
        if q > .2:
            m.ell((5.8, 0, -4.6), (3.0, 4.4, 1.7), 'rose', 'mach'); m.ell((6.6, 0, -3.9), (2.6, 3.4, 1.2), 'gueule', 'mach')
            for d in S2: m.taper((8.2, d*2.2, -4.4), (8.4, d*2.2, -3.0), .75, .5, 'dent', 'dent', n=3)
        elif not sl:
            for d in S2: m.ell((8.2, d*1.6, -3.7), (.5, .6, .6), 'dent', 'dent')
    for i, (f, d) in enumerate(((2.2, 1), (2.2, -1), (-6.0, 1), (-6.0, -1))):
        if sl: m.ell((f+(3.6 if f > 0 else .8), d*4.0, 1.3), (2.3, 1.9, 1.3), 'boue', f'l{i}'); continue
        leg(m, f, d*3.3, 4.6+bob, 2.1, 'boue', P, (0, .5, .5, 0)[i], f'l{i}', 'boue', amp=1.9, lift=1.5)
    frimousse(m, H, P, f=.80, s=.54, u=.24, bs=.80, bu=-.04)


def ficelle(m, P):
    """furet : un ressort avec une tete et une queue."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.5*P['walk']; arc = 2.6+.8*b+2.6*(.5+.5*sin(w))*P['walk']+q*3.4; ser = -1.6*(.5+.5*sin(w))*P['walk']
    if sl:
        for i in range(24): t = i/23; a = -.5+t*1.62*2*pi*.62; r = 6.2; m.ell((cos(a)*r-1.2, sin(a)*r, 3.0+b*.3), 3.0, 'fur' if t < .9 else 'brun', 'body', pat=lambda f, s, u: [((u < -.4), 'creme')])
        with m.push((4.4, -3.4, 5.6+b*.2), ('u', 26), ('s', 8)): H = furethead(m, 0)
    else:
        X0 = -9.6-ser; X1 = 3.2+ser*.6
        for i in range(20):
            t = i/19; m.ell((X0+(X1-X0)*t, P['sway']*.9*sin(pi*t)+sin(w)*.6*sin(2*pi*t)*P['walk'], 4.6+bob+arc*sin(pi*t)**1.2+1.4*t), (2.9, 3.0+.3*b, 3.0+.3*b), 'fur', 'body', pat=lambda f, s, u: [((u > .45), 'brun2'), ((u < -.4), 'creme')])
        sw = P['sway']*2.2-sin(w)*1.8*P['walk']; m.taper((X0-1.6, 0, 5.0+bob), (X0-9.0, sw, 6.6+q*3+.6*b), 1.7, 1.0, 'fur', 'tail', n=11, bend=(0, 0, -1.2), mats=lambda t: 'brun' if t > .45 else 'fur')
        with m.push((X1+3.0, P['sway']*.5, 11.0+bob+b*.5+q*.6), ('f', P['sway']*7), ('s', -q*4+sin(w)*3*P['walk'])): H = furethead(m, P['lag'])
        m.taper((X1-.4, 0, 6.6+bob), (X1+1.8, 0, 9.0+bob), 3.0, 3.2, 'fur', 'neck', n=4)
        for i, (f, d) in enumerate(((X1-.4, 1), (X1-.4, -1), (X0+.8, 1), (X0+.8, -1))): leg(m, f, d*2.0, 4.4+bob, 1.35, 'brun', P, (0, .12, .5, .62)[i], f'l{i}', 'brun', amp=1.9, lift=1.5)
    frimousse(m, H, P, f=.78, s=.52, u=.12, bs=.76, bu=-.20)


def furethead(m, lag):
    H = m.ell((0, 0, 0), (5.2, 6.1, 4.8), 'fur', 'head', pat=lambda f, s, u: [((f > .2) & (np.abs(u-.12) < .27) & (np.abs(s) > .16), 'masque'), ((f > .2) & (u < -.16), 'creme')])
    for d in S2: m.ell((-1.0, d*4.3, 3.6-lag*.4), (1.2, 1.9, 1.8), 'fur', f'ear{d}', pat=lambda f, s, u: [((f > .15) & (s*s+u*u < .5), 'rose'), ((u > .5), 'creme')])
    m.taper((4.0, 0, -1.0), (6.0, 0, -1.4), 1.9, 1.1, 'creme', 'snout', n=4); m.ell((6.8, 0, -1.0), (.8, 1.1, .75), 'nez', 'nose'); return H


def silex(m, P):
    with m.push(scale=(1.04, 1.04, 1.04)): return _silex(m, P)


def _silex(m, P):
    """tamanoir : raye comme une pierre taillee, avec des griffes qui vont avec."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.9*P['walk']; lo = -4.0 if sl else 0; z = 8.4+bob+lo; v = P['sway']*1.6-sin(w)*1.6*P['walk']
    def bande(f0):
        def pat(f, s, u):
            x = f+f0-.55*u; return [((np.sin(f*15+u*6) > .72), 'poil2'), ((np.abs(x) < .36) & (u > -.7), 'blanc'), ((np.abs(x) < .20) & (u > -.7), 'noir')]
        return pat
    m.ell((-3.2, 0, z+b*.2), (6.2, 4.4, 4.5+b*.25), 'poil', 'body', pat=lambda f, s, u: [((np.sin(f*15+u*6) > .72), 'poil2')]); m.ell((2.4, 0, z+.6+b*.2), (5.0, 4.4, 5.0), 'poil', 'body', pat=bande(-.1))
    # queue en panache de longues meches
    for k in range(9):
        y = (k-4)/4; T = (-19.6+abs(y)*2.4, v+y*3.2, z+1.6-abs(y)*2.4+q*4.0) if not sl else (3.0-abs(y)*2.0, 6.6+y*2.0, 3.0-abs(y)*.6)
        m.taper((-7.6, y*1.2, z+1.6-abs(y)*1.4), T, 2.2, .6, 'poil' if k % 2 else 'poil2', 'tail', n=15, bend=(0, 0, 3.0-2.4*abs(y)) if not sl else (-9.0, 3.0, .6), mats=lambda t, k=k: 'blanc' if .90 < t else 'noir' if .62 < t < .74 else 'poil' if k % 2 else 'poil2')
    for k in range(6): m.taper((5.0-k*1.8, 0, z+5.2-.12*k*k*.4), (3.0-k*1.9, (k % 2-.5)*.8+v*.1, z+7.4-.12*k*k*.4+q*.6), 1.2, .45, 'noir', 'crin', n=5)
    with m.push((6.2, 0, z+1.4+b*.4-(1.2 if sl else 0)), ('s', (16 if sl else 18)-q*20+sin(w*2)*5*P['walk']), ('u', P['sway']*9 if not sl else 20)):
        H = m.ell((.6, 0, 0), (3.7, 3.5, 3.3), 'poil', 'head'); m.taper((2.6, 0, -.2), (13.4, 0, -1.2), 2.6, 1.1, 'poil', 'snout', n=15, bend=(0, 0, .6), mats=lambda t: 'poil2' if t > .55 else 'poil'); m.ell((14.2, 0, -1.2), (.9, 1.1, .95), 'ligne', 'nose')
        if (b > .8 or q > .4 or (P['walk'] and sin(w) > .5)) and not sl: m.taper((14.0, 0, -1.8), (19.0, 0, -2.6), .5, .42, 'langue', 'langue', n=8, bend=(0, 0, -.6))
        for d in S2: m.ell((-1.4, d*2.9, 2.6), (.9, 1.3, 1.5), 'poil2', f'ear{d}', pat=lambda f, s, u: [((f > .1) & (s*s+u*u < .5), 'ligne')])
    for i, (f, d) in enumerate(((3.6, 1), (3.6, -1), (-6.4, 1), (-6.4, -1))):
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.8*P['walk']+(2.6 if sl else (2.4 if f > 0 else -1.2)*q); du = max(0, cos(a))*2.0*P['walk']+(2.6*q if f > 0 else 0); av = f > 0
        m.taper((f, d*3.0, z-2.0), (f+df, d*3.4, 1.9+du), 2.2 if av else 1.9, 1.9 if av else 1.6, 'blanc' if av else 'poil', f'l{i}', n=6, mats=lambda t, av=av: ('noir' if t > .74 else 'blanc') if av else 'poil')
        for k in (-1, 0, 1): m.taper((f+df+.8, d*3.4+k*1.0, 1.2+du), (f+df+(4.4 if av else 2.6), d*3.4+k*1.3, .55+du), .85 if av else .6, .35, 'griffe', f'l{i}', n=5)
    k = {'open': 'eyeB', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.66, d*.72, .22), k, 'iris' if k == 'eyeB' else None)


# ------------------------------------------------------------------ lot 16
def copeau(m, P):
    """castor ; sa queue ressemble a un morceau d'ecorce."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.1*P['walk']; lo = -1.8 if sl else 0; z = 6.6+bob+lo
    m.ell((-2.0, 0, z+b*.2), (5.6, 5.3, 5.2+b*.35), 'fur', 'body', pat=lambda f, s, u: [((f > .22) & (np.abs(s) < .66), 'clair')])
    sw = P['sway']*1.2-sin(w)*1.2*P['walk']
    for i in range(9): t = i/8; m.ell((-7.0-7.4*t, sw*t, 2.6-.8*t+(q*7.5+b*.8)*t*t), (1.5, 2.0+2.0*sin(pi*(.12+.66*t)), .95), 'ecorce', 'tail', pat=(lambda i: lambda f, s, u: [((np.abs(np.sin(s*4.4+i*1.57)) < .30), 'ecorce2')])(i))
    m.taper((-5.6, 0, z-1.6), (-7.4, 0, 2.8), 2.6, 1.8, 'fur', 'body', n=4)
    with m.push((2.8, 0, 12.2+bob+b*.6+lo*1.7), ('f', P['sway']*6), ('s', (4 if sl else 0)-q*4)):
        H = m.ell((0, 0, 0), (6.2, 7.0, 5.8), 'fur', 'head', pat=lambda f, s, u: [((f > .3) & (u < -.10), 'clair')])
        for d in S2: m.ell((-1.0, d*5.0, 4.4), (1.1, 1.6, 1.6), 'fur', f'ear{d}', pat=lambda f, s, u: [((f > .15) & (s*s+u*u < .5), 'fonce')]); m.ell((5.0, d*1.7, -2.0), (2.0, 2.2, 1.7), 'clair', 'muz')
        m.ell((6.8, 0, -.7), (1.0, 1.5, 1.0), 'nez', 'nose')
        for d in S2: m.convex((6.2, d*.72, -4.0-(.4 if q > .2 else 0)), (.5, .68, 1.4), BOX, 'dent', f'dent{d}')
    for d in S2: m.taper((2.6, d*3.6, z+1.6), (4.8, d*2.2, z-.4+q*3.0), 1.4, 1.15, 'fonce', f'ar{d}', n=5)
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); X = (1.2+sin(a)*2.1*P['walk']+(1.0 if sl else 0), d*3.2, 1.2+max(0, cos(a))*1.5*P['walk']-q*.5); m.taper((-.8, d*3.0, z-2.2), (X[0]-.6, X[1], X[2]+.6), 2.5, 1.6, 'fur', f'cu{d}', n=5); m.ell(X, (2.9, 1.8, 1.15), 'fonce', f'ft{d}')
    frimousse(m, H, P, f=.80, s=.52, u=.14, bs=.76, bu=-.14)


def gommette(m, P):
    """coccinelle toute ronde."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w*2))*.6*P['walk']; lo = -1.0 if sl else 0; z = 5.8+bob+lo; o = min(1, q*1.3)
    pts = ((.42, .52), (-.10, .74), (-.18, .34), (-.62, .46))
    def coque(d):
        def pat(f, s, u):
            c_ = [((s*d < -.02), 'seam')]; k = np.zeros_like(f, bool)
            for pf, ps in pts: k |= (f-pf)**2+(s*d-ps)**2*1.15 < .036
            return [((u > .55) & (f > .05) & (f < .42) & (s*d > .12) & (s*d < .40), 'eclat'), (k & (u > -.1), 'noir'), ((u < -.42), 'noir')]
        return pat
    m.ell((-1.6, 0, z-.6), (6.0, 6.0, 4.2), 'noir', 'body')
    for d in S2:
        with m.push((3.4, 0, z+.6), ('u', -d*o*40), ('f', d*o*22), ('s', -o*10)): m.ell((-5.0, d*.35, 0), (6.7, 6.6, 5.5+b*.2), 'rouge', f'el{d}', pat=coque(d)) if o > .05 or d > 0 else None
        if o > .1: v = parite(P); m.ell((-4.4, d*(4.6+4.0*o), z+2.6+(1.6 if v else -.4)), (3.4, 4.4*o+.5, .5), 'voile', f'vo{d}', ('u', d*24))
    if o <= .05:
        def tout(f, s, u):
            k = np.zeros_like(f, bool)
            for pf, ps in pts: k |= (f-pf)**2+(np.abs(s)-ps)**2*1.15 < .036
            return [((u > .55) & (f > .05) & (f < .42) & (s > .12) & (s < .40), 'eclat'), (k & (u > -.1), 'noir'), ((np.abs(s) < .055) & (u > -.1), 'noir'), ((u < -.42), 'noir')]
        m.ell((-1.6, 0, z+.6), (6.75, 6.85, 5.55+b*.2), 'rouge', 'el1', pat=tout)
    with m.push((5.0, 0, z+1.4+b*.4), ('s', (4 if sl else 0)-q*4), ('f', P['sway']*6)):
        H = m.ell((0, 0, 0), (4.7, 5.7, 4.6), 'noir', 'head', pat=lambda f, s, u: [((f > .1) & ((np.abs(s)-.48)**2/.13+(u-.14)**2/.25 < 1), 'blanc')])
        for d in S2: T = (3.6-P['lag'], d*(4.6+q*.8), 8.6-P['lag']*.6-(2.0 if sl else 0)); m.taper((.8, d*1.8, 3.8), T, .7, .6, 'noir', f'ant{d}', n=9, bend=(-.6, d*.2, 1.0)); m.ell(T, 1.15, 'noir', f'ant{d}')
    for i in range(3):
        for j, d in enumerate(S2):
            a = 2*pi*(P['ph']+.5*((i+j) % 2)); df = sin(a)*1.5*P['walk']; du = max(0, cos(a))*1.1*P['walk']; f0 = 3.0-i*3.4; m.taper((f0, d*4.6, z-2.0), (f0+.6+df, d*6.6, .9+du), 1.1, .9, 'noir', f'pt{i}{d}', n=5)
    frimousse(m, H, P, f=.80, s=.46, u=.22, bf=.78, bs=.70, bu=-.08)


def cabriole(m, P):
    """dauphin : il saute, il replonge, il recommence."""
    b = P['br']; sl = P['sleep']; w2 = P['ph2']*2*pi*(2 if P['anim'] == 'hop' else 1); q = P['air']; z = (7.6+sin(w2)*.8) if not sl else 4.6+b*.2; tq = sin(w2-1)*(9+9*P['walk']) if not sl else 0; arc = (28-58*P['ph2']/.9)*min(1, q*1.6) if P['anim'] == 'hop' else 0
    ton = lambda f, s, u: [((u < .22), 'flanc'), ((u < -.22), 'ventre')]
    with m.push((0, 0, z), ('s', -sin(w2)*4-arc), ('f', P['sway']*5)):
        H = m.ell((1.6, 0, 0), (6.8, 5.6, 5.1+b*.2), 'dos', 'body', pat=ton); m.ell((-3.2, 0, .3), (6.0, 4.5, 4.4), 'dos', 'body', pat=ton)
        m.taper((7.0, 0, -.8), (12.6, 0, -1.6), 2.2, 1.1, 'dos', 'rostre', n=8, pat=lambda f, s, u: [((u < .1), 'ventre'), ((np.abs(u-.10) < .13), 'ligne')])
        m.taper((-1.6, 0, 4.2), (-5.6, 0, 9.0), 2.2, .7, 'dos', 'dors', n=8, bend=(.8, 0, .4))
        with m.push((-7.6, 0, .3), ('s', tq)):
            m.taper((0, 0, 0), (-6.0, 0, .4), 3.4, 1.2, 'dos', 'tail', n=9, pat=ton)
            with m.push((-6.2, 0, .4), ('s', tq*1.4)):
                for d in S2: m.taper((.4, d*.4, 0), (-3.8, d*5.0, .4), 1.4, .7, 'dos', f'cau{d}', n=8, bend=(.8, 0, .3))
        for d in S2: m.taper((2.0, d*4.6, -2.6), (-2.4, d*8.8, -4.4+sin(w2+1)*1.4+q*2), 1.6, .8, 'dos', f'nag{d}', n=8, bend=(.8, 0, 0))
    frimousse(m, H, P, f=.72, s=.62, u=.08, bf=.70, bs=.70, bu=-.20)


def tapage(m, P):
    """ara : on l'entend avant de le voir, et apres aussi."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.2*P['walk']; lean = sin(w)*9*P['walk']; lo = -1.4 if sl else 0; fl = P['flap'] if P['anim'] == 'hop' else 0
    with m.push((0, 0, bob+lo), ('f', lean)):
        m.ell((-.8, 0, 8.0+b*.2), (4.9, 5.0, 5.8+b*.2), 'rouge', 'body', ('s', 14))
        for k in (-1, 0, 1): m.taper((-4.4, k*1.0, 5.2), (-12.6+abs(k)*2.4, k*1.4+P['sway']*.7, 2.0+q*2.0), 1.5, .7, 'bleu' if k else 'rouge', 'tail', n=12, mats=lambda t, k=k: 'rouge' if t < .4 else 'bleu')
        for d in S2:
            if fl < .06:
                with m.push((-.6, d*4.0, 10.8+b*.2), ('f', d*3), ('s', 18)):
                    m.ell((-.6, d*.7, -1.4), (3.4, 1.6, 2.6), 'rouge', f'wing{d}'); m.ell((-1.6, d*.9, -3.4), (3.3, 1.4, 2.0), 'jaune', f'wing{d}')
                    for k in range(3): m.taper((-1.4-k*.8, d*.8, -4.6+k*.5), (-5.6-k*1.0, d*.6, -7.4+k*1.0), 1.4, .6, 'bleu', f'wing{d}', n=7)
            else:
                with m.push((-.4, d*3.4, 11.4), ('f', d*(-34+60*fl)), ('u', -d*14)):
                    for k in range(6):
                        a = (-92+k*22)*pi/180; L = 8.0+k*.7; p = (-.6, d*(1.0+k*1.1), .4+k*.3); m.taper(p, (p[0]-2.6+k*.2, p[1]+d*cos(a)*L, p[2]+sin(a)*L), 1.6, .8, 'bleu', f'wing{d}', n=12, bend=(0, 0, .6), mats=lambda t: 'rouge' if t < .30 else 'jaune' if t < .56 else 'bleu')
                    for k in range(4 if P['vol'] else 0):                 # l'arriere de l'aile, qui la fait large de profil
                        t = k/3; a = (-72+76*t)*pi/180; L = 6.0+3.0*t; p = (-1.4, d*(2.0+4.6*t), .8+1.2*t); m.taper(p, (p[0]-7.6-1.8*sin(pi*t)+1.6*t, p[1]+d*cos(a)*L, p[2]+sin(a)*L), 1.7, 1.0, 'bleu', f'wing{d}', n=14, bend=(0, 0, .6), mats=lambda t: 'rouge' if t < .34 else 'jaune' if t < .60 else 'bleu')
                    m.taper((0, 0, 0), (0, d*6.6, 1.8), 2.0, 1.5, 'rouge', f'wing{d}', n=7)
        with m.push((1.8, 0, 14.8+b*.5-(1.0 if sl else 0)), ('s', (6 if sl else sin(w*2)*6*P['walk'])-q*6), ('f', P['sway']*12)):
            H = m.ell((0, 0, 0), (5.3, 5.7, 5.1), 'rouge', 'head', pat=lambda f, s, u: [((f > .1) & ((np.abs(s)-.52)**2/.16+(u+.02)**2/.26 < 1), 'blanc')])
            m.taper((4.0, 0, .8), (8.2, 0, -.6), 2.3, 1.7, 'bec', 'beak', n=6); m.taper((8.2, 0, -.6), (7.8, 0, -4.2), 1.7, .6, 'bec', 'beak', n=6, bend=(1.2, 0, 0), mats=lambda t: 'bec2' if t > .6 else 'bec'); m.taper((4.4, 0, -2.0), (6.6, 0, -3.4-q*1.6-.6*b*(not sl)), 1.6, .9, 'bec2', 'beak2', n=4)
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); df = sin(a)*1.9*P['walk']; du = max(0, cos(a))*1.7*P['walk']-q*.6; m.taper((-.4, d*2.2, 4.0+lo*.5), (.4+df*.8, d*2.4, 1.3+du), 1.3, .95, 'patte', f'ft{d}', n=5)
        for t in (-1, 1): m.taper((.4+df, d*2.4, .9+du), (3.0+df, d*2.4+t*1.2, .7+du), .85, .55, 'patte', f'ft{d}', n=4)
    frimousse(m, H, P, f=.76, s=.56, u=.10, bs=.70, bu=-.26)


def rebond(m, P):
    """wallaby des rochers, la queue rayee."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; saut = max(0, sin(w))*3.0*P['walk']; lo = -2.6 if sl else 0; z = 6.4+saut+lo; pen = 12*P['walk']
    v = P['sway']*1.4
    for i in range(16): t = i/15; m.ell((-6.2-10.0*t, v*t*t+(4.4*t*t if sl else 0), z-2.2-(z-3.8)*t*(1-.35*P['walk'])+q*3.0*t), (1.2, 2.3-1.3*t, 2.2-1.2*t), 'fur' if (i//2) % 2 == 0 else 'fonce', 'tail')
    m.ell((-2.6, 0, z+b*.2), (5.2, 5.0, 5.2+b*.2), 'fur', 'body', pat=lambda f, s, u: [((f > .2) & (u < .2), 'creme')])
    with m.push((-.4, 0, z+1.6), ('s', pen)):
        m.ell((1.2, 0, 2.6+b*.3), (3.7, 3.9, 4.6), 'fur', 'torse', pat=lambda f, s, u: [((f > .25) & (np.abs(s) < .62), 'creme')])
        for d in S2: m.taper((2.4, d*3.0, 3.6), (5.6, d*2.2, 1.2+q*2.6), 1.2, .95, 'fur', f'ar{d}', n=5, mats=lambda t: 'fonce' if t > .7 else 'fur')
        with m.push((3.0, 0, 8.6+b*.6-(1.6 if sl else 0)), ('s', (8 if sl else -pen*.7)-q*5), ('f', P['sway']*8)):
            H = m.ell((0, 0, 0), (4.9, 5.3, 4.8), 'fur', 'head', pat=lambda f, s, u: [((f > .1) & (np.abs(u+.26) < .13) & (np.abs(s) > .3), 'creme'), ((np.abs(s) < .14) & (u > .4), 'fonce')])
            m.taper((3.4, 0, -1.2), (6.6, 0, -1.9), 2.3, 1.4, 'creme', 'snout', n=5); m.ell((7.4, 0, -1.5), (.85, 1.25, .85), 'nez', 'nose')
            for d in S2:
                with m.push((-1.4, d*2.9, 3.6), ('f', -d*(20+P['lag']*9+P['sway']*6-q*8+(22 if sl else 0))), ('u', d*18)): m.taper((0, 0, 0), (-.2, 0, 4.4), 1.4, 1.9, 'fur', f'ear{d}', n=6); m.taper((-.2, 0, 4.4), (-.6, 0, 9.0), 1.9, .6, 'fur', f'ear{d}', n=8, mats=lambda t: 'fonce' if t > .75 else 'fur'); m.taper((1.0, 0, 1.4), (.6, 0, 7.4), 1.0, .6, 'rose', f'ear{d}', n=8)
    for d in S2:
        X = (1.4+(1.8*sin(w)*P['walk'])+(1.0 if sl else -1.0*q), d*3.5, 1.1+saut*.85-q*.6); m.taper((-3.0, d*3.6, z-1.0), (X[0]-3.0, d*3.7, X[2]+.8), 3.0, 1.5, 'fur', f'cu{d}', n=6); m.taper((X[0]-3.4, d*3.6, X[2]), (X[0]+3.4, d*3.4, X[2]), 1.25, 1.1, 'fonce', f'ft{d}', n=7)
    frimousse(m, H, P, f=.76, s=.58, u=.14, bs=.76, bu=-.16)


def strate(m, P):
    """zebre raye comme une falaise : une couleur par epoque."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.1*P['walk']; lo = -6.4 if sl else 0; z = 10.2+bob+lo; cols = ('c1', 'c2', 'c3', 'c4')
    def couches(z0, r, k=0):
        def pat(f, s, u):
            h = z0+u*r+.75*np.sin(f*4.4+k)+.35*np.sin(s*5+k*2); i = np.floor(h/2.1).astype(int) % 4; return [((i == j), cols[j]) for j in range(4)]
        return pat
    m.ell((-3.4, 0, z+b*.2), (6.2, 4.3, 4.5+b*.25), 'c1', 'body', pat=couches(z-bob, 4.5)); m.ell((2.4, 0, z+.5+b*.2), (4.6, 4.3, 5.0), 'c1', 'body', pat=couches(z-bob+.5, 5.0, 2))
    m.taper((-9.2, 0, z+1.2), (-11.4, P['sway']*1.4-sin(w)*1.0*P['walk'], z-3.0+q*4.6), .85, .7, 'c2', 'tail', n=6); m.ell((-11.6, P['sway']*1.6-sin(w)*1.1*P['walk'], z-4.0+q*5), (1.2, 1.2, 1.9), 'crin', 'tail')
    A = (4.4, 0, z+3.0); B = (7.4, 0, z+7.6-(3.4 if sl else 0)); N = 6
    for i in range(N): t = i/(N-1); p = tuple(A[k]+(B[k]-A[k])*t for k in range(3)); r = 3.4-.6*t; m.ell(p, (r, r*.9, r), 'c1', 'neck', pat=couches(p[2]-bob, r, 1))
    for k in range(7): t = k/6; m.taper((A[0]-2.6+(B[0]-A[0])*t*1.2+.8*t, 0, A[2]+1.4+(B[2]-A[2])*t*1.15), (A[0]-4.4+(B[0]-A[0])*t*1.2+1.0*t-P['lag']*.6, P['sway']*.3, A[2]+4.6+(B[2]-A[2])*t*1.1), 1.2, .7, 'crin', 'crin', n=5)
    with m.push((9.0, 0, z+9.0+b*.5-(4.2 if sl else 0)), ('s', (12 if sl else 6)-q*8+sin(w*2)*4*P['walk']), ('f', P['sway']*5)):
        H = m.ell((0, 0, 0), (4.4, 4.5, 4.3), 'c1', 'head', pat=couches(z+9, 4.3, 3)); m.taper((2.8, 0, -1.4), (7.2, 0, -3.2), 2.7, 2.1, 'c1', 'snout', n=7, mats=lambda t: 'crin' if t > .62 else 'c1'); m.ell((8.0, 0, -3.4), (1.6, 2.2, 1.8), 'crin', 'snout')
        for d in S2: m.taper((-1.0, d*2.8, 3.0), (-1.8-P['lag'], d*4.4, 7.2), 1.5, .6, 'c1', f'ear{d}', n=6, mats=lambda t: 'crin' if t > .7 else 'c1')
        for k in range(3): m.taper((-.2+k*.9, (k-1)*.6, 3.6), (.6+k*1.3, (k-1)*1.2+P['sway']*.4, 6.4-k*.6), 1.0, .5, 'crin', 'toupet', n=4)
    for i, (f, d) in enumerate(((3.6, 1), (3.6, -1), (-6.6, 1), (-6.6, -1))):
        if sl: m.ell((f+2.6, d*3.7, 1.2), (2.9, 1.4, 1.2), 'c2', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*3.2*P['walk']+(1.6 if f > 0 else -1.6)*q; du = max(0, cos(a))*2.4*P['walk']-q*.5
        m.taper((f, d*2.6, z-2.4), (f+df, d*2.7, 1.6+du), 1.8, 1.3, 'c1', f'l{i}', n=10, mats=lambda t: cols[int((1-t)*5.9) % 4]); m.ell((f+df+.4, d*2.7, 1.0+du), (1.7, 1.4, 1.05), 'crin', f'l{i}')
    k = {'open': 'eyeB', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.66, d*.70, .16), k, 'iris' if k == 'eyeB' else None)




def avalanche(m, P):
    """samoyede : une boule de neige qui sourit."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.1*P['walk']; lo = -2.0 if sl else 0; z = 6.8+bob+lo; v = P['sway']*.6
    m.ell((-2.2, 0, z+b*.2), (6.0, 5.8, 5.3+b*.35), 'fur', 'body')
    for k in range(12): a = 2*pi*k/12; m.taper((-2.2+cos(a)*4.6, sin(a)*4.6, z-1.6), (-2.6+cos(a)*6.6, sin(a)*6.4, z-4.0+(k % 2)*.8+(1.2 if sl else 0)), 2.0, .8, 'fur' if k % 2 else 'ombre', 'frange', n=5)
    wag = v*3+sin(w*2)*1.6*P['walk']+(sin(P['ph2']*8*pi)*2*q)
    for i in range(12): t = i/11; a = -.1+t*1.45*pi; m.ell((-6.6-1.2*sin(pi*t)+3.0*(1-cos(a*.62))*t, wag*t, z+3.4+4.6*sin(a*.62)), 2.0+1.2*sin(pi*min(1, t*1.2)), 'fur', 'tail')
    with m.push((3.4, 0, 12.8+bob+b*.6+lo*1.7), ('f', P['sway']*7), ('s', (4 if sl else 0)-q*5)):
        H = m.ell((0, 0, 0), (6.5, 7.3, 6.1), 'fur', 'head')
        for d in S2:
            m.taper((-1.0, d*4.2, 4.0), (-1.4-P['lag']*.7, d*5.6, 8.4), 2.3, .9, 'fur', f'ear{d}', n=7); m.taper((.4, d*4.3, 4.8), (.0-P['lag']*.7, d*5.3, 7.0), 1.2, .6, 'rose', f'ear{d}', n=4)
            for k in range(3): m.taper((.2, d*5.6, .6-k*1.6), (-1.4, d*(9.0-k*.6), -1.0-k*2.0), 2.0, .7, 'fur' if k % 2 == 0 else 'ombre', f'jaw{d}', n=5)
            m.ell((5.2, d*1.5, -2.0), (1.9, 2.0, 1.6), 'fur', 'muz'); m.taper((6.6, d*1.3, -2.8), (5.6, d*3.2, -1.9), .5, .45, 'ligne', 'sourire', n=5)
        m.ell((6.9, 0, -.8), (.95, 1.4, .95), 'ligne', 'nose')
        if not sl and (q > .2 or P['walk'] or b > .5): m.ell((6.5, 0, -3.9), (1.0, 1.3, 1.5), 'langue', 'langue')
    for i, (f, d) in enumerate(((2.2, 1), (2.2, -1), (-5.0, 1), (-5.0, -1))):
        if sl: m.ell((f+(4.4 if f > 0 else 1.0), d*3.7, 1.4), (2.3, 1.8, 1.4), 'fur', f'l{i}'); continue
        leg(m, f, d*3.0, 5.0+bob, 1.9, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'fur', amp=2.2, lift=1.7)
    frimousse(m, H, P, f=.82, s=.50, u=.12, bs=.74, bu=-.16)


def banquise(m, P):
    with m.push(scale=(1.06, 1.06, 1.06)): return _banquise(m, P)


def _banquise(m, P):
    """orque : ses taches blanches ressemblent a des morceaux de glace."""
    b = P['br']; sl = P['sleep']; w2 = P['ph2']*2*pi*(2 if P['anim'] == 'hop' else 1); q = P['air']; z = (8.0+sin(w2)*.7) if not sl else 5.0+b*.2; tq = sin(w2-1)*(8+9*P['walk']+8*q) if not sl else 0
    with m.push((0, 0, z), ('s', -sin(w2)*3-q*9), ('f', P['sway']*4)):
        H = m.ell((1.2, 0, 0), (8.0, 6.3, 5.5+b*.2), 'noir', 'body', pat=lambda f, s, u: [((u < -.30+.16*np.sin(f*3)), 'blanc'), (((f-.34)**2/.095+(u-.34)**2/.045 < 1) & (np.abs(s) > .3), 'blanc')])
        m.ell((-4.6, 0, .3), (5.6, 4.7, 4.5), 'noir', 'body', pat=lambda f, s, u: [((u > .30) & (f > -.2) & (np.abs(s) > .12), 'gris'), ((u < -.5), 'blanc'), ((np.abs(u+.25-.5*f) < .16) & (f < .3), 'blanc')])
        m.taper((-1.6, 0, 4.4), (-4.6, 0, 12.0), 2.4, .7, 'noir', 'dors', n=11, bend=(.6, 0, .4))
        with m.push((-8.4, 0, .3), ('s', tq)):
            m.taper((0, 0, 0), (-6.4, 0, .4), 3.6, 1.4, 'noir', 'tail', n=9, pat=lambda f, s, u: [((u < -.5), 'blanc')])
            with m.push((-6.6, 0, .4), ('s', tq*1.3)):
                for d in S2: m.taper((.4, d*.4, 0), (-3.8, d*5.8, .5), 1.7, .8, 'noir', f'cau{d}', n=9, bend=(.8, 0, .4))
        for d in S2: m.ell((1.4, d*7.4, -3.6+sin(w2+.6)*.8+q*2), (2.5, 4.0, 1.0), 'noir', f'nag{d}', ('u', d*24), ('f', -d*(16-q*22)))
        o = .5*b+1.3*q+.3*P['walk'] if not sl else 0; m.ell((6.6, 0, -2.6-o*.4), (3.4, 3.4, 1.3+o*.3), 'blanc', 'mach', pat=lambda f, s, u: [((u > .30), 'gueule')])
        if not sl:
            for k in range(7): a = (k-3)/3*1.05; m.taper((6.6+cos(a)*2.9, sin(a)*3.0, -2.1-o*.4), (6.7+cos(a)*2.9, sin(a)*3.0, -1.0-o*.4), .5, .3, 'dent', 'dent', n=3)
    k = 'closed' if P['eye'] == 'closed' else 'fierce'
    for d in S2: m.decal(H, (.80, d*.56, .06) if k != 'closed' else (.82, d*.54, -.06), k, None if k == 'closed' else 'iris', part='body')


def cocorico(m, P):
    """coq de braise : c'est lui qui rallume le jour."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.2*P['walk']; lo = -3.4 if sl else 0; z = 8.6+bob+lo; fl = P['flap'] if P['anim'] == 'hop' else 0; w2 = P['ph2']*2*pi if not sl else 0
    m.ell((-1.0, 0, z+b*.2), (5.6, 4.6, 4.9+b*.2), 'corps', 'body', ('s', 6), pat=lambda f, s, u: [((np.sin(f*12)*np.sin(np.arctan2(s, u)*7) > .5), 'corps2')])
    for k in range(9):
        y = (k % 3-1)*1.4; h = k//3; T = (-14.6+h*3.0, y*1.9+P['sway']*.8+sin(w2+k)*.3, z+5.6+h*3.6+q*1.4-(3.0 if sl else 0)); T2 = (T[0]-1.2+h*.2, T[1]*1.05, T[2]-4.2+h*.4)
        m.taper((-5.4, y*.5, z+1.6), T, 1.5, 1.4, 'plume' if k % 2 else 'plume2', f'queue{h%2}', n=12, bend=(-.4, 0, 2.6)); m.taper(T, T2, 1.4, .6, 'plume' if k % 2 else 'plume2', f'queue{h%2}', n=7, bend=(-.8, 0, .6), mats=lambda t, k=k: 'braise2' if t > .8 else 'braise' if t > .45 else 'plume' if k % 2 else 'plume2')
    for d in S2:
        with m.push((.2, d*3.7, z+2.6), ('f', d*(fl*96+3)), ('s', 10)):
            m.ell((-1.4, d*.7, -1.8), (4.0, 1.4, 2.8), 'corps2', f'wing{d}')
            for k in range(3): m.taper((-1.6-k*.9, d*.8, -3.0+k*.6), (-5.4-k*.9, d*.7, -5.0+k*1.0), 1.25, .6, 'plume', f'wing{d}', n=6, mats=lambda t: 'braise' if t > .74 else 'plume')
    hz = z+8.8+b*.5-(3.2 if sl else 0); hf = 4.4-(1.4 if sl else 0)
    m.taper((2.0, 0, z+2.0), (hf-.4, 0, hz-1.2), 4.0, 2.7, 'or', 'cou', n=7)
    for k in range(11): a = 2*pi*k/11; m.taper((2.8+cos(a)*1.8, sin(a)*2.2, z+4.6), (2.4+cos(a)*4.4, sin(a)*4.6, z+.4), 1.4, .5, 'or' if k % 2 else 'or2', 'camail', n=6)
    with m.push((hf, 0, hz), ('s', (14 if sl else sin(w*2)*8*P['walk'])-q*26), ('f', P['sway']*8)):
        H = m.ell((0, 0, 0), (3.8, 4.0, 3.7), 'or', 'head', pat=lambda f, s, u: [((f > .15) & (np.abs(u) < .45), 'rouge')]); m.taper((3.0, 0, .2), (7.0, 0, -.8), 1.5, .5, 'bec', 'beak', n=6); m.taper((2.8, 0, -1.0), (5.8, 0, -1.6-q*2.2), 1.1, .45, 'bec', 'beak2', n=5)
        for k in range(4): m.taper((2.6-k*1.7, 0, 3.0), (2.4-k*2.2-P['lag']*.5, P['sway']*.3, 6.8-abs(k-1)*.7), 1.35, .75, 'rouge', 'crete', n=5)
        for d in S2: m.taper((2.6, d*1.0, -2.4), (2.6+P['lag']*.4, d*1.2, -5.4+(1.4 if sl else 0)), 1.1, 1.2, 'rouge', f'barb{d}', n=4)
    if not sl:
        for i, d in enumerate(S2):
            a = 2*pi*(P['ph']+i*.5); df = sin(a)*2.4*P['walk']; du = max(0, cos(a))*2.4*P['walk']-q*.7; m.taper((-.6, d*2.0, z-3.0), (df*.5-.4, d*2.2, 4.2+du*.6), 1.9, 1.2, 'corps2', f'ft{d}', n=4); m.taper((df*.5-.4, d*2.2, 4.4+du*.6), (df, d*2.3, 1.2+du), .85, .8, 'bec', f'ft{d}', n=5)
            for t in (-1, 0, 1): m.taper((df, d*2.3, .9+du), (3.2+df, d*2.3+t*1.5, .6+du), .75, .45, 'bec', f'ft{d}', n=4)
    eyes(m, H, P, f=.72, s=.68, u=.18, kind='eyeB', col='iris')


def comete(m, P):
    with m.push(scale=(1.04, 1.04, 1.04)): return _comete(m, P)


def _comete(m, P):
    """guepard : le bout de sa queue reste allume quand il court."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.4*P['walk']; z = 9.8+bob; w2 = P['ph2']*2*pi if not sl else b
    def pois(k):
        def pat(f, s, u):
            a = np.arctan2(s, u)*1.75; x = f*3.3+k; r = np.floor(x); g = (x-r-.5)**2+((a+r*.5) % 1-.5)**2; return [((u < -.45), 'creme'), ((g < .085) & (u > -.50), 'noir')]
        return pat
    def queue(A, B, bd):
        m.taper(A, B, 1.2, 1.1, 'fauve', 'tail', n=17, bend=bd, mats=lambda t: 'flamme2' if t > .90 else 'flamme' if t > .74 else 'noir' if .60 < t < .68 or .44 < t < .50 else 'fauve')
        for k in range(3): m.ell((B[0]-.8-k*.9, B[1]+sin(w2*2+k)*.5, B[2]+.4+k*.7), 1.7-k*.42, ('flamme', 'flamme2', 'flamme3')[k], 'tail')
    if sl:
        m.ell((-1.0, 0, 4.2+b*.4), (7.4, 5.6, 4.3+b*.4), 'fauve', 'body', pat=pois(0)); queue((-7.4, -1.6, 2.6), (4.8, 6.6, 2.2), (-3.0, 4.6, 0))
        with m.push((5.6, -.6, 5.2+b*.2), ('s', 8)): H = guepardhead(m, 0)
    else:
        with m.push((0, 0, 0), ('s', sin(w)*5*P['walk'])):
            m.ell((-3.6, 0, z+b*.2), (6.2, 3.6, 3.7+b*.25), 'fauve', 'body', pat=pois(0)); m.ell((2.6, 0, z+.2), (4.4, 4.0, 4.8), 'fauve', 'body', pat=pois(.5)); m.taper((4.4, 0, z+2.4), (6.4, 0, z+4.4), 2.8, 2.5, 'fauve', 'neck', n=4)
        sw = P['sway']*2.6-sin(w)*2.2*P['walk']; D = (-12.0, 2.8+sw*.9, z+7.4+q*1.5); queue_souple(m, (-7.6, 0, z+1.0), (-12.0, sw*.1, z+.5), (-13.6, 1.0+sw*.5, z+3.8+q), D, lambda t: 1.9-.75*min(1, t*2.2), lambda t: 'flamme' if t > .78 else 'noir' if .64 < t < .72 or .48 < t < .54 else 'fauve')
        for k in range(3): m.ell((D[0]+.2, D[1]+.3+k*.4+sin(w2*2+k)*.4, D[2]+.6+k*1.0), 1.7-k*.42, ('flamme', 'flamme2', 'flamme3')[k], 'tail')
        with m.push((7.8, 0, z+6.2+b*.5-P['walk']*1.2), ('s', -2+q*12+sin(w*2)*3*P['walk'])): H = guepardhead(m, P['lag'])
        for i, (f, d) in enumerate(((3.4, 1), (3.4, -1), (-7.0, 1), (-7.0, -1))): leg(m, f, d*2.4, 7.6+bob, 1.45, 'fauve', P, (0, .16, .5, .66)[i], f'l{i}', 'creme', amp=4.4, lift=2.6, fr=1.6)
    k = {'open': 'eyeB', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.78, d*.52, .20 if k != 'happy' else .26), k, 'iris' if k == 'eyeB' else None)


def guepardhead(m, lag):
    H = m.ell((0, 0, 0), (4.5, 5.1, 4.3), 'fauve', 'head', pat=lambda f, s, u: [((u > .40) & (np.sin(s*6.5+1.5)*np.sin(f*6+1) > .45), 'noir'), ((f > .3) & (u < -.24), 'creme'), ((np.abs(np.abs(s)-.30-.12*(u+.3)) < .07) & (u < .05) & (f > .3), 'noir')])
    for d in S2: m.ell((3.8, d*1.3, -1.6), (1.7, 1.7, 1.4), 'creme', 'muz'); m.ell((-.8, d*3.9, 3.4), (1.1, 1.6, 1.6), 'noir', f'ear{d}', pat=lambda f, s, u: [((f > .15) & (s*s+u*u < .5), 'creme')])
    m.ell((5.3, 0, -.8), (.8, 1.2, .8), 'nez', 'nose'); return H


def froufrou(m, P):
    """axolotl ; ses branchies ont l'air de vouloir danser toutes seules."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.5*P['walk']; lo = -1.2 if sl else 0; z = 5.0+bob+lo; sw = sin(w)*2.6*P['walk']+P['sway']*1.8; w2 = P['ph2']*2*pi if not sl else b*2
    m.ell((-3.4, sw*.08, z+b*.3), (6.0, 4.4, 3.9+b*.35), 'peau', 'body', pat=lambda f, s, u: [((u < -.4), 'ventre')])
    for i in range(13):
        t = i/12; p = (-8.2-10.0*t, -sw*1.6*t*t+(4.4*t*t if sl else 1.0*sin(t*3)), z-.4-(z-2.8)*t+q*4*t); r = 2.6*(1-t)+.7
        m.ell(p, (1.3, max(.7, r*.8), max(.8, r)), 'peau', 'tail'); h = 2.2*sin(pi*min(1, t*.9+.12)); m.ell((p[0], p[1], p[2]+r*.7), (1.3, .55, h+.5), 'voile', 'nageoire'); m.ell((p[0], p[1], max(.8, p[2]-r*.6)), (1.3, .55, h*.5+.3), 'voile', 'nageoire') if t > .3 else None
    with m.push((4.6, -sw*.1, z+3.0+b*.5-(1.0 if sl else 0)), ('s', (4 if sl else 0)-q*5), ('u', -sw*2.0), ('f', P['sway']*4)):
        H = m.ell((0, 0, 0), (6.1, 7.7, 5.0), 'peau', 'head', pat=lambda f, s, u: [((np.abs(u+.36-.22*s*s) < .055) & (f > .2) & (np.abs(s) < .45), 'sourire')])
        for d in S2:
            for k, (an, L) in enumerate(((58, 6.8), (26, 7.6), (-4, 6.8))):
                wv = sin(w2+k*1.1+(0 if d > 0 else .6))*7+q*10-P['lag']*8; a = (an+wv)*pi/180; A = (-2.6, d*5.6, 1.6-k*1.0+(1 if k == 0 else 0)); B = (A[0]-2.4, A[1]+d*cos(a)*L, A[2]+sin(a)*L)
                m.taper(A, B, 1.15, .6, 'branche', f'br{d}', n=9)
                for j in range(4):
                    t = .3+.2*j; p = tuple(A[n]+(B[n]-A[n])*t for n in range(3))
                    for e in (-1, 1): m.taper(p, (p[0]-.4, p[1]-e*d*sin(a)*2.2+d*cos(a)*.9, p[2]+e*cos(a)*2.2+sin(a)*.9), .7, .45, 'frange' if j % 2 else 'branche', f'br{d}', n=3)
    for i, (f, d) in enumerate(((1.4, 1), (1.4, -1), (-6.6, 1), (-6.6, -1))):
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.2*P['walk']+(1.0 if f > 0 else -.8)*(q*1.2+.3); du = max(0, cos(a))*1.3*P['walk']; m.taper((f, d*3.4, z-1.2), (f+df+.4, d*6.2, 1.2+du), 1.5, 1.2, 'peau', f'l{i}', n=6, bend=(0, 0, .6))
        for k in (-1, 0, 1): m.ell((f+df+1.5, d*6.4+k*1.0, .8+du), (1.2, .6, .6), 'doigt', f'l{i}')
    frimousse(m, H, P, f=.72, s=.62, u=.16, bf=.74, bs=.64, bu=-.12)


def minuit(m, P):
    with m.push(scale=(1.08, 1.08, 1.08)): return _minuit(m, P)


def _minuit(m, P):
    """panthere noire : de nuit, on ne voit que ses taches et ses yeux."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.8*P['walk']; z = 9.0+bob
    def ros(k):
        def pat(f, s, u):
            a = np.arctan2(s, u)*1.35; x = f*2.7+k; r = np.floor(x); g = np.sqrt((x-r-.5)**2+((a+r*.5) % 1-.5)**2); return [((g > .16) & (g < .37) & (u > -.4), 'halo'), ((u < -.62), 'ombre')]
        return pat
    if sl:
        m.ell((-1.0, 0, 4.4+b*.4), (7.6, 6.0, 4.6+b*.4), 'nuit', 'body', pat=ros(0)); m.taper((-7.4, -1.8, 2.6), (6.0, 7.2, 2.0), 1.4, 1.2, 'nuit', 'tail', n=17, bend=(-3.0, 4.6, 0))
        with m.push((5.8, -.6, 5.4+b*.2), ('s', 8)): H = panthead(m, 0)
        for d in S2: m.ell((8.0, d*3.4, 1.4), (2.6, 1.7, 1.4), 'nuit', f'p{d}')
    else:
        m.ell((-3.4, 0, z+b*.2), (7.0, 4.1, 4.2+b*.3), 'nuit', 'body', pat=ros(0)); m.ell((2.8, 0, z+.8), (4.4, 4.7, 5.0), 'nuit', 'body', pat=ros(.5))
        sw = P['sway']*3.0-sin(w)*2.6*P['walk']; queue_souple(m, (-8.2, 0, z+1.2), (-12.6, sw*.1, z+.6), (-14.0, 1.0+sw*.5, z+4.0+q), (-11.8, 2.6+sw*1.0, z+7.4+q*1.5), lambda t: 2.3-1.1*min(1, t*2.2), lambda t: 'halo' if t > .84 else 'nuit')
        with m.push((7.2, 0, 13.0+bob+b*.5-P['walk']*1.4), ('s', -6-q*8+sin(w*2)*3*P['walk'])): H = panthead(m, P['lag'])
        for i, (f, d) in enumerate(((3.6, 1), (3.6, -1), (-7.2, 1), (-7.2, -1))): leg(m, f, d*2.9, 7.0+bob, 1.95, 'nuit', P, (0, .5, .5, 0)[i], f'l{i}', 'nuit', amp=3.4, lift=2.0, fr=2.1)
    k = 'closed' if P['eye'] == 'closed' else 'fierce'
    for d in S2: m.decal(H, (.78, d*.52, .20), k, None if k == 'closed' else 'iris')


def panthead(m, lag):
    H = m.ell((0, 0, 0), (4.9, 5.7, 4.6), 'nuit', 'head', pat=lambda f, s, u: [((u > .5) & (np.abs(np.sin(s*6)) < .3), 'halo')])
    for d in S2: m.ell((4.0, d*1.5, -1.6), (2.0, 2.0, 1.6), 'gris', 'muz'); m.ell((-.8, d*4.2, 3.7), (1.2, 1.9, 1.9), 'nuit', f'ear{d}', pat=lambda f, s, u: [((f > .15) & (s*s+u*u < .5), 'halo')])
    m.ell((5.7, 0, -.5), (.9, 1.35, .85), 'nez', 'nose'); return H


# ------------------------------------------------------------------ lot 17
def grenat(m, P):
    """rouge-gorge, une petite boule a gros caractere."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.6*P['walk']; lean = sin(w)*8*P['walk']; lo = -1.8 if sl else 0
    with m.push((0, 0, bob+lo), ('f', lean)):
        H = m.ell((0, 0, 8.0+b*.3), (6.2, 6.8, 6.2+b*.4), 'brun', 'body', pat=lambda f, s, u: [((f > -.05) & (u < .46), 'gris'), ((f > .06) & (u < .40) & (np.abs(s) < .80), 'rouge'), ((u < -.52) & (f > -.6), 'blanc')])
        for k in (-1, 0, 1): m.taper((-5.0, k*.9, 7.4), (-9.6, k*1.5+P['sway']*.5, 9.4+q*1.2), 1.4, .7, 'brun2', 'tail', n=6)
        for d in S2:
            if P['vol']: voile(m, P, d, (-.8, 4.8, 9.6), 'brun2', 'gris', 'brun', .8); continue
            with m.push((-.8, d*5.6, 9.6), ('f', d*(P['flap']*105 if P['anim'] == 'hop' else 4+P['sway']*4)), ('s', 14)): m.ell((-1.0, d*.6, -2.2), (3.6, 1.3, 2.9), 'brun2', f'wing{d}', pat=lambda f, s, u: [((np.abs(u+.15) < .13) & (f < .5), 'gris')]); m.taper((-2.4, d*.6, -3.0), (-5.6, d*.4, -4.0), 1.2, .6, 'brun2', f'wing{d}', n=5)
        m.taper((5.8, 0, 8.6+b*.3), (8.4, 0, 8.2+b*.3), 1.0, .4, 'bec', 'beak', n=4)
        for k in range(3): m.taper((-.6, (k-1)*.8, 13.8), (-2.0, (k-1)*1.8+P['sway']*.4, 15.8-abs(k-1)*.6), .9, .4, 'brun', 'tuft', n=4)
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); df = sin(a)*1.8*P['walk']; du = max(0, cos(a))*1.6*P['walk']-q*.6; m.taper((-.2, d*2.2, 3.4+lo*.6), (.4+df, d*2.4, 1.0+du), .8, .7, 'patte', f'ft{d}', n=5)
        for t in (-1, 0, 1): m.taper((.4+df, d*2.4, .8+du), (2.8+df, d*2.4+t*1.2, .6+du), .6, .4, 'patte', f'ft{d}', n=4)
    frimousse(m, H, P, f=.80, s=.46, u=.34, bf=.80, bs=.62, bu=.06)


def mollo(m, P):
    """paresseux : de la mousse a eu le temps de pousser sur lui."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.5*P['walk']; lo = -1.8 if sl else 0; z = 6.0+bob+lo
    poil = lambda f, s, u: [((np.sin(np.arctan2(s, u)*10+f*3) > .60), 'poil2'), ((u > .48+.14*np.sin(f*7+s*5)), 'mousse')]
    m.ell((-2.8, 0, z+b*.25), (6.4, 5.5, 5.0+b*.35), 'poil', 'body', pat=poil)
    for k in range(4): f, s = ((-1.4, 1.6), (-3.6, -1.4), (-5.0, 1.2), (-2.4, -.2))[k]; m.ell((f, s, z+4.7), (1.5, 1.4, .9), 'mousse2' if k % 2 else 'mousse', 'mousse')
    with m.push((3.6, 0, 10.2+bob+b*.5+lo*1.8), ('f', P['sway']*8), ('s', (5 if sl else 0)-q*3)):
        H = m.ell((0, 0, 0), (5.9, 6.8, 5.5), 'poil', 'head', pat=lambda f, s, u: [((f > .12) & (u < .52-.25*np.abs(s)) & (np.abs(s) < .82), 'creme'), ((f > .12) & (np.abs(u-.14+.42*(np.abs(s)-.46)) < .17) & (np.abs(s) > .24) & (np.abs(s) < .84), 'masque'), ((np.abs(u+.38-.40*s*s) < .06) & (f > .3) & (np.abs(s) < .42), 'ligne')])
        m.ell((5.6, 0, -1.0), (1.1, 1.5, 1.0), 'ligne', 'nose')
        for k in range(5): y = (k-2)*1.2; m.taper((-1.0, y*.7, 5.0), (3.4-abs(y)*.5, y*1.2+P['sway']*.4, 4.0-abs(y)*.3), 1.3, .6, 'poil2' if k % 2 else 'poil', 'frange', n=6, bend=(.4, 0, 1.0))
    for i, (f, d) in enumerate(((1.8, 1), (1.8, -1), (-6.2, 1), (-6.2, -1))):
        av = f > 0; a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.0*P['walk']; du = max(0, cos(a))*1.3*P['walk']; X = (f+(4.6 if av else -.2)+df-(1.0 if sl else 0), d*(6.0-(1.6 if sl and av else 0)), 1.5+du+(5.4*q if av else 0))
        m.taper((f, d*4.4, z-.4), X, 2.0, 1.6, 'poil', f'l{i}', n=8, bend=(0, d*1.0, .8))
        for k in (0, 1): m.taper((X[0]+.6, X[1]-.6+k*1.2, X[2]), (X[0]+3.8, X[1]-.8+k*1.6, max(.5, X[2]-.6)), .75, .4, 'griffe', f'l{i}', n=5, bend=(0, 0, .6))
    frimousse(m, H, P, f=.80, s=.46, u=.10, bs=.70, bu=-.20)


def ricochet(m, P):
    """poisson volant : ses nageoires sont devenues des ailes."""
    b = P['br']; sl = P['sleep']; q = P['air']; w2 = P['ph2']*2*pi*(2 if P['anim'] == 'hop' else 1); z = (8.4+sin(w2)*.8) if not sl else 3.8+b*.2; A = (.7+1.2*P['walk']) if not sl else .3
    lat = lambda t: A*sin(w2*1.0-t*3.2)*(.2+t*1.2); ton = lambda f, s, u: [((u < .12), 'argent'), ((np.abs(u-.12) < .10), 'eclat'), ((u < -.5), 'ventre')]
    with m.push((0, 0, z), ('s', -sin(w2)*4+q*8), ('f', P['sway']*5)):
        for i in range(12): t = i/11; r = 4.6*(1-t**1.6*.80); m.ell((1.0-13.4*t, lat(t), 0), (2.0, max(.8, r*.82), max(.9, r)), 'bleu', 'body', pat=ton)
        E = (-12.6, lat(1.0), 0); g = lat(1.2)-lat(1.0)
        for up, L in ((1, 4.6), (-1, 6.0)): m.taper(E, (E[0]-4.6, E[1]+g*1.6, up*L), 1.1, .5, 'aile2', 'caud', n=8, bend=(-.4, 0, -up*.6))
        m.taper((-4.4, lat(.4), 3.6), (-8.4, lat(.7), 5.6), 1.0, .4, 'aile2', 'dors', n=6)
        H = m.ell((3.2, 0, 0), (5.2, 5.2, 4.9+b*.2), 'bleu', 'head', pat=ton); m.ell((8.0, 0, -.9), (.8, 1.3, .8), 'eclat', 'bouche', pat=lambda f, s, u: [((np.abs(u) < .3) & (f > .2), 'ligne')])
        bat = (10+sin(w2)*18+q*22) if not sl else -14
        for d in S2:
            with m.push((1.4, d*3.8, 1.0), ('f', d*bat), ('u', d*(14 if not sl else 46))):
                for k in range(6): a = (8+k*15)*pi/180; L = 14.0-k*1.5; m.taper((0, 0, 0), (-sin(a)*L*.9-.2, d*cos(a)*L, .2), .95, .75, 'aile' if k % 2 else 'aile2', f'ail{d}', n=14, mats=lambda t, k=k: 'bleu2' if t > .86 else 'aile' if k % 2 else 'aile2')
            m.taper((-3.4, d*2.6, -1.6), (-6.8, d*6.0, -2.4), .9, .5, 'aile', f'pel{d}', n=6)
    frimousse(m, H, P, f=.62, s=.74, u=.16, bf=.62, bs=.74, bu=-.16)


def bariole(m, P):
    """toucan : un bec si grand qu'on ne voit que lui."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.3*P['walk']; lean = sin(w)*8*P['walk']; lo = -1.5 if sl else 0
    with m.push((0, 0, bob+lo), ('f', lean)):
        m.ell((-1.0, 0, 7.2+b*.2), (5.0, 5.2, 5.6+b*.2), 'noir', 'body', ('s', 12), pat=lambda f, s, u: [((f > .15) & (u > .02) & (np.abs(s) < .72), 'jaune'), ((f > .1) & (u < -.62), 'rouge')])
        for k in (-1, 0, 1): m.taper((-4.8, k*1.0, 5.0), (-10.0, k*1.6+P['sway']*.5, 3.2+q*2), 1.6, .9, 'noir', 'tail', n=7)
        for d in S2:
            if P['vol']: voile(m, P, d, (-1.0, 3.6, 9.6), 'noir2', 'noir', 'noir2', .9); continue
            with m.push((-1.0, d*4.2, 9.8), ('f', d*(P['flap']*104 if P['anim'] == 'hop' else 3)), ('s', 16)): m.ell((-1.0, d*.7, -2.6), (3.9, 1.5, 4.0), 'noir2', f'wing{d}'); m.taper((-2.2, d*.7, -4.4), (-5.8, d*.5, -6.0), 1.5, .7, 'noir2', f'wing{d}', n=6)
        with m.push((1.4, 0, 14.2+b*.4-(1.0 if sl else 0)), ('s', (8 if sl else sin(w*2)*6*P['walk'])-q*3), ('f', P['sway']*14)):
            H = m.ell((0, 0, 0), (5.4, 5.8, 5.2), 'noir', 'head', pat=lambda f, s, u: [((f > .15) & (u < -.20), 'jaune'), ((f > .0) & ((np.abs(s)-.55)**2/.10+(u-.12)**2/.16 < 1), 'cercle')])
            o = q*1.4+.3*b
            m.taper((4.2, 0, .6), (13.2, 0, -.4), 2.9, 1.7, 'orange', 'beak', n=14, bend=(0, 0, 1.0), mats=lambda t: 'rouge2' if t > .80 else 'orange' if t > .12 else 'noir', pat=lambda f, s, u: [((u > .45), 'dore')]); m.taper((13.2, 0, -.4), (14.6, 0, -2.4), 1.6, .7, 'rouge2', 'beak', n=4)
            m.taper((4.0, 0, -1.8-o*.3), (12.0, 0, -2.6-o), 1.6, .8, 'dore', 'beak2', n=11, mats=lambda t: 'rouge2' if t > .84 else 'dore')
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); df = sin(a)*1.9*P['walk']; du = max(0, cos(a))*1.8*P['walk']-q*.7; m.taper((-.4, d*2.2, 3.6+lo*.5), (.4+df*.8, d*2.4, 1.2+du), 1.1, .9, 'patte', f'ft{d}', n=5)
        for t in (-1, 1): m.taper((.4+df, d*2.4, .9+du), (3.0+df, d*2.4+t*1.1, .7+du), .8, .55, 'patte', f'ft{d}', n=4)
    frimousse(m, H, P, f=.74, s=.60, u=.12, bs=.72, bu=-.26)


def rocaille(m, P):
    """belier dont les cornes sont deux ammonites."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.9*P['walk']; lo = -4.6 if sl else 0; z = 8.8+bob+lo
    m.ell((-2.8, 0, z+b*.2), (6.6, 5.4, 5.2+b*.3), 'laine', 'body')
    for i, (f, s, u) in enumerate(semis(40)):
        if u < -.45 or f > .86: continue
        m.ell((-2.8+f*6.0, s*4.9, z+u*4.8+b*.2), 2.1+.2*(i % 3), 'laine' if i % 3 else 'laine2', 'body')
    m.ell((-9.6, P['sway']*.8, z+1.0), 1.8, 'laine2', 'tail')
    with m.push((6.2, 0, z+4.4+b*.5-(1.4 if sl else 0)), ('s', (6 if sl else -2)+q*5+sin(w*2)*3*P['walk']), ('f', P['sway']*5)):
        H = m.ell((0, 0, 0), (4.8, 4.8, 4.7), 'roche', 'head', pat=lambda f, s, u: [((np.abs(s) < .20) & (u > -.1), 'roche2')]); m.taper((2.8, 0, -1.2), (7.0, 0, -2.8), 2.7, 2.0, 'roche', 'snout', n=6, mats=lambda t: 'clair' if t > .55 else 'roche'); m.ell((7.9, 0, -2.8), (1.0, 1.6, 1.0), 'ligne', 'nose')
        for k in range(5): m.ell((-.6+(k % 2)*1.2, (k-2)*1.6, 4.2-abs(k-2)*.4), 1.9, 'laine', 'toupet')
        for d in S2:
            m.taper((-1.4, d*3.8, .2), (-1.4-P['lag'], d*7.0, -2.2+q), 1.3, .6, 'roche', f'ear{d}', n=5)
            for i in range(30):                                  # spirale cotelee
                t = i/29; a = .62*pi+t*2.6*pi; r = 5.0*(1-t)**.85+.2; th = 2.1*(1-t)+.75; m.ell((-1.4+cos(a)*r-.2, d*(4.6+1.9*sin(pi*min(1, t*.9+.1))), .8+sin(a)*r), th, 'corne2' if (i % 3 == 0 and t < .9) else 'corne', f'corne{d}')
    for i, (f, d) in enumerate(((2.8, 1), (2.8, -1), (-6.6, 1), (-6.6, -1))):
        if sl: m.ell((f+2.6, d*3.9, 1.2), (2.4, 1.4, 1.2), 'roche', f'l{i}'); continue
        leg(m, f, d*2.8, 5.6+bob, 1.5, 'roche', P, (0, .5, .5, 0)[i], f'l{i}', 'ligne', amp=2.6, lift=1.9)
    k = {'open': 'eyeB', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.76, d*.56, .20), k, 'iris' if k == 'eyeB' else None)


def grognon(m, P):
    """manul : le chat le plus poilu et le plus vexe du monde."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.8*P['walk']; lo = -2.0 if sl else 0; z = 6.4+bob+lo; sw = P['sway']*2.0-sin(w)*1.6*P['walk']
    m.ell((-2.4, 0, z+b*.25), (6.4, 5.9, 5.2+b*.4), 'fur', 'body', pat=lambda f, s, u: [((np.abs(np.sin(f*5+.6)) < .20) & (u > .1), 'raie')])
    for k in range(14): a = 2*pi*k/14; m.taper((-2.4+cos(a)*5.0, sin(a)*4.8, z-1.8), (-2.8+cos(a)*6.8, sin(a)*6.4, z-4.2+(k % 2)*.7+(1.2 if sl else 0)), 1.9, .7, 'fur' if k % 2 else 'pale', 'frange', n=5)
    ann = lambda t: 'raie' if t > .88 or .46 < t < .56 or .66 < t < .76 else 'fur'
    if not sl: queue_souple(m, (-6.4, 0, z+.4), (-10.6, sw*.1, z-.4), (-12.6, 1.4+sw*.5, z+2.0+q), (-10.8, 3.2+sw*1.0, z+6.0+q*1.5), lambda t: 2.6-.4*t, ann)
    else: m.taper((-6.8, -1.2, 2.8), (3.4, 7.0, 2.4), 2.2, 2.2, 'fur', 'tail', n=13, bend=(-2.4, 4.2, 0), mats=ann)
    with m.push((3.4, 0, 11.0+bob+b*.6+lo*1.6), ('f', P['sway']*6), ('s', (4 if sl else 0)+q*3)):
        H = m.ell((0, 0, 0), (5.8, 7.9, 5.4), 'fur', 'head', pat=lambda f, s, u: [((u > .5) & (np.sin(s*13)*np.sin(f*8+1) > .35), 'raie'), ((f > .25) & (u < -.22), 'pale'), ((np.abs(np.abs(u+.10-.35*(np.abs(s)-.6))-.09) < .045) & (np.abs(s) > .62), 'raie')])
        for d in S2:
            m.ell((-1.2, d*6.4, 3.2), (1.3, 2.0, 1.6), 'fur', f'ear{d}', pat=lambda f, s, u: [((f > .15) & (s*s+u*u < .45), 'rose')])
            for k in range(4): m.taper((.0, d*5.8, .8-k*1.3), (-1.4, d*(10.0-k*.7), .2-k*1.9), 1.9, .6, 'pale' if k % 2 else 'fur', f'jaw{d}', n=6)
            m.ell((5.0, d*1.5, -2.0), (1.7, 1.9, 1.4), 'pale', 'muz'); m.taper((5.9, d*.4, -3.0), (5.0, d*2.2, -4.0), .45, .4, 'ligne', 'moue', n=4)
        m.ell((6.4, 0, -1.1), (.75, 1.1, .7), 'nez', 'nose')
    for i, (f, d) in enumerate(((2.0, 1), (2.0, -1), (-5.2, 1), (-5.2, -1))):
        if sl: m.ell((f+(4.2 if f > 0 else 1.0), d*3.7, 1.3), (2.2, 1.7, 1.3), 'fur', f'l{i}'); continue
        leg(m, f, d*3.1, 4.6+bob, 1.9, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'pale', amp=2.0, lift=1.5)
    k = 'closed' if P['eye'] == 'closed' else 'fierce'
    for d in S2: m.decal(H, (.82, d*.42, .12), k, None if k == 'closed' else 'iris')




def gresil(m, P):
    """faon de renne : il a garde des flocons sur le dos."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.2*P['walk']; lo = -4.4 if sl else 0; z = 8.6+bob+lo
    m.ell((-2.4, 0, z+b*.2), (5.7, 4.5, 4.5+b*.3), 'fur', 'body', pat=lambda f, s, u: [((u < -.42), 'blanc')])
    B = m.ell((-2.39, 0, z+b*.2), (5.7, 4.5, 4.5+b*.3), 'fur', 'body', pat=lambda f, s, u: [((u < -.42), 'blanc')])
    for f, s, u in ((.10, .62, .78), (-.45, .50, .74), (-.18, .92, .30), (-.72, .66, .22), (.10, -.62, .78), (-.45, -.50, .74), (-.18, -.92, .30), (-.72, -.66, .22), (-.80, 0, .60)): m.decal(B, (f, s, u), 'dot2', 'blanc', part='body')
    m.taper((-7.4, 0, z+1.6), (-9.4, P['sway']*.8, z+3.4+q*1.2), 1.6, .8, 'fur', 'tail', n=5, mats=lambda t: 'blanc' if t > .35 else 'fur')
    m.taper((2.0, 0, z+1.2), (3.6, 0, z+4.4), 3.2, 3.0, 'fur', 'neck', n=4)
    for k in range(5): y = (k-2)*1.2; m.taper((4.4, y*.8, z+2.8), (5.4-abs(y)*.3, y*1.1, z-.8+abs(y)*.4+(.8 if sl else 0)), 1.6, .7, 'blanc', 'jabot', n=5)
    with m.push((4.8, 0, z+6.8+b*.6-(.8 if sl else 0)), ('f', P['sway']*6), ('s', (5 if sl else 0)+q*3)):
        H = m.ell((0, 0, 0), (5.7, 6.3, 5.5), 'fur', 'head', pat=lambda f, s, u: [((f > .35) & (u < -.18), 'blanc')]); m.ell((4.6, 0, -2.0), (2.6, 2.9, 2.0), 'blanc', 'muz'); m.ell((6.9, 0, -1.3), (.9, 1.3, .9), 'nez', 'nose')
        for d in S2:
            m.taper((-1.2, d*4.4, 2.0), (-2.0-P['lag']*.8, d*(9.6+q*.4), 3.2+q*2.0-P['lag']*.8), 1.9, .8, 'fur', f'ear{d}', n=7, bend=(0, 0, .6)); m.taper((-.4, d*5.0, 2.1), (-1.0-P['lag']*.8, d*(8.4+q*.4), 3.0+q*1.8-P['lag']*.7), 1.1, .5, 'rose', f'ear{d}', n=5, bend=(0, 0, .5))
            m.taper((-.8, d*2.0, 4.6), (-1.4, d*3.2, 8.2), 1.05, .95, 'bois', f'bois{d}', n=6); m.taper((-1.2, d*2.8, 7.0), (.8, d*4.2, 8.8), .85, .75, 'bois', f'bois{d}', n=4)
    for i, (f, d) in enumerate(((1.8, 1), (1.8, -1), (-5.6, 1), (-5.6, -1))):
        if sl: m.ell((f+2.8, d*3.5, 1.1), (2.4, 1.3, 1.1), 'fur', f'l{i}'); continue
        leg(m, f, d*2.3, 6.4+bob, 1.35, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'bois', amp=2.7, lift=2.1)
    frimousse(m, H, P, f=.78, s=.56, u=.16, bs=.74, bu=-.14)


def reverence(m, P):
    """grue du Japon : elle danse dans la neige."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -9.6 if sl else 0; z = 14.6+bob+lo; fl = P['flap'] if P['anim'] == 'hop' else 0
    m.ell((-1.4, 0, z+b*.2), (6.2, 4.4, 4.3+b*.2), 'blanc', 'body', ('s', 8), pat=lambda f, s, u: [((u < -.55), 'ombre')])
    for k in range(7): y = (k-3)/3; m.taper((-4.8, y*2.4, z+1.8), (-11.0+abs(y)*1.6, y*3.4+P['sway']*.6, z-3.2+abs(y)*1.0+q*2+(1.6 if sl else 0)), 1.7, .7, 'noir', 'plumes', n=8, bend=(-.8, 0, 1.6))
    for d in S2:
        if fl > .06:
            with m.push((.4, d*2.8, z+2.4), ('f', d*(-30+58*fl)), ('u', -d*10)):
                for k in range(7): a = (-96+k*19)*pi/180; L = 8.4+k*.9; p = (-.6, d*(1.0+k*1.1), .4+k*.3); m.taper(p, (p[0]-2.6+k*.3, p[1]+d*cos(a)*L, p[2]+sin(a)*L), 1.7, .8, 'blanc', f'wing{d}', n=12, bend=(0, 0, .7), mats=lambda t, k=k: 'noir' if (t > .62 and k < 3) or t > .84 else 'blanc')
                for k in range(4 if P['vol'] else 0):                     # l'arriere de l'aile, qui la fait large de profil
                    t = k/3; a = (-72+76*t)*pi/180; L = 6.4+3.4*t; p = (-1.4, d*(2.2+4.8*t), .8+1.4*t); m.taper(p, (p[0]-7.8-1.8*sin(pi*t)+1.6*t, p[1]+d*cos(a)*L, p[2]+sin(a)*L), 1.75, 1.0, 'blanc', f'wing{d}', n=14, bend=(0, 0, .7), mats=lambda t, k=k: 'noir' if t > (.62 if k < 2 else .82) else 'blanc')
                m.taper((0, 0, 0), (0, d*7.4, 2.0), 2.0, 1.5, 'blanc', f'wing{d}', n=7)
        else: m.ell((-2.0, d*3.5, z+.6), (4.6, 1.3, 3.0), 'blanc', f'wing{d}', ('s', 10), pat=lambda f, s, u: [((np.sin(f*9-u*3) > .75), 'ombre')])
    if not sl: N = [(3.4, 0, z+1.6), (6.8, 0, z+4.4), (4.8, P['sway']*.4, z+9.4), (6.4+P['walk'], P['sway']*.8, z+13.0+b*.5)]
    else: N = [(3.4, 0, z+1.2), (5.8, .6, z+3.6), (2.4, 2.0, z+5.8), (.2, 2.6, z+5.4+b*.2)]
    for i, (A, B, r0, r1) in enumerate(zip(N, N[1:], (2.1, 1.6, 1.3), (1.6, 1.3, 1.4))): m.taper(A, B, r0, r1, 'noir' if i else 'blanc', 'neck', n=9, mats=(lambda t: 'noir' if t > .35 else 'blanc') if i == 0 else None, bend=((.8, 0, -.4), (.4, 0, 0), (-.8, 0, .3))[i])
    with m.push((N[3][0]+.7, N[3][1], N[3][2]+.6), ('s', 16 if sl else sin(w*2)*8*P['walk']-6*b+q*20), ('u', 150 if sl else 0)):
        H = m.ell((0, 0, 0), (3.4, 3.2, 3.0), 'blanc', 'head', pat=lambda f, s, u: [((f > .45) & (u < .2), 'noir'), ((u > .50), 'rouge')]); m.taper((2.6, 0, -.2), (9.4, 0, -1.0), 1.1, .45, 'bec', 'beak', n=10)
    if not sl:
        for i, d in enumerate(S2):
            a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*4.2*P['walk']; df = sin(a)*3.0*P['walk']; kn = (-1.4+df*.4, d*1.7, 7.4+du*.6); ft = (.2+df, d*1.9+q*d*1.4, .7+du+(3.0*q if d > 0 else -.5*q))
            m.taper((-.6, d*1.6, z-3.0), kn, 1.0, .85, 'noir', f'l{d}', n=8); m.taper(kn, ft, .85, .75, 'patte', f'l{d}', n=9)
            for t in (-1, 0, 1): m.taper(ft, (ft[0]+2.8, ft[1]+t*1.4, ft[2]-.1), .6, .4, 'patte', f'l{d}', n=4)
    eyes(m, H, P, f=.66, s=.72, u=.14, kind='eyeB', col='iris')


def panique(m, P):
    with m.push(scale=(.94, .94, .94)): return _panique(m, P)


def _panique(m, P):
    """autruche : elle court d'abord, elle demande pourquoi ensuite."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*2.0*P['walk']; lo = -9.4 if sl else 0; z = 15.0+bob+lo; v = P['sway']*.8+P['lag']*1.0
    m.ell((-1.8, 0, z+b*.2), (6.6, 5.6, 5.3+b*.3), 'noir', 'body')
    for i in range(5):
        for j in range(7): y = (j-3)/3; f0 = 3.0-i*2.1; e = math.sqrt(max(0, 1-(y*.88)**2)); m.taper((f0, y*5.0, z+4.4*e), (f0-2.8-v*.4, y*(6.2+q*1.8), z+4.4*e-3.8-(1-e)*1.2+(1.4 if sl else 0)), 1.5, .6, 'noir' if (i+j) % 2 else 'noir2', f'pl{(i+j)%2}', n=6, bend=(-.4, 0, .9))
    for k in range(5): y = (k-2)/2; m.taper((-7.0, y*1.6, z+2.0), (-11.6+abs(y), y*3.4+v, z+4.6-abs(y)*1.4+q*2), 2.0, 1.2, 'blanc', 'tail', n=7, bend=(0, 0, 1.0))
    for d in S2:
        with m.push((.4, d*4.8, z+2.2), ('f', d*(q*70+8*abs(sin(w))*P['walk']))):
            for k in range(3): m.taper((-.8-k*1.4, d*.6, -.6), (-4.6-k*1.2, d*1.4, -4.0+k*1.0), 1.9, 1.1, 'blanc', f'wing{d}', n=6)
    if not sl: A, B, C_ = (3.4, 0, z+2.6), (6.6+P['walk']*1.6, 0, z+5.0), (5.4+P['walk']*3.0, P['sway']*1.0, z+14.0+b*.7-P['walk']*1.4)
    else: A, B, C_ = (3.4, 0, z+1.6), (9.6, 1.0, z+1.8), (9.4, 4.4, 3.0)
    n = 14
    for i in range(n): t = i/(n-1); u = 1-t; m.ell(tuple(u*u*A[k]+2*u*t*B[k]+t*t*C_[k] for k in range(3)), 1.9-.6*min(1, t*1.6), 'peau' if t > .16 else 'blanc', 'neck')
    with m.push((C_[0]+.6, C_[1], C_[2]+1.4), ('s', 10 if sl else sin(w*2)*10*P['walk']+q*8), ('u', P['sway']*30 if not sl else 40)):
        H = m.ell((0, 0, 0), (3.9, 4.4, 3.8), 'peau', 'head', pat=lambda f, s, u: [((u > .45), 'duvet')]); m.taper((2.6, 0, -.6), (7.0, 0, -1.2), 1.9, 1.3, 'bec', 'beak', n=6); m.taper((2.4, 0, -1.6-(q+P['walk']*.5)*.6), (6.2, 0, -2.2-(q+P['walk']*.6)*1.4), 1.3, .9, 'bec2', 'beak2', n=5)
        for k in range(4): m.taper((-.4-(k % 2)*.8, (k-1.5)*.8, 3.2), (-.8-(k % 2)*1.4, (k-1.5)*1.9+P['sway']*.4, 6.2-(k % 2)*.8), .7, .4, 'duvet', 'tuft', n=4)
    if not sl:
        for i, d in enumerate(S2):
            a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*5.0*P['walk']; df = sin(a)*5.0*P['walk']; kn = (-2.0+df*.45, d*2.6, 7.6+du*.7); ft = (.4+df, d*2.8, 1.2+du-q*.5+(2.0*q if d > 0 else 0))
            m.taper((-1.0, d*2.6, z-3.0), kn, 2.4, 1.3, 'peau', f'l{d}', n=8); m.taper(kn, ft, 1.25, 1.0, 'peau', f'l{d}', n=9)
            for t in (-.7, .7): m.taper(ft, (ft[0]+3.4, ft[1]+t*1.4, ft[2]-.5), 1.0, .6, 'bec2', f'l{d}', n=5)
    frimousse(m, H, P, f=.66, s=.70, u=.22, bs=.76, bu=-.20)


def tignasse(m, P):
    """cobaye : une criniere en flamme et pas de peigne."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -1.0 if sl else 0; z = 5.8+bob+lo; v = P['sway']*.6+P['lag']*.8
    m.ell((-3.0, 0, z-.2+b*.2), (6.6, 5.9, 5.0+b*.35), 'roux', 'body')
    cols = ('roux', 'or', 'blanc', 'or', 'brun')
    for i in range(6):
        for j in range(9): y = (j-4)/4; e = math.sqrt(max(0, 1-(y*.84)**2)); f0 = 1.6-i*1.9; m.taper((f0, y*3.6, z+4.6*e+.6), (f0-1.8-.3*i-v*.5, y*(7.4+q*1.0), max(1.0, z+3.6*e-3.6-(1-e)*2.4+q*.8)), 1.6, .65, cols[(i//2+(1 if j > 5 else 0)) % 5], f'poil{(i+j)%2}', n=7, bend=(-.3, y*1.2, 1.4), mats=lambda t, c0=cols[(i//2+(1 if j > 5 else 0)) % 5]: 'pointe' if (t > .84 and c0 != 'blanc') else c0)
    with m.push((3.6, 0, z+2.6+b*.5-(.6 if sl else 0)), ('f', P['sway']*5), ('s', (4 if sl else 0)+q*3)):
        H = m.ell((0, 0, 0), (5.8, 6.7, 5.4), 'blanc', 'head', pat=lambda f, s, u: [((s > .22), 'roux'), ((s < -.40), 'brun')])
        m.ell((5.0, 0, -1.8), (1.7, 2.3, 1.5), 'blanc', 'muz'); m.ell((6.5, 0, -1.2), (.7, 1.0, .65), 'nez', 'nose')
        for d in S2: m.ell((-1.0, d*6.0, 1.6), (1.1, 2.1, 1.5), 'rose', f'ear{d}', ('f', -d*24))
        for k in range(9):                                       # l'epi au sommet
            a = 2*pi*k/9; m.taper((-.6, 0, 4.6), (-.8+cos(a)*4.6-v*.4, sin(a)*5.6+v*.4, 5.6+(1.8 if k % 2 else .4)-max(0, cos(a))*1.6+q*.8), 1.5, .55, ('or', 'roux', 'blanc')[k % 3], 'epi', n=7, bend=(0, 0, 1.8), mats=lambda t, k=k: 'pointe' if (t > .8 and k % 3 != 2) else ('or', 'roux', 'blanc')[k % 3])
        m.taper((-.6, 0, 5.4), (-1.6-v*.5, v*.6, 10.6+q), 1.7, .5, 'or', 'epi', n=7, mats=lambda t: 'pointe' if t > .6 else 'or')
    for i, (f, d) in enumerate(((3.8, 1), (3.8, -1), (-5.0, 1), (-5.0, -1))): a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); m.ell((f+sin(a)*1.6*P['walk'], d*3.4, .9+max(0, cos(a))*1.1*P['walk']), (1.9, 1.2, .9), 'rose', f'l{i}'); m.taper((f-.4, d*3.0, z-2.4), (f-.4+sin(a)*1.2*P['walk'], d*3.3, 1.5+max(0, cos(a))*1.0*P['walk']), 1.8, 1.3, 'roux', f'l{i}', n=4)
    frimousse(m, H, P, f=.80, s=.52, u=.10, bs=.74, bu=-.18)


def tetu(m, P):
    """ratel : il ne recule jamais, il ne sait pas faire."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -3.0 if sl else 0; z = 7.0+bob+lo; sw = P['sway']*1.4-sin(w)*1.2*P['walk']; gro = (b > .5 or q > .2) and not sl
    manteau = lambda h: lambda f, s, u: [((u > h-.10), 'gris'), ((u > h+.04), 'blanc')]
    m.ell((-3.6, 0, z+b*.25), (7.2, 5.3, 4.9+b*.35), 'noir', 'body', pat=manteau(.18)); m.ell((3.2, 0, z+.2), (4.6, 5.0, 4.6), 'noir', 'body', pat=manteau(.20))
    if not sl: queue_souple(m, (-8.0, 0, z+1.2), (-11.0, sw*.2, z+1.0), (-12.4, .4+sw*.5, z+3.2+q), (-11.8, 1.0+sw, z+6.0+q*1.5), lambda t: 1.9-.6*t, lambda t: 'noir' if t > .45 else 'blanc', n=13, fondu=.3)
    with m.push((7.8, 0, z+1.6+b*.4-(1.0 if sl else 0)), ('s', (8 if sl else -4)+q*6+sin(w*2)*3*P['walk']), ('u', P['sway']*8)):
        H = m.ell((0, 0, 0), (4.8, 5.4, 4.5), 'noir', 'head', pat=manteau(.30)); m.taper((3.0, 0, -.8), (6.4, 0, -1.4), 2.7, 2.0, 'noir', 'snout', n=5); m.ell((7.6, 0, -.8), (1.0, 1.5, 1.0), 'nez', 'nose')
        for d in S2: m.ell((-1.4, d*4.9, .8), (.9, 1.1, 1.2), 'noir2', f'ear{d}')
        if gro:
            m.ell((4.8, 0, -3.2), (2.2, 2.2, 1.0), 'gueule', 'gueule')
            for d in S2: m.taper((6.6, d*1.3, -2.6), (6.8, d*1.4, -4.2), .55, .3, 'dent', 'dent', n=4)
    for i, (f, d) in enumerate(((3.8, 1), (3.8, -1), (-7.0, 1), (-7.0, -1))):
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.8*P['walk']+(2.2 if sl else (1.6 if f > 0 else -1.2)*q); du = max(0, cos(a))*1.8*P['walk']; m.taper((f, d*3.4, 4.8+bob+lo*.7), (f+df, d*3.9, 1.7+du), 2.0, 1.7, 'noir', f'l{i}', n=5)
        for k in (-1, 0, 1): m.taper((f+df+1.2, d*3.9+k*1.0, 1.0+du), (f+df+3.8, d*3.9+k*1.4, .5+du), .75, .35, 'griffe', f'l{i}', n=4)
    k = 'closed' if P['eye'] == 'closed' else 'fierce'
    for d in S2: m.decal(H, (.80, d*.50, .14), k, None if k == 'closed' else 'iris')


def dodu(m, P):
    """wombat : large devant, large derriere, large au milieu."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.9*P['walk']; lo = -1.8 if sl else 0; z = 6.6+bob+lo; roul = sin(w)*6*P['walk']
    with m.push((0, 0, 0), ('f', roul)):
        m.ell((-1.6, 0, z+b*.25), (6.6, 6.1, 5.4+b*.4), 'fur', 'body', pat=lambda f, s, u: [((u < -.32), 'clair')]); m.ell((-4.8, 0, z+.1+b*.2), (5.0, 6.2, 5.4+b*.3), 'fur', 'body', pat=lambda f, s, u: [((u < -.5), 'clair')])
        with m.push((4.4, 0, z+3.6+b*.6-(.6 if sl else 0)), ('f', P['sway']*6-roul*.5), ('s', (4 if sl else 0)+q*3)):
            H = m.ell((0, 0, 0), (5.9, 6.8, 5.4), 'fur', 'head', pat=lambda f, s, u: [((f > .25) & (u < -.10), 'clair')])
            for d in S2: m.ell((-1.0, d*4.7, 4.2), (1.2, 1.9, 1.8), 'fur', f'ear{d}', pat=lambda f, s, u: [((f > .15) & (s*s+u*u < .5), 'rose')]); m.ell((4.8, d*1.6, -2.0), (1.9, 2.2, 1.6), 'clair', 'muz')
            m.ell((6.2, 0, -.6), (1.2, 2.0, 1.3), 'nez', 'nose', pat=lambda f, s, u: [((u > .35) & (np.abs(s) < .5), 'eclat')])
    for i, (f, d) in enumerate(((2.6, 1), (2.6, -1), (-6.0, 1), (-6.0, -1))):
        if sl: m.ell((f+(4.0 if f > 0 else .4), d*4.0, 1.4), (2.2, 1.9, 1.4), 'fur', f'l{i}'); continue
        leg(m, f, d*3.5, 4.8+bob, 2.1, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'fonce', amp=1.8, lift=1.4)
    frimousse(m, H, P, f=.80, s=.54, u=.12, bs=.76, bu=-.14)


# ------------------------------------------------------------------ lot 18
def rallonge(m, P):
    """teckel : l'avant est deja arrive que l'arriere part encore."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.7*P['walk']; lo = -2.6 if sl else 0; z = 5.9+bob+lo; sw = P['sway']*1.4+sin(w*2)*1.2*P['walk']+(sin(P['ph2']*6*pi)*1.6 if P['anim'] == 'idle' else 0)
    X0, X1 = -9.4, 3.0; robe = lambda f, s, u: [((u < -.48), 'clair')]
    for i in range(16):
        t = i/15; m.ell((X0+(X1-X0)*t, sin(w-t*3)*.6*P['walk'], z+.7*t+b*.2*t+q*2.2*sin(pi*t)), (3.4, 3.6+.35*sin(pi*t)+.3*t, 3.5+.4*t+b*.2), 'fur', 'body', pat=robe)
    if not sl: queue_souple(m, (X0-1.4, 0, z+1.0), (X0-3.6, sw*.2, z+1.2), (X0-5.6, sw*.7, z+3.0+q), (X0-5.4, sw*1.3, z+5.8+q*1.5), lambda t: 1.5-.65*t, lambda t: 'fur', n=12, fondu=.3)
    else: m.taper((X0-1.6, 0, 2.2), (X0+1.6, 5.4, 1.4), 1.3, .8, 'fur', 'tail', n=8, bend=(-2.2, 1.6, 0))
    m.taper((2.6, 0, z+1.0), (5.0, 0, z+4.0-(2.0 if sl else 0)), 3.5, 3.2, 'fur', 'neck', n=5, pat=lambda f, s, u: [((f > .55) & (u < .2), 'clair')])
    with m.push((6.6, 0, z+6.8+b*.5-(3.6 if sl else 0)), ('f', P['sway']*9), ('s', (0 if sl else sin(w*2)*3*P['walk'])+q*4)):
        H = m.ell((0, 0, 0), (5.3, 6.0, 5.2), 'fur', 'head'); m.taper((3.0, 0, -1.6), (7.8, 0, -2.4), 2.7, 1.9, 'clair', 'snout', n=7, pat=lambda f, s, u: [((u > .42), 'fur')]); m.ell((9.4, 0, -1.7), (1.2, 1.5, 1.1), 'nez', 'nose')
        for d in S2:
            m.taper((-1.0, d*4.8, 2.6), (-.4-P['lag']*1.4, d*(7.0+q*3.4+abs(sin(w))*.8*P['walk']), -4.6+q*5.0), 1.9, 2.5, 'oreille', f'ear{d}', n=10, bend=(0, d*1.5, .6))
            m.decal(H, (.76, d*.36, .56), 'dot2', 'clair')
    for i, (f, d) in enumerate(((2.6, 1), (2.6, -1), (-8.6, 1), (-8.6, -1))):
        if sl: m.ell((f+(4.0 if f > 0 else 1.4), d*3.3, 1.1), (2.4, 1.3, 1.1), 'fur', f'l{i}', pat=lambda f, s, u: [((f > .1), 'clair')]); continue
        leg(m, f, d*2.6, 4.2+bob, 1.7, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'clair', amp=2.0, lift=1.5)
    frimousse(m, H, P, f=.76, s=.56, u=.16, bs=.76, bu=-.20)


def filigrane(m, P):
    """okapi : des rayures seulement la ou on ne les attend pas."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.1*P['walk']; lo = -7.4 if sl else 0; z = 12.4+bob+lo
    m.ell((-1.2, 0, z+b*.2), (6.6, 4.6, 4.6+b*.3), 'robe', 'body', ('s', 10)); m.ell((-4.9, 0, z-.5+b*.2), (4.5, 5.0, 4.9), 'robe', 'body', pat=lambda f, s, u: [((np.sin(u*10.5+f*3.0+.4) > .15) & (u < .62) & (f < .70), 'blanc')])
    m.taper((-8.0, 0, z+1.2), (-10.2-q*1.4, P['sway']*1.2, z-4.2+q*3), .95, .75, 'robe', 'tail', n=7, bend=(-.8, 0, .6)); m.ell((-10.4-q*1.5, P['sway']*1.3, z-5.0+q*3), (1.0, 1.0, 1.4), 'fonce', 'tail')
    m.taper((3.2, 0, z+1.2), (6.2+P['walk']*.6, 0, z+8.6-(1.6 if sl else 0)), 3.5, 2.6, 'robe', 'neck', n=9, bend=(-.4, 0, 0))
    with m.push((7.0+P['walk']*.6, 0, z+11.4+b*.5-(2.4 if sl else 0)), ('f', P['sway']*8), ('s', (-8 if sl else -4)+sin(w*2)*5*P['walk']+q*7)):
        H = m.ell((0, 0, 0), (5.1, 5.6, 4.9), 'pale', 'head', pat=lambda f, s, u: [((u > .52-.35*s*s) | (f < -.45) | ((np.abs(s) < .17) & (u > -.2)), 'robe')])
        m.taper((3.0, 0, -2.0), (6.6, 0, -3.2), 2.5, 2.0, 'pale', 'snout', n=6, mats=lambda t: 'fonce' if t > .45 else 'pale')
        if q > .25: m.taper((7.8, .4, -3.8), (9.0, 1.6, -5.4), .9, .75, 'langue', 'langue', n=5)
        for d in S2:
            m.taper((-1.2, d*3.8, 2.0), (-2.4-P['lag'], d*(8.8+q*.6), 4.2+q*1.6-P['lag']), 1.9, 1.1, 'robe', f'ear{d}', n=8, bend=(0, d*.6, -.7)); m.taper((-.2, d*4.8, 2.3), (-1.3-P['lag'], d*(7.9+q*.6), 3.9+q*1.5-P['lag']), 1.1, .7, 'rose', f'ear{d}', n=6, bend=(0, d*.6, -.6))
            m.taper((-.4, d*1.7, 3.6), (-1.2, d*2.3, 6.8), 1.0, .85, 'fonce', f'corne{d}', n=5, mats=lambda t: 'pale' if t > .72 else 'robe')
    for i, (f, d) in enumerate(((3.0, 1), (3.0, -1), (-5.4, 1), (-5.4, -1))):
        if sl: m.ell((f+(3.6 if f > 0 else 2.4), d*3.7, 1.3), (3.4, 1.4, 1.3), 'blanc', f'l{i}', pat=lambda f, s, u: [((np.sin(f*9) > .1), 'robe')]); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*3.0*P['walk']+(1.8 if f > 0 else -1.8)*q; du = max(0, cos(a))*2.6*P['walk']-.5*q
        m.taper((f, d*2.6, z-2.2), (f+df, d*2.6, 1.6+du), 1.9 if f < 0 else 1.75, 1.4, 'robe', f'l{i}', n=14, mats=lambda t: 'blanc' if (.24 < t < .40 or .54 < t < .68 or t > .82) else 'robe'); m.ell((f+df+.4, d*2.6, 1.1+du), (1.9, 1.6, 1.15), 'fonce', f'l{i}')
    frimousse(m, H, P, f=.74, s=.60, u=.14, bs=.80, bu=-.22)


def melimelo(m, P):
    """ornithorynque : fait avec les restes, et tres fier du resultat."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.8*P['walk']; lo = -1.8 if sl else 0; z = 5.8+bob+lo; rl = sin(w)*7*P['walk']
    with m.push((0, 0, 0), ('f', rl)):
        m.ell((-2.4, 0, z+b*.25), (6.8, 5.8, 4.8+b*.4), 'fur', 'body', pat=lambda f, s, u: [((u < -.34), 'ventre')])
        with m.push((-7.4, 0, z-.8), ('s', (-6 if sl else -14)-q*26-sin(w*2)*8*P['walk']-b*4), ('u', P['sway']*12-sin(w)*10*P['walk'])):
            m.ell((-4.0, 0, 0), (5.2, 3.9, 1.5), 'fonce', 'tail', pat=lambda f, s, u: [((np.abs(np.sin(f*6)) < .22) & (u > 0), 'fur')])
        with m.push((3.8, 0, z+3.8+b*.6-(.6 if sl else 0)), ('f', P['sway']*7-rl*.6), ('s', (2 if sl else 0)+q*3)):
            H = m.ell((0, 0, 0), (5.7, 6.7, 5.4), 'fur', 'head', pat=lambda f, s, u: [((u < -.50), 'ventre')])
            o = q*1.3+.2*b
            BB = m.ell((6.2, 0, -2.5), (4.2, 5.3, 1.2), 'bec', 'beak', ('s', -4), pat=lambda f, s, u: [((f < -.05) & (u > 0) & (np.abs(s) < .55), 'bec2')]); m.ell((5.6, 0, -3.5-o), (3.6, 4.4, .95), 'bec3', 'beak2', ('s', -6-q*8))
            for d in S2: m.decal(BB, (.42, d*.20, .86), 'dot', 'line', part='beak')
            for k in range(3): m.taper((-.6, (k-1)*.9, 4.6), (-2.6-(k % 2), (k-1)*2.0+P['sway']*.5, 6.8-abs(k-1)*.7), 1.2, .6, 'fur', 'tuft', n=5)
    for i, (f, d) in enumerate(((2.4, 1), (2.4, -1), (-5.8, 1), (-5.8, -1))):
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.4*P['walk']+(1.4 if f > 0 else -1.4)*q; du = max(0, cos(a))*1.5*P['walk']
        m.taper((f, d*4.0, 4.0+bob+lo*.6), (f+df, d*5.0, 1.4+du), 1.8, 1.3, 'fur', f'l{i}', n=5); m.ell((f+df+1.3, d*5.4, .9+du), (2.7, 2.1, .9), 'patte', f'l{i}', ('u', d*16))
    frimousse(m, H, P, f=.70, s=.55, u=.36, bf=.72, bs=.78, bu=-.06)


def castagne(m, P):
    """squille multicolore : toutes les couleurs de la mer, et un direct du droit."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.5*P['walk']; lo = -1.4 if sl else 0; z = 5.4+bob+lo
    arc = lambda t: (1.8 if not sl else .4)*sin(pi*min(1, t*1.05))+q*3.0*t*t
    for i in range(8):                                           # carapace en anneaux larges
        t = i/7; f = 2.6-13.6*t; r0 = 4.6-1.5*t; m.ell((f, sin(w-t*3)*.7*P['walk']+P['sway']*t*.8, z+.6+arc(t)), (2.3, r0*1.06, r0*.92), 'vert' if i % 2 else 'vert2', f'an{i % 2}', pat=lambda f, s, u: [((np.abs(s) > .80) & (u < .5), 'orange'), ((u < -.45), 'creme')])
    T = (-12.0, P['sway']*.8, z+.4+arc(1.0))
    for k in range(5): a = (k-2)*30*pi/180; L = 6.2-abs(k-2)*.3; m.taper(T, (T[0]-cos(a)*L, T[1]+sin(a)*L*1.35, T[2]+.4+q*2+b*.4), 1.8, 1.6, 'bleu2', f'ev{k % 2}', n=7, mats=lambda t: 'rose' if t > .72 else 'bleu2')
    for i in range(4):                                           # petites pattes
        for d in S2:
            a = 2*pi*(P['ph']+i*.25+(0 if d > 0 else .5)); f = 0.6-i*2.9; X = (f+sin(a)*1.6*P['walk'], d*5.2, .8+max(0, cos(a))*1.4*P['walk']); m.taper((f, d*2.8, z-1.0), X, 1.05, .8, 'orange', f'p{i}{d}', n=6, bend=(0, d*.8, .6))
    with m.push((5.2, 0, z+1.8+b*.4), ('s', (4 if sl else 0)+q*6), ('f', P['sway']*5)):
        m.ell((0, 0, 0), (4.2, 4.9, 3.9), 'vert', 'head', pat=lambda f, s, u: [((f > .3) & (u < -.05), 'creme')])
        if P['eye'] == 'happy': m.ell((3.9, 0, -1.2), (.8, 1.2, .8), 'rouge', 'head')
        for d in S2:
            m.taper((.6, d*4.0, .2), (-.8-P['lag'], d*(9.4+q), 4.6+P['sway']*.8+q*1.4), .8, .7, 'orange', f'ant{d}', n=9, bend=(0, 0, 1.4))
            Y = (1.0, d*3.7, 5.6-(1.2 if sl else 0)+b*.3); m.taper((.8, d*1.9, 2.4), Y, 1.4, 1.3, 'vert2', f'oeil{d}', n=4); E = m.ell(Y, (2.8, 3.1, 2.9), 'oeil', f'oeil{d}', pat=lambda f, s, u: [((u > (-.30 if P['eye'] == 'closed' else .62)), 'bleu2')])
            k = {'open': 'eyeK', 'closed': 'dodo', 'happy': 'happy'}[P['eye']]; m.decal(E, (.90, d*.02, -.02), k, 'iris' if k == 'eyeK' else None, part=f'oeil{d}')
            cou = max(0, sin(w+(0 if d > 0 else pi)))*1.6*P['walk']; j = q if d > 0 else q*.55     # les massues
            A = (2.2, d*3.4, -2.0); D = (4.6+j*5.6+cou, d*(4.6-j*1.2), -2.6+j*6.4)
            m.taper(A, D, 1.6, 1.5, 'bleu2', f'bras{d}', n=8, bend=(0, d*1.0, -.6)); m.ell(D, (2.5, 2.4, 2.4), 'rouge', f'poing{d}')


def roupille(m, P):
    """ourson brun : il hiverne aussi au printemps, par precaution."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.9*P['walk']; lo = -2.0 if sl else 0; z = 7.0+bob+lo; rl = sin(w)*5*P['walk']
    with m.push((0, 0, 0), ('f', rl)):
        m.ell((-2.6, 0, z+b*.3), (6.4, 5.9, 5.5+b*.5), 'fur', 'body'); m.ell((-8.6, P['sway']*.5, z+1.6), 1.7, 'fur', 'tail')
        m.taper((1.8, 0, z+.2), (3.2, 0, z+2.2), 4.7, 4.4, 'fur', 'body', n=3, pat=lambda f, s, u: [((f > .1) & (np.abs(u-.05-.45*np.abs(s)) < .26), 'miel')])
        with m.push((4.0, 0, z+6.0+b*.6-(1.8 if sl else 0)), ('f', P['sway']*8-rl*.6+(9 if sl else 0)), ('s', (3 if sl else 0)+q*3)):
            H = m.ell((0, 0, 0), (5.9, 6.9, 5.7), 'fur', 'head', pat=lambda f, s, u: [((f > .15) & ((np.abs(s)-.40)**2/.028+(u-.60)**2/.018 < 1), 'miel')])
            m.ell((4.4, 0, -2.0), (2.6, 3.3, 2.3), 'miel', 'muz'); m.ell((6.7, 0, -1.1), (1.0, 1.6, 1.0), 'nez', 'nose')
            if P['eye'] == 'happy': m.ell((6.4, 0, -3.1), (.8, 1.1, .75), 'langue', 'muz')
            for d in S2: m.ell((-2.4, d*5.7, 5.3), (1.5, 2.5, 2.5), 'fur', f'ear{d}', pat=lambda f, s, u: [((f > .1) & (s*s+u*u < .48), 'miel')])
            for k in range(3): m.taper((-.2, (k-1)*.8, 5.0), (-.8, (k-1)*2.2+P['sway']*.4, 7.0-abs(k-1)*.7), 1.1, .6, 'fur', 'tuft', n=4)
    for i, (f, d) in enumerate(((2.4, 1), (2.4, -1), (-5.6, 1), (-5.6, -1))):
        if sl: m.ell((f+(5.0 if f > 0 else 1.0), d*3.9, 1.5), (2.6, 2.0, 1.5), 'fur', f'l{i}', pat=lambda f, s, u: [((f > .45), 'miel')]); continue
        leg(m, f, d*3.4, 5.2+bob, 2.1, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'fonce', amp=2.0, lift=1.6)
    frimousse(m, H, P, f=.80, s=.52, u=.14, bs=.76, bu=-.14)


def serenade(m, P):
    """grand tetras : le chanteur de la montagne, eventail compris."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.1*P['walk']; lo = -2.6 if sl else 0; z = 9.4+bob+lo; ouv = .42+.22*b+.10*P['walk'] if not sl else .25
    if P['anim'] == 'hop': ouv = .5+.5*min(1, q*1.4)
    with m.push((0, 0, 0), ('f', sin(w)*6*P['walk'])):
        m.ell((-1.2, 0, z+b*.25), (6.2, 5.4, 5.6+b*.4), 'ardoise', 'body', ('s', 16), pat=lambda f, s, u: [((f > .20) & (u > -.35), 'vert'), ((f > .34) & (np.abs(u-.22) < .13), 'vert2'), ((u < -.62), 'blanc')])
        for k in range(11):                                       # l'eventail
            y = (k-5)/5; a = y*78*ouv*pi/180; L = 9.6-abs(y)*1.0; R = (-5.4, y*1.6, z+1.6); inc = 1.0-.62*ouv
            m.taper(R, (R[0]-2.2-L*inc*.8, R[1]+sin(a)*L, R[2]+cos(a)*L*(1-inc*.62)), 1.45, 1.35, 'noir', f'ev{k % 2}', n=11, mats=lambda t, k=k: 'blanc' if (.60 < t < .72) else 'noir' if k % 2 else 'ardoise')
        for d in S2:
            fl = P['flap']*46*q if P['anim'] == 'hop' else 4*abs(sin(w))*P['walk']
            with m.push((-.6, d*4.4, z+2.6), ('f', d*fl)): m.ell((-1.4, d*.7, -2.6), (5.0, 1.6, 3.6), 'brun', f'wing{d}', ('s', 14), pat=lambda f, s, u: [((np.sin(f*8-u*3) > .72), 'brun2')]); m.ell((2.0, d*1.2, -.6), (1.2, 1.1, 1.2), 'blanc', f'wing{d}')
        up = q*2.0+b*.8-(3.4 if sl else 0); N = (4.6, 0, z+7.8+up)
        m.taper((2.2, 0, z+2.6), N, 4.0, 2.9, 'vert', 'neck', n=7, bend=(-.5, 0, 0), mats=lambda t: 'ardoise' if t > .55 else 'vert')
        with m.push((N[0]+.6, 0, N[2]+1.8), ('s', (6 if sl else sin(w*2)*8*P['walk'])+q*12), ('f', P['sway']*9)):
            H = m.ell((0, 0, 0), (4.3, 4.5, 4.1), 'ardoise', 'head'); o = q*1.8+(.5*b if P['anim'] == 'idle' else 0)
            m.taper((3.2, 0, .1), (7.4, 0, -.7), 2.0, .9, 'bec', 'beak', n=7, bend=(0, 0, .6)); m.taper((3.0, 0, -1.2-o*.4), (6.2, 0, -1.8-o), 1.2, .8, 'bec2', 'beak2', n=5)
            for k in range(3): m.taper((2.2, (k-1)*1.1, -2.8), (2.8+q, (k-1)*1.7, -5.8+abs(k-1)*.8), 1.3, .7, 'noir', 'barbe', n=5)
            for d in S2: m.ell((1.3, d*2.6, 2.7), (1.9, 1.3, 1.0), 'rouge', f'sour{d}', ('u', d*-10), ('f', d*-22))
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); df = sin(a)*2.2*P['walk']; du = max(0, cos(a))*2.0*P['walk']-q*.7; m.taper((-.8, d*2.6, z-4.0), (df-.2, d*2.8, 1.6+du), 1.9, 1.3, 'blanc', f'ft{d}', n=6)
        for t in (-1, 0, 1): m.taper((df, d*2.8, 1.0+du), (df+3.0, d*2.8+t*1.4, .6+du), .85, .55, 'bec2', f'ft{d}', n=4)
    k = {'open': 'eyeB', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.68, d*.70, .10), k, 'iris' if k == 'eyeB' else None if P['eye'] == 'open' else 'bec')


def edredon(m, P):
    """blanchon : un oreiller avec des yeux."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; hp = .5+.5*sin(w); pw = P['walk']; z = 5.0-(.9 if sl else 0); av = 1.6*sin(w)*pw
    m.ell((-1.6+av*.3, 0, z+b*.25+hp*1.4*pw), (6.8, 6.2, 5.0+b*.4+hp*.6*pw), 'blanc', 'body', pat=lambda f, s, u: [((u < -.55), 'ombre')])
    for i in range(6): t = i/5; m.ell((-5.6-5.4*t-av*.2, P['sway']*.8*t, z-.6-1.6*t+q*3*t*t), (3.4-1.2*t, 4.8-2.6*t, 3.9-2.0*t), 'blanc', 'body')
    for d in S2: m.ell((-13.0-av*.2, d*2.2+P['sway']*.9, 1.8+q*3.2+(1.2*hp*pw)), (2.9, 1.7, .95), 'gris', f'pal{d}', ('u', -d*24), ('s', -14-q*20))
    for k in range(9): a = 2*pi*k/9+.3; m.taper((-1.8+cos(a)*4.8, sin(a)*5.0, z-.6), (-2.6+cos(a)*6.4, sin(a)*6.8, z-3.2+(k % 2)*.8), 1.7, .75, 'blanc', 'poil', n=5)
    with m.push((4.8+av*.6, 0, z+4.2+b*.7+hp*1.0*pw-(1.0 if sl else 0)), ('f', P['sway']*8), ('s', (2 if sl else 0)+q*6-sin(w)*4*pw)):
        H = m.ell((0, 0, 0), (6.0, 7.0, 5.8), 'blanc', 'head')
        for d in S2:
            m.ell((5.0, d*1.6, -1.9), (1.8, 2.1, 1.5), 'blanc', 'muz'); m.decal(H, (.74, d*.36, .62), 'dot', 'gris')
        m.ell((6.4, 0, -.9), (1.0, 1.4, .9), 'nez', 'nose')
        for k in range(3): m.taper((-.4, (k-1)*.9, 5.0), (-1.2, (k-1)*2.4+P['sway']*.5, 7.2-abs(k-1)*.9), 1.3, .7, 'blanc', 'tuft', n=5)
    for d in S2: m.taper((1.6+av*.4, d*5.0, z-2.0), (3.4+av*1.4+q*1.0, d*(8.4+q*1.2), 1.0+q*(5.5 if P['anim'] == 'hop' else 0)+(1-hp)*1.0*pw), 2.0, 1.2, 'blanc', f'nag{d}', n=8, mats=lambda t: 'gris' if t > .80 else 'blanc')
    frimousse(m, H, P, f=.80, s=.52, u=.12, bs=.76, bu=-.16)


def bourrasque(m, P):
    """faucon gerfaut : la neige, mais lancee tres vite."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.2*P['walk']; lo = -2.4 if sl else 0; fl = P['flap'] if P['anim'] == 'hop' else .06*b+.10*abs(sin(w))*P['walk']
    m.soft = True; tach = lambda f, s, u: [((np.sin(f*8+1)*np.sin(s*7)*np.sin(u*8+.5) > .42) & (f > -.6), 'reflet')]
    with m.push((0, 0, bob+lo), ('f', sin(w)*6*P['walk'])):
        m.ell((-1.4, 0, 8.8+b*.2), (6.0, 5.0, 5.9+b*.3), 'plume', 'body', ('s', 34), pat=tach)
        for k in (-1.5, -.5, .5, 1.5): m.taper((-5.4, k*1.0, 6.2), (-12.4+abs(k)*.6, k*1.7+P['sway']*.6, 3.4+q), 1.5, 1.0, 'plume', 'tail', n=10, mats=lambda t: 'reflet' if (.42 < t < .56 or .74 < t < .88) else 'plume')
        for d in S2: aile_corbeau(m, P, d, b, fl)
        with m.push((3.0, 0, 16.4+b*.6-(2.0 if sl else 0)), ('s', -8 if sl else sin(w*2)*7*P['walk']), ('u', P['sway']*16)):
            H = m.ell((0, 0, 0), (4.8, 5.0, 4.6), 'plume', 'head', pat=lambda f, s, u: [((np.abs(np.abs(s)-.80) < .09) & (u < .02) & (f > .1), 'fume2'), ((u > .55) & (np.sin(f*9)*np.sin(s*9+1) > .3), 'gris')])
            m.ell((4.4, 0, -.4), (1.5, 1.9, 1.5), 'cire', 'beak'); m.taper((5.2, 0, -.5), (7.4, 0, -2.6), 1.6, .8, 'bec', 'beak', n=7, bend=(.7, 0, .5))
            if q > .2: m.taper((4.4, 0, -2.0), (6.0, 0, -3.4), 1.0, .75, 'bec', 'beak2', n=4)
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*2.6*P['walk']; df = sin(a)*2.4*P['walk']
        m.taper((-1.2, d*2.4, 6.0+bob+lo), (-.6+df*.6, d*2.6, 2.8+du-q*.6), 2.3, 1.3, 'plume', f'ft{d}', n=6)       # la culotte
        for t in (-1, 0, 1): m.taper((df-.4, d*2.6, 1.3+du-q), (3.0+df, d*2.6+t*1.7, .8+du-q*(1.8 if P['anim'] == 'hop' else 1)), 1.0, .7, 'cire', f'ft{d}', n=5, mats=lambda t: 'bec' if t > .84 else 'cire')
    k = 'closed' if P['eye'] == 'closed' else 'fierce'
    for d in S2: m.decal(H, (.74, d*.62, .20), k, None if k == 'closed' else 'iris')


def oasis(m, P):
    """dromadaire : il a tout ce qu'il faut sur lui."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -7.6 if sl else 0; z = 12.0+bob+lo
    m.ell((-2.4, 0, z+b*.2), (7.2, 5.0, 4.6+b*.3), 'fur', 'body', pat=lambda f, s, u: [((u < -.55), 'clair')])
    m.taper((-2.6, 0, z+2.0), (-3.0-P['lag']*.8, P['sway']*.8, z+8.4+b*.4), 4.2, 2.2, 'fur', 'body', n=9, mats=lambda t: 'laine' if t > .80 else 'fur')     # la bosse
    for k in range(6): a = 2*pi*k/6+.4; m.taper((-2.9, 0, z+8.8+b*.4), (-3.1+cos(a)*2.3-P['lag'], sin(a)*2.5+P['sway'], z+9.2+(k % 2)*1.4+q*1.4), 1.6, .8, 'laine2' if k % 2 else 'laine', 'houppe', n=5, bend=(0, 0, 1.2))
    m.taper((-9.2, 0, z+.8), (-11.0-q*1.4, P['sway']*1.2, z-3.6+q*3), .95, .75, 'fur', 'tail', n=6); m.ell((-11.2-q*1.5, P['sway']*1.3, z-4.4+q*3), (1.1, 1.1, 1.5), 'laine2', 'tail')
    N = ((3.8, 0, z-.2), (9.6, 0, z-1.6), (7.0, 0, z+3.0), (8.0+P['walk']*.8, 0, z+8.4-(1.0 if sl else 0)))
    for i in range(15):                                          # cou en S
        t = i/14; v = 1-t; m.ell(tuple(v**3*N[0][k]+3*v*v*t*N[1][k]+3*v*t*t*N[2][k]+t**3*N[3][k] for k in range(3)), 3.2-1.0*min(1, t*1.4), 'fur', 'neck' if t > .3 else 'body', pat=lambda f, s, u: [((f > .35) & (u < .3), 'laine')])
    with m.push((8.8+P['walk']*.8, 0, z+11.0+b*.6-(1.6 if sl else 0)), ('f', P['sway']*8), ('s', (-6 if sl else 0)+sin(w*2)*5*P['walk']+q*8)):
        H = m.ell((0, 0, 0), (4.9, 5.5, 4.7), 'fur', 'head'); o = q*1.2+(P['sway']*.8 if P['anim'] == 'idle' else 0)
        m.taper((2.8, 0, -1.4), (6.6, 0, -2.0), 2.9, 2.5, 'clair', 'snout', n=6); m.ell((6.4, o*.6, -3.6-abs(o)*.3), (1.9, 2.0, 1.1), 'clair', 'levre')
        for d in S2: m.ell((8.4, d*1.1, -1.2), (.75, .8, .75), 'nez', 'nose')
        for k in range(5): m.taper((-.6, (k-2)*.9, 3.8), (-.6-(k % 2)*.8, (k-2)*1.9+P['sway']*.4, 6.6-abs(k-2)*.5), 1.4, .75, 'laine', 'tuft', n=5)
        for d in S2: m.taper((-1.4, d*4.0, 1.8), (-2.2-P['lag'], d*(7.0+q*.5), 3.6+q*1.6), 1.5, .85, 'fur', f'ear{d}', n=6)
    for i, (f, d) in enumerate(((2.2, 1), (2.2, -1), (-6.8, 1), (-6.8, -1))):
        if sl: m.ell((f+(3.4 if f > 0 else 2.2), d*4.0, 1.3), (3.6, 1.5, 1.3), 'fur', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*3.0*P['walk']+(1.8 if f > 0 else -1.8)*q; du = max(0, cos(a))*2.4*P['walk']-.5*q
        m.taper((f, d*2.7, z-2.4), (f+df*.5, d*2.7, 5.8+du*.6), 1.7, 1.45, 'fur', f'l{i}', n=7); m.ell((f+df*.5+.2, d*2.7, 5.6+du*.6), (1.6, 1.6, 1.5), 'laine', f'l{i}'); m.taper((f+df*.5, d*2.7, 5.4+du*.6), (f+df, d*2.7, 1.6+du), 1.35, 1.25, 'fur', f'l{i}', n=6); m.ell((f+df+.6, d*2.7, 1.0+du), (2.2, 1.9, 1.0), 'clair', f'l{i}')
    frimousse(m, H, P, f=.72, s=.64, u=.18, bs=.80, bu=-.22)


def sursaut(m, P):
    """gerboise : tout l'etonne, et tout la fait bondir."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; pw = P['walk']; saut = abs(sin(w))*3.0*pw; lo = -6.0 if sl else 0; z = 11.0+saut+lo; sw = P['sway']*1.8+cos(w)*.8*pw
    m.ell((-1.2, 0, z+b*.25), (5.6, 5.2, 5.0+b*.4), 'fur', 'body', ('s', 16), pat=lambda f, s, u: [((u < -.34) | ((f > .60) & (u < .3)), 'blanc')])
    if not sl:
        A, B, C_, D = (-5.4, 0, z-1.4), (-11.0, sw*.3, z-8.4), (-15.0, sw, z-1.0+q*2), (-13.2, sw*1.8, z+7.0+q*2.5)
        for i in range(26): t = i/25; v = 1-t; m.ell(tuple(v**3*A[k]+3*v*v*t*B[k]+3*v*t*t*C_[k]+t**3*D[k] for k in range(3)), .85 if t < .74 else .9+1.35*sin(pi*(t-.74)/.38), 'fur' if t < .74 else 'noir' if t < .88 else 'blanc', 'tail')
    else:
        for i in range(20): t = i/19; a = pi*(1.05-1.0*t); m.ell((cos(a)*7.6-.6, sin(a)*7.4, 1.3), .85 if t < .74 else .9+1.1*sin(pi*(t-.74)/.40), 'fur' if t < .74 else 'noir' if t < .88 else 'blanc', 'tail')
    with m.push((3.0, 0, z+4.6+b*.6-(1.0 if sl else 0)), ('f', P['sway']*8), ('s', (2 if sl else 0)+q*4+cos(w)*3*pw)):
        H = m.ell((0, 0, 0), (5.4, 6.4, 5.3), 'fur', 'head', pat=lambda f, s, u: [((f > .20) & (u < -.24), 'blanc')]); m.taper((3.8, 0, -1.6), (6.2, 0, -1.9), 2.2, 1.3, 'blanc', 'muz', n=4); m.ell((7.3, 0, -1.3), (.8, 1.1, .8), 'nez', 'nose')
        for d in S2:                                             # deux grandes oreilles rondes
            with m.push((-1.6, d*4.6, 3.6), ('f', -d*(34+P['sway']*d*6+(24 if sl else 0)-q*8)), ('s', 8+P['lag']*22)): m.ell((0, 0, 3.6), (1.3, 3.0, 4.6), 'fur', f'ear{d}', pat=lambda f, s, u: [((f > .1) & (s*s/.50+u*u/.60 < 1), 'rose')])
    for d in S2:
        if sl: m.ell((4.4, d*3.0, 1.0), (3.6, 1.3, 1.0), 'blanc', f'pd{d}'); continue
        ext = (saut/3.0)*pw if pw else q; A = (-4.4-1.0*ext, d*4.0, 4.6+saut*.9-1.4*q); F = (1.6-2.6*ext, d*4.2, .9+saut*.75-q*1.6*(P['anim'] == 'hop'))
        m.ell((-2.0, d*3.7, z-2.2), (3.0, 1.9, 2.7), 'fur', f'pd{d}', ('s', -20)); m.taper((-1.4, d*4.0, z-4.2), A, 1.5, 1.05, 'fur', f'pd{d}', n=7); m.taper(A, F, 1.05, 1.0, 'blanc', f'pd{d}', n=9); m.ell((F[0]+1.1, F[1], F[2]), (2.4, 1.4, .95), 'blanc', f'pd{d}')
        m.taper((3.4, d*2.4, z-1.2), (6.0+q*1.2, d*(1.7+q*2.2), z-2.8+q*3.0+b*.4), 1.05, .9, 'fur', f'bras{d}', n=5, mats=lambda t: 'blanc' if t > .7 else 'fur')
    frimousse(m, H, P, f=.76, s=.56, u=.12, bs=.78, bu=-.16)


def flair(m, P):
    """kiwi : il ne voit rien, il sent tout."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.4*P['walk']; lean = sin(w)*9*P['walk']; lo = -2.8 if sl else 0; z = 8.6+bob+lo
    with m.push((0, 0, 0), ('f', lean)):
        m.ell((-2.0, 0, z+b*.3), (6.6, 6.3, 6.0+b*.5), 'plume', 'body')
        for i in range(5):
            for j in range(9): y = (j-4)/4; e = math.sqrt(max(0, 1-(y*.86)**2)); f0 = 2.4-i*2.2; m.taper((f0, y*5.4, z+4.6*e+.4), (f0-2.2-P['lag'], y*(6.6+q*1.4), z+4.4*e-4.0-(1-e)*1.6+(1.0 if sl else 0)), 1.5, .7, 'plume2' if (i*2+j) % 3 == 0 else 'plume', f'pl{(i+j) % 2}', n=6, bend=(-.3, 0, .9))
        with m.push((4.2, 0, z+4.4+b*.6-(1.6 if sl else 0)), ('f', P['sway']*10-lean*.5), ('s', (-10 if sl else sin(w*2)*8*P['walk']-(8*b if P['anim'] == 'idle' else 0))+q*14)):
            H = m.ell((0, 0, 0), (5.1, 5.7, 5.0), 'plume', 'head', pat=lambda f, s, u: [((f > .30) & (u < .02+.3*np.abs(s)) & (np.abs(s) < .92), 'creme')])
            m.taper((4.0, 0, -.9), (13.4, 0, -4.4), 1.5, .85, 'bec', 'beak', n=14, bend=(0, 0, 1.1), mats=lambda t: 'bec2' if t > .86 else 'bec')
            for k in range(4): m.taper((-.8, (k-1.5)*1.0, 4.0), (-2.6-(k % 2), (k-1.5)*2.2+P['sway']*.5, 6.4-(k % 2)*.8), 1.2, .7, 'plume2' if k % 2 else 'plume', 'tuft', n=5)
            for d in S2: m.taper((3.6, d*2.6, -1.8), (5.6, d*5.6, -2.8+q), .7, .6, 'plume2', f'mou{d}', n=6)
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); df = sin(a)*2.8*P['walk']; du = max(0, cos(a))*2.6*P['walk']-q*.6
        if not sl: m.taper((-1.6, d*2.8, z-4.0), (-.6+df*.8, d*3.0, 1.6+du), 1.6, 1.15, 'patte', f'ft{d}', n=6)
        for t in (-1, 0, 1): m.taper((df-.2, d*3.0, 1.0+du), (3.6+df, d*3.0+t*1.8, .8+du), 1.0, .7, 'patte', f'ft{d}', n=5)
    frimousse(m, H, P, f=.70, s=.64, u=.26, bs=.76, bu=-.18)


def insomnie(m, P):
    """aye-aye : il ne dort jamais vraiment, il ecoute les murs."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -3.4 if sl else 0; z = 8.2+bob+lo; sw = P['sway']*2.2+sin(w)*1.6*P['walk']
    giv = lambda f, s, u: [((np.sin(f*11+s*3)*np.sin(s*9+u*7) > .52) & (u > -.4), 'givre')]
    m.ell((-2.2, 0, z+b*.25), (6.0, 4.9, 4.8+b*.4), 'poil', 'body', ('s', 12), pat=giv)
    if not sl: queue_souple(m, (-6.4, 0, z+.6), (-12.4, sw*.2, z-1.6), (-14.0, sw*.8, z+6.0+q*1.5), (-9.4, sw*1.6, z+11.6+q*2), lambda t: 1.6+1.5*sin(pi*min(1, t*.92+.02)), lambda t: 'givre' if t > .9 else 'poil2' if int(t*14) % 3 == 0 else 'poil', n=24, fondu=.12)
    else: m.taper((-6.6, -1.4, 2.6), (5.8, 7.2, 2.2), 2.3, 2.0, 'poil', 'tail', n=14, bend=(-2.6, 4.6, 0), mats=lambda t: 'givre' if t > .9 else 'poil2' if int(t*14) % 3 == 0 else 'poil')
    m.taper((1.6, 0, z+1.4), (3.4, 0, z+4.4-(1.4 if sl else 0)), 3.6, 3.2, 'poil', 'neck', n=4)
    with m.push((4.4, 0, z+6.6+b*.6-(2.2 if sl else 0)), ('f', P['sway']*14), ('s', (2 if sl else 0)+q*4)):
        ouvert = P['eye'] == 'open'
        def face(f, s, u):
            d2 = (np.abs(s)-.50)**2/.085+(u-.12)**2/.115; L = [((f > .02) & (u < .62-.5*(np.abs(np.abs(s)-.5))) & (np.abs(s) < .95), 'pale')]
            return L+[((f > .0) & (d2 < 1.0), 'oeil')] if ouvert else L
        H = m.ell((0, 0, 0), (5.4, 6.7, 5.5), 'poil', 'head', pat=face); m.taper((3.8, 0, -2.2), (6.0, 0, -2.8), 2.2, 1.5, 'pale', 'muz', n=4); m.ell((7.2, 0, -2.2), (.85, 1.2, .85), 'nez', 'nose')
        for d in S2:
            m.ell((-1.0, d*7.6, 4.0+q*.8), (1.2, 3.1, 4.3), 'oreille', f'ear{d}', ('f', -d*(38+P['lag']*16+(26 if sl else 0)-b*6)), pat=lambda f, s, u: [((f > .1) & (s*s+u*u < .46), 'rose')])
            if ouvert: m.decal(H, (.84, d*.48, .13), 'eyeS')
            elif P['eye'] == 'happy': m.decal(H, (.82, d*.46, .14), 'happy')
            else: m.decal(H, (.82, d*.46, .10), 'dodo')
        for k in range(5): m.taper((-.8, (k-2)*1.0, 4.4), (-1.6-(k % 2)*1.2, (k-2)*2.2+P['sway']*.5, 7.8-abs(k-2)*.8), 1.2, .65, 'givre' if k % 2 else 'poil', 'tuft', n=5)
    for i, (f, d) in enumerate(((1.8, 1), (1.8, -1), (-5.4, 1), (-5.4, -1))):
        if sl: m.ell((f+3.0, d*3.7, 1.2), (2.8, 1.4, 1.2), 'poil', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); av = f > 0; df = sin(a)*2.6*P['walk']+(1.6 if av else -1.6)*q; du = max(0, cos(a))*2.0*P['walk']+(q*4.0 if av else -.4*q); X = (f+df+(1.4 if av else 0), d*3.6, 1.3+du)
        m.taper((f, d*2.9, z-1.6), X, 1.7, 1.3, 'poil', f'l{i}', n=8, bend=(-.8, d*.8, 0))
        for k in (-1, 0, 1): L = 5.4 if (av and k == 0) else 3.2; m.taper(X, (X[0]+L, X[1]+k*1.7, max(.7, X[2]-.6)+(1.4 if L > 5 else 0)*(b+q)*.6), .9, .7, 'nuit', f'l{i}', n=7)


# ------------------------------------------------------------------ lot 19
def pointille(m, P):
    """bebe tapir : raye de points, pointille de rayures."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.9*P['walk']; lo = -3.6 if sl else 0; z = 8.0+bob+lo; rl = sin(w)*4*P['walk']
    raie = lambda f, s, u: [((np.abs(np.sin(u*5.2+.55)) < .42) & (np.sin(f*7.0+np.round(u*1.65)*1.9) > -.45) & (np.abs(s) > .12), 'creme'), ((u < -.62), 'creme')]
    with m.push((0, 0, 0), ('f', rl)):
        m.ell((-2.4, 0, z+b*.3), (7.2, 5.5, 5.3+b*.4), 'fur', 'body', ('s', 6), pat=raie); m.ell((-9.6, P['sway']*.5, z-.6), (1.2, 1.1, 1.5), 'fur', 'tail')
        m.taper((2.4, 0, z+.8), (4.4, 0, z+3.2-(1.4 if sl else 0)), 4.2, 3.9, 'fur', 'neck', n=4)
        with m.push((5.6, 0, z+5.6+b*.6-(2.0 if sl else 0)), ('f', P['sway']*8-rl*.5), ('s', (2 if sl else 0)+sin(w*2)*3*P['walk']+q*5)):
            H = m.ell((0, 0, 0), (5.7, 6.2, 5.4), 'fur', 'head', pat=lambda f, s, u: [((f > .1) & (u < -.34), 'creme')]); tr = P['sway']*1.4+(sin(w)*.8*P['walk'])
            m.taper((3.2, 0, -.9), (8.4, tr, -3.6+q*3.6+b*.5), 2.9, 1.7, 'fur', 'snout', n=9, bend=(.8, 0, .9), mats=lambda t: 'clair' if t > .55 else 'fur'); m.ell((8.8, tr*1.05, -3.9+q*3.8+b*.5), (1.2, 1.5, 1.1), 'rose', 'nose')
            for d in S2: m.ell((-1.4, d*5.0, 4.4), (1.3, 1.9, 2.5), 'fur', f'ear{d}', ('f', -d*(20+P['lag']*16)), pat=lambda f, s, u: [((u > .45), 'creme'), ((f > .15) & (s*s+u*u < .36), 'rose')])
            for d in S2: m.decal(H, (.70, d*.42, .66), 'dot2', 'creme')
    for i, (f, d) in enumerate(((2.6, 1), (2.6, -1), (-5.8, 1), (-5.8, -1))):
        if sl: m.ell((f+(4.4 if f > 0 else 1.6), d*3.6, 1.3), (2.7, 1.5, 1.3), 'fur', f'l{i}', pat=lambda f, s, u: [((f > .2), 'creme')]); continue
        leg(m, f, d*3.0, 5.6+bob, 1.8, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'creme', amp=2.2, lift=1.8)
    frimousse(m, H, P, f=.76, s=.56, u=.10, bs=.80, bu=-.20)


def virgule(m, P):
    """maki catta : la queue fait toute la ponctuation."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.1*P['walk']; lo = -3.6 if sl else 0; z = 8.4+bob+lo; sw = P['sway']*2.6+sin(w)*1.8*P['walk']; ann = lambda t: 'noir' if int(t*13+.5) % 2 else 'blanc'
    m.ell((-2.4, 0, z+b*.25), (6.2, 4.6, 4.5+b*.4), 'gris', 'body', ('s', -8), pat=lambda f, s, u: [((u < -.40), 'blanc')])
    if not sl:
        A, B, C_, D = (-7.2, 0, z+1.0), (-13.4, sw*.2, z-1.0), (-13.6, sw*.8, z+10.0+q), (-6.4, sw*1.5, z+14.4+q*2)
        for i in range(34): t = i/33; v = 1-t; m.ell(tuple(v**3*A[k]+3*v*v*t*B[k]+3*v*t*t*C_[k]+t**3*D[k] for k in range(3)), 1.35+.95*sin(pi*min(1, .12+t*.80)), 'gris' if t < .08 else ann(t), 'tail')
    else:
        for i in range(30): t = i/29; a = pi*(1.10-1.25*t); m.ell((cos(a)*8.0-.4, sin(a)*7.0, 2.0), 1.3+.8*sin(pi*min(1, .1+t*.8)), 'gris' if t < .08 else ann(t), 'tail')
    m.taper((2.0, 0, z+1.0), (3.8, 0, z+4.2-(1.4 if sl else 0)), 3.5, 3.0, 'gris', 'neck', n=4, pat=lambda f, s, u: [((f > .3) & (u < .3), 'blanc')])
    with m.push((5.0, 0, z+6.8+b*.6-(2.2 if sl else 0)), ('f', P['sway']*12), ('s', (0 if sl else sin(w*2)*3*P['walk'])+q*5)):
        ouvert = P['eye'] == 'open'
        def face(f, s, u):
            d2 = (np.abs(s)-.46)**2/.085+(u-.14)**2/.115; L = [((f > .0) & (u < .46+.10*np.cos(s*9)) & (np.abs(s) < .92), 'blanc'), ((f > .0) & (d2 < 1.9), 'noir')]
            return L+[((f > .0) & (d2 < (.82 if ouvert else 1.25)), 'ambre' if ouvert else 'gris')]
        H = m.ell((0, 0, 0), (5.1, 5.9, 5.0), 'gris', 'head', pat=face); m.taper((3.4, 0, -1.8), (7.0, 0, -2.4), 2.3, 1.5, 'blanc', 'snout', n=6, mats=lambda t: 'noir' if t > .52 else 'blanc')
        for d in S2:
            m.taper((-.8, d*3.8, 2.8), (-1.4-P['lag'], d*(6.4+q*.5), 6.2+q*.6), 2.2, 1.3, 'blanc', f'ear{d}', n=7); m.taper((.2, d*4.6, 3.7), (-.6-P['lag'], d*(6.0+q*.5), 5.6+q*.6), 1.1, .7, 'rose', f'ear{d}', n=5)
            if ouvert: m.decal(H, (.84, d*.44, .13), 'dot', 'nuit')
            else: m.decal(H, (.84, d*.45, .12), 'happy' if P['eye'] == 'happy' else 'closed', 'ambre')
    for i, (f, d) in enumerate(((2.4, 1), (2.4, -1), (-5.6, 1), (-5.6, -1))):
        if sl: m.ell((f+3.4, d*3.3, 1.2), (2.8, 1.3, 1.2), 'gris', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.8*P['walk']+(2.0 if f > 0 else -2.0)*q; du = max(0, cos(a))*2.2*P['walk']+(q*2.2 if f > 0 else -.6*q)
        m.taper((f, d*2.5, z-1.2), (f+df, d*2.9, 1.4+du), 1.75, 1.2, 'gris', f'l{i}', n=8, bend=(-.8 if f < 0 else .3, d*.5, 0)); m.ell((f+df+.9, d*2.9, 1.0+du), (2.0, 1.3, .95), 'nuit', f'l{i}')


def lambin(m, P):
    """lamantin : arrive toujours, mais plus tard."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; pw = P['walk']; hp = .5+.5*sin(w); av = 1.3*sin(w)*pw; z = 6.0-(.8 if sl else 0)
    mou = lambda f, s, u: [((u < -.46), 'clair'), ((u > .30) & (np.sin(f*4.6+1.2)*np.sin(s*4.4+.9) > .55), 'mousse')]
    m.ell((-1.6+av*.3, 0, z+b*.3+hp*.9*pw), (7.8, 6.7, 5.7+b*.4), 'peau', 'body', pat=mou)
    for i in range(6): t = i/5; m.ell((-6.4-4.8*t-av*.2, P['sway']*.9*t, z-.3-2.0*t+q*3.4*t*t+hp*.8*pw*t), (3.6-1.2*t, 5.0-2.4*t, 4.3-2.2*t), 'peau', 'body')
    with m.push((-12.0-av*.2, P['sway']*1.0, 3.4+q*3.8+hp*1.2*pw-(1.2 if sl else 0)), ('s', -10-q*30-sin(w)*10*pw)): m.ell((-3.0, 0, 0), (4.4, 5.0, 1.25), 'peau', 'tail', pat=lambda f, s, u: [((f < -.66), 'ombre')])
    with m.push((6.4+av*.5, 0, z+2.6+b*.6+hp*.7*pw-(.8 if sl else 0)), ('f', P['sway']*6), ('s', (0 if sl else 2)+q*7-sin(w)*3*pw)):
        H = m.ell((0, 0, 0), (5.8, 6.6, 5.5), 'peau', 'head')
        for d in S2:
            m.ell((4.5, d*2.1, -2.0), (2.7, 2.7, 2.3), 'clair', 'muz')
            for k in range(2): m.taper((6.4, d*(2.4+k*1.0), -2.2-k*.4), (7.2, d*(4.6+k*.6), -2.6-k*1.0+b*.3), .65, .6, 'ombre', f'mou{d}', n=4)
        m.ell((6.0, 0, -.7), (1.3, 1.7, 1.0), 'nez', 'nose')
    for d in S2: m.taper((2.8+av*.4, d*5.4, z-2.0), (4.6+av*2.0+q*1.0, d*(8.6+q*1.4), 1.2+q*(5.0 if P['anim'] == 'hop' else 0)+(1-hp)*1.0*pw), 2.4, 1.7, 'peau', f'nag{d}', n=8, mats=lambda t: 'ombre' if t > .82 else 'peau')
    frimousse(m, H, P, f=.70, s=.62, u=.24, bs=.86, bu=-.10)


def rancune(m, P):
    """murene : elle n'a rien oublie."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; pw = P['walk']; pts = []
    if sl:
        for i in range(44): t = i/43; a = -2*pi*1.55*t+.5; R = 8.2-4.6*t; pts.append((cos(a)*R-1.0, sin(a)*R, 2.0+2.8*t*t))
    else:
        for i in range(34):
            t = i/33; mont = max(0, (t-.58)/.42)**1.5; pts.append((-14.6+17.8*t+1.2*mont, (5.4+2.4*q)*sin(2*pi*(t*1.15)-w+(P['sway']*.5 if P['anim'] == 'idle' else q*1.2)+.6)*(1-t**1.6*.92), 2.6+mont*(7.6+b*.7)+q*9.0*(1-t)**1.5))
    n = len(pts); R = lambda t: 1.2+3.2*min(1, t*2.2)**.8; tache = lambda k: (lambda f, s, u: [((np.sin(k*1.3+.6)*np.sin(u*4.2+k*.9) > .52) & (np.abs(s) > .35), 'point')])
    for i, p in enumerate(pts):
        t = i/(n-1); r = R(t); m.ell(p, r, 'peau', 'body', pat=tache(i))
        if i < n-3: m.ell((p[0], p[1], p[2]+r*.80), (1.5, .75, r*.62+.5), 'nageoire', 'fin')
    p = pts[-1]
    with m.push((p[0]+2.4, p[1], p[2]+1.4+(1.4 if sl else 0)), ('u', P['sway']*16+(-10 if sl else sin(w)*8*pw)), ('s', (-4 if sl else -6)+q*16+sin(w*2)*3*pw)):
        o = (.25+.55*b+q*1.5)*(0 if sl else 1); H = m.ell((0, 0, .4), (5.6, 5.2, 4.8), 'peau', 'head', pat=lambda f, s, u: [((f < .1) & (np.sin(f*6)*np.sin(s*6+1) > .45), 'point')])
        m.taper((2.6, 0, .6), (8.2, 0, .3), 3.0, 2.0, 'peau', 'snout', n=7); m.taper((2.0, 0, -1.8-o*.4), (7.4, 0, -2.4-o*1.9), 2.4, 1.6, 'clair', 'jaw', n=7)
        if o > .3: m.taper((3.6, 0, -1.0-o*.4), (7.0, 0, -1.1-o*1.0), 1.8, 1.2, 'gueule', 'gueule', n=5)
        for d in S2:
            for k in range(2): m.taper((5.4+k*2.6, d*(1.7-k*.5), -.9), (5.6+k*2.6, d*(1.7-k*.5), -2.3), .75, .55, 'dent', f'tooth{d}', n=3)
            m.taper((8.8, d*1.1, 1.4), (10.0, d*1.8, 3.2), .7, .65, 'nageoire', f'nar{d}', n=4)
        for k in range(4): m.ell((-3.2+k*1.5, 0, 4.1+.6*sin(k)), (1.5, .75, 1.8), 'nageoire', 'fin')
        for d in S2: m.decal(H, (.62, d*.72, .30), 'closed' if P['eye'] == 'closed' else 'fierce', 'iris' if P['eye'] != 'closed' else 'point')


def bajoue(m, P):
    """tamia : il a de la place."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; pw = P['walk']; bob = abs(sin(w))*1.6*pw; lo = -2.4 if sl else 0; z = 6.6+bob+lo; sw = P['sway']*1.8+sin(w)*1.4*pw
    dos = lambda f, s, u: [((u < -.30), 'creme'), ((u > -.1) & (np.abs(np.abs(s)-.52) < .20), 'creme'), ((u > -.15) & ((np.abs(np.abs(s)-.26) < .10) | (np.abs(np.abs(s)-.80) < .10)), 'noir')]
    m.ell((-2.4, 0, z+b*.25), (6.0, 5.2, 4.9+b*.4), 'fur', 'body', ('s', 10), pat=dos)
    raie = lambda f, s, u: [((np.abs(s) < .30), 'noir')]
    if not sl:
        A, B, C_, D = (-6.6, 0, z+.4), (-11.2, sw*.2, z+.2), (-12.4, sw*.7, z+6.0+q*2), (-8.8, sw*1.3, z+9.8+q*2.5)
        for i in range(20): t = i/19; v = 1-t; m.ell(tuple(v**3*A[k]+3*v*v*t*B[k]+3*v*t*t*C_[k]+t**3*D[k] for k in range(3)), 1.3+1.5*sin(pi*min(1, .1+t*.72)), 'fur', 'tail', pat=raie)
    else: m.taper((-6.4, 1.2, 2.2), (3.6, 7.0, 2.0), 1.7, 2.3, 'fur', 'tail', n=12, bend=(-2.6, 3.0, 0), pat=lambda f, s, u: [((u > .55), 'noir')])
    with m.push((3.8, 0, z+4.6+b*.5-(1.2 if sl else 0)), ('f', P['sway']*9), ('s', (0 if sl else sin(w*2)*3*pw)+q*4)):
        H = m.ell((0, 0, 0), (5.4, 6.2, 5.2), 'fur', 'head', pat=lambda f, s, u: [((np.abs(s) < .11) & (u > .35), 'noir'), ((f > .1) & (np.abs(u-.50-.1*np.abs(s)) < .10) & (np.abs(s) > .26), 'creme')])
        g = 1+.10*b+.12*q
        for d in S2:
            m.ell((1.8, d*4.7, -2.2), (3.4*g, 3.5*g, 3.2*g), 'creme', f'joue{d}'); m.ell((-1.4, d*4.0, 4.8), (1.2, 1.8, 2.0), 'fur', f'ear{d}', pat=lambda f, s, u: [((f > .1) & (s*s+u*u < .42), 'rose')])
            m.decal(H, (.60, d*.80, -.02), 'blush', 'cheek')
        m.ell((4.4, 0, -1.9), (2.2, 2.6, 1.9), 'creme', 'muz'); m.ell((6.4, 0, -1.2), (.9, 1.2, .8), 'nez', 'nose')
        if P['eye'] == 'happy': m.ell((5.8, 0, -3.1), (.8, 1.0, .9), 'dent', 'tooth')
    for d in S2:
        a = 2*pi*(P['ph']+(0 if d > 0 else .16)); df = sin(a)*2.2*pw; du = max(0, cos(a))*1.5*pw
        if sl: m.ell((4.4, d*2.4, 1.0), (2.2, 1.2, 1.0), 'fur', f'av{d}'); m.ell((-1.4, d*4.4, 1.1), (3.0, 1.5, 1.1), 'fur', f'ar{d}'); continue
        m.taper((1.8, d*2.9, z-1.6), (3.0+df+q*2.0, d*(2.8+q*1.6), 1.2+du+q*3.0), 1.5, 1.1, 'fur', f'av{d}', n=6, mats=lambda t: 'creme' if t > .84 else 'fur')
        m.ell((-4.0, d*3.7, z-2.0), (3.2, 1.9, 2.9), 'fur', f'ar{d}'); m.taper((-4.2, d*4.0, z-3.4), (-3.6-df-q*1.8, d*4.0, 1.2+(1.5*pw-du)*.6), 1.5, 1.1, 'fur', f'ar{d}', n=5); m.ell((-2.8-df-q*1.8, d*4.1, 1.0+(1.5*pw-du)*.6), (2.4, 1.4, .95), 'creme', f'ar{d}')
    frimousse(m, H, P, f=.80, s=.50, u=.16, bf=.2, bs=.95, bu=-.9)


def trogne(m, P):
    """mandrill : la montagne a mis ses couleurs sur sa figure."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -4.4 if sl else 0; z = 9.6+bob+lo; rl = sin(w)*4*P['walk']
    with m.push((0, 0, 0), ('f', rl)):
        m.ell((-3.2, 0, z-.6+b*.25), (6.4, 5.4, 5.0+b*.3), 'poil', 'body', ('s', 12), pat=lambda f, s, u: [((f < -.80), 'bleu')]); m.ell((1.6, 0, z+1.2+b*.35), (5.6, 6.2, 5.7+b*.4), 'poil', 'body', pat=lambda f, s, u: [((u < -.35) & (f > 0), 'creme')])
        m.taper((-8.6, 0, z+2.4), (-9.8, P['sway']*.6, z+4.4+q), 1.2, .9, 'poil', 'tail', n=4)
        for k in range(7): a = (k-3)*26*pi/180; m.taper((.2, sin(a)*4.8, z+3.2+cos(a)*2.4), (-3.4-P['lag'], sin(a)*7.0, z+2.6+cos(a)*4.2), 1.9, .9, 'poil2' if k % 2 else 'poil', f'crin{k % 2}', n=6)
        with m.push((6.0, 0, z+5.4+b*.6-(2.0 if sl else 0)), ('f', P['sway']*8-rl*.5), ('s', (-4 if sl else sin(w*2)*4*P['walk'])+q*10)):
            for k in range(9): a = (k-4)*30*pi/180; m.taper((-.4, sin(a)*3.8, -cos(a)*3.0), (.4-P['lag']*.6, sin(a)*(7.4+q*.6), -cos(a)*7.4-.4), 2.2, .9, 'or' if k % 2 else 'or2', f'barbe{k % 2}', n=6)
            H = m.ell((0, 0, 0), (5.0, 5.6, 5.1), 'poil', 'head', pat=lambda f, s, u: [((f > .25) & (u < .40) & (np.abs(s) < .80), 'peau')])
            joue = lambda f, s, u: [((np.abs(s) < .34), 'rouge'), ((np.abs(s) >= .34) & (u > -.35) & (np.sin(s*17) > .35), 'bleu2')]
            m.taper((2.8, 0, -1.2), (7.4, 0, -2.4), 3.6, 3.0, 'bleu', 'snout', n=8, pat=joue); m.ell((9.4, 0, -1.9), (1.7, 2.4, 1.7), 'rouge', 'nose'); m.ell((8.0, 0, -4.4-q*1.2), (2.2, 2.3, 1.1), 'peau', 'levre')
            if q > .2: m.ell((8.6, 0, -4.0), (1.4, 1.7, .9), 'dent', 'tooth')
            for k in range(5): m.taper((-.6, (k-2)*1.2, 3.8), (-2.4-(k % 2)-P['lag'], (k-2)*1.9+P['sway']*.5, 8.2-abs(k-2)*1.0), 1.7, .8, 'poil2' if k % 2 else 'poil', 'tuft', n=6)
            for d in S2: m.ell((-.8, d*5.2, 1.0), (1.0, 1.4, 1.6), 'peau', f'ear{d}'); m.taper((3.4, d*.4, 2.8), (3.0, d*3.6, 2.6), 1.2, 1.0, 'poil2', f'sour{d}', n=5)
    for i, (f, d) in enumerate(((3.4, 1), (3.4, -1), (-5.4, 1), (-5.4, -1))):
        if sl: m.ell((f+(4.0 if f > 0 else 2.0), d*4.2, 1.5), (3.2, 1.8, 1.5), 'poil', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); av = f > 0; df = sin(a)*2.8*P['walk']+(1.8 if av else -1.8)*q; du = max(0, cos(a))*2.0*P['walk']+(q*2.4 if av else -.5*q)
        m.taper((f, d*(4.4 if av else 3.4), z-.4), (f+df, d*(4.4 if av else 3.6), 1.7+du), 2.4 if av else 2.2, 1.6, 'poil', f'l{i}', n=8); m.ell((f+df+.9, d*(4.4 if av else 3.6), 1.1+du), (2.3, 1.8, 1.1), 'peau', f'l{i}')
    eyes(m, H, P, f=.84, s=.42, u=.26, kind='eyeB', col='iris')


def igloo(m, P):
    """chiot husky : ne pour tirer, prefere etre porte."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -3.2 if sl else 0; z = 7.4+bob+lo; sw = P['sway']*1.4+sin(w*2)*1.0*P['walk']+(sin(P['ph2']*6*pi)*1.3 if P['anim'] == 'idle' else 0)
    m.ell((-2.4, 0, z+b*.3), (6.4, 5.2, 4.9+b*.4), 'fur', 'body', pat=lambda f, s, u: [((u < -.12), 'blanc')]); m.ell((2.6, 0, z+.6), (3.8, 4.6, 4.6), 'blanc', 'body', pat=lambda f, s, u: [((u > .35), 'fur')])
    if not sl: queue_souple(m, (-6.6, 0, z+1.4), (-10.6, sw*.3, z+3.0), (-10.0, sw*.9, z+9.2+q), (-5.2, sw*1.5, z+8.8+q*1.6), lambda t: 1.7+1.0*sin(pi*min(1, t*.85+.05)), lambda t: 'blanc' if t > .66 else 'fur', n=18, fondu=.24)
    else: m.taper((-6.6, .8, 2.4), (2.6, 6.6, 2.0), 1.9, 2.1, 'fur', 'tail', n=11, bend=(-2.6, 3.0, 0), mats=lambda t: 'blanc' if t > .68 else 'fur')
    with m.push((4.2, 0, z+5.6+b*.6-(2.0 if sl else 0)), ('f', P['sway']*10), ('s', (0 if sl else sin(w*2)*3*P['walk'])+q*4)):
        masque = lambda f, s, u: [((f > -.05) & (u < .60-.35*np.abs(s)), 'blanc'), ((np.abs(s) < .13-.10*np.clip(.3-u, 0, 1)) & (u > .02), 'fur'), ((f > .1) & (np.abs(s) > .74) & (u > -.2), 'fur')]
        H = m.ell((0, 0, 0), (5.6, 6.6, 5.4), 'fur', 'head', pat=masque); m.taper((3.8, 0, -1.8), (6.8, 0, -2.2), 2.5, 1.8, 'blanc', 'snout', n=5); m.ell((8.2, 0, -1.6), (1.0, 1.4, 1.0), 'nez', 'nose')
        if P['eye'] == 'happy': m.ell((7.0, .3, -4.0), (1.3, 1.1, .8), 'langue', 'langue')
        for d in S2:
            m.taper((-.8, d*3.7, 3.4), (-1.4-P['lag'], d*(4.9+P['lag']*.8), 8.2-(1.4 if sl else 0)), 2.3, .9, 'fur', f'ear{d}', n=8); m.taper((.2, d*3.9, 4.2), (-.5-P['lag'], d*(4.8+P['lag']*.8), 7.2-(1.4 if sl else 0)), 1.3, .7, 'rose', f'ear{d}', n=6)
        for k in range(3): m.taper((-.4, (k-1)*.9, 4.8), (-1.0, (k-1)*2.0+P['sway']*.4, 6.8-abs(k-1)*.7), 1.1, .65, 'fur', 'tuft', n=4)
    for i, (f, d) in enumerate(((2.4, 1), (2.4, -1), (-5.6, 1), (-5.6, -1))):
        if sl: m.ell((f+(4.4 if f > 0 else 1.6), d*3.5, 1.3), (2.6, 1.6, 1.3), 'blanc', f'l{i}'); continue
        leg(m, f, d*2.9, 5.0+bob, 1.8, 'blanc', P, (0, .5, .5, 0)[i], f'l{i}', 'blanc', amp=2.3, lift=1.8)
    frimousse(m, H, P, f=.78, s=.52, u=.10, bs=.78, bu=-.22)


def vapeur(m, P):
    """macaque des neiges : la figure au chaud, le reste au froid."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -3.6 if sl else 0; z = 7.8+bob+lo; rl = sin(w)*5*P['walk']
    with m.push((0, 0, 0), ('f', rl)):
        m.ell((-2.4, 0, z+b*.35), (6.6, 6.0, 5.6+b*.5), 'poil', 'body', pat=lambda f, s, u: [((u > .62) & (np.sin(f*8)*np.sin(s*7+1) > .1), 'givre')]); m.ell((-8.6, P['sway']*.6, z+1.2+q), 1.7, 'poil', 'tail')
        for k in range(10): a = 2*pi*k/10+.3; m.taper((-2.4+cos(a)*4.6, sin(a)*4.6, z-.4), (-3.0+cos(a)*6.6-P['lag']*.5, sin(a)*6.7, z-3.8+(k % 2)*1.0), 1.9, .8, 'poil2' if k % 2 else 'poil', f'pan{k % 2}', n=5)
        with m.push((4.4, 0, z+5.8+b*.6-(2.2 if sl else 0)), ('f', P['sway']*9-rl*.5), ('s', (-2 if sl else sin(w*2)*3*P['walk'])+q*6)):
            for k in range(11): a = (k-5)*31*pi/180; m.taper((-1.8, sin(a)*4.4, cos(a)*3.6), (-3.0-P['lag'], sin(a)*(7.9+q*.5), cos(a)*7.0+.3), 2.0, .8, 'poil2' if k % 2 else 'poil', f'criniere{k % 2}', n=5)
            H = m.ell((0, 0, 0), (5.6, 6.6, 5.6), 'poil', 'head', pat=lambda f, s, u: [((f > .20) & ((s/.76)**2+((u-.04)/.66)**2 < 1) & ~((u > .42) & (np.abs(s) < .14)), 'peau')])
            m.ell((4.6, 0, -2.0), (2.6, 3.0, 2.2), 'peau', 'muz')
            for d in S2: m.decal(H, (.93, d*.09, -.12), 'dot', 'nez')
            if P['eye'] == 'happy': m.ell((6.5, 0, -2.9), (.9, 1.5, .8), 'nez', 'muz')
            for k in range(5): m.ell((-1.6+(k % 2)*1.8, (k-2)*2.0, 5.2-abs(k-2)*.7), (1.7, 1.6, 1.1), 'givre', 'neige')
    for i, (f, d) in enumerate(((2.6, 1), (2.6, -1), (-5.2, 1), (-5.2, -1))):
        if sl: m.ell((f+(4.0 if f > 0 else 1.8), d*3.9, 1.4), (2.6, 1.7, 1.4), 'poil', f'l{i}', pat=lambda f, s, u: [((f > .5), 'peau')]); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); av = f > 0; df = sin(a)*2.4*P['walk']+(1.8 if av else -1.6)*q; du = max(0, cos(a))*1.8*P['walk']+(q*2.0 if av else -.5*q)
        m.taper((f, d*3.6, z-1.6), (f+df, d*3.8, 1.6+du), 2.1, 1.5, 'poil', f'l{i}', n=7); m.ell((f+df+.9, d*3.8, 1.0+du), (2.0, 1.6, 1.0), 'peau', f'l{i}')
    m.soft = True; k = {'open': 'eyeK', 'closed': 'dodo', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.84, d*.42, .12), k, 'iris' if k == 'eyeK' else None)


def ronron(m, P):
    """lionceau : il rugit, mais tout bas."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -3.0 if sl else 0; z = 7.0+bob+lo; sw = P['sway']*2.0+sin(w)*1.4*P['walk']
    m.ell((-2.6, 0, z+b*.3), (6.2, 5.0, 4.7+b*.4), 'fur', 'body', pat=lambda f, s, u: [((u < -.38), 'creme'), ((u > -.1) & (np.sin(f*6.5+1)*np.sin(s*6+.6)*np.sin(u*5+.5) > .42), 'tache')])
    if not sl:
        queue_souple(m, (-6.8, 0, z+.6), (-10.6, sw*.2, z-.6), (-11.4, sw*.8, z+4.2+q), (-9.6, sw*1.5, z+7.6+q*1.8), lambda t: 1.45-.35*t, lambda t: 'fur', n=16, fondu=.28); m.ell((-9.4, sw*1.6, z+8.6+q*1.9), (1.8, 1.8, 2.1), 'touffe', 'tuftq')
    else: m.taper((-6.8, 1.0, 2.0), (1.8, 6.6, 1.5), 1.4, 1.1, 'fur', 'tail', n=11, bend=(-2.4, 2.8, 0)); m.ell((3.0, 6.6, 1.7), (2.1, 1.7, 1.6), 'touffe', 'tuftq')
    with m.push((3.8, 0, z+6.0+b*.6-(2.2 if sl else 0)), ('f', P['sway']*9), ('s', (0 if sl else sin(w*2)*3*P['walk'])+q*4)):
        H = m.ell((0, 0, 0), (6.0, 7.1, 5.8), 'fur', 'head', pat=lambda f, s, u: [((u > .66) & (np.abs(np.abs(s)-.2) < .09) & (f > .1), 'tache'), ((u < -.56), 'creme')])
        for d in S2:
            m.ell((4.8, d*1.5, -2.2), (2.1, 2.1, 1.7), 'creme', 'muz'); m.ell((-1.6, d*5.7, 4.5), (1.5, 2.7, 2.6), 'fur', f'ear{d}', ('u', d*8), pat=lambda f, s, u: [((f > .1) & (s*s+u*u < .46), 'creme')])
        m.ell((4.4, 0, -3.6), (1.9, 1.9, 1.3), 'creme', 'jaw'); m.ell((6.5, 0, -1.0), (1.0, 1.6, .95), 'nez', 'nose')
        if P['eye'] == 'happy': m.ell((6.3, 0, -3.2), (.8, 1.2, .8), 'langue', 'jaw')
        for k in range(5): m.taper((.4, (k-2)*.8, 4.8), (1.4-(k % 2)*2.0, (k-2)*1.9+P['sway']*.5, 7.8-abs(k-2)*.7), 1.4, .75, 'touffe', 'tuft', n=5)
    for i, (f, d) in enumerate(((2.2, 1), (2.2, -1), (-5.6, 1), (-5.6, -1))):
        if sl: m.ell((f+(4.6 if f > 0 else 1.4), d*3.4, 1.3), (2.8, 1.8, 1.3), 'fur', f'l{i}', pat=lambda f, s, u: [((f > .3), 'creme')]); continue
        leg(m, f, d*2.9, 4.8+bob, 1.9, 'fur', P, (0, .5, .5, 0)[i], f'l{i}', 'creme', amp=2.3, lift=1.8)
    frimousse(m, H, P, f=.80, s=.52, u=.12, bs=.78, bu=-.18)


def pagaille(m, P):
    """phacochere : la queue en antenne, et tout le monde s'ecarte."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.3*P['walk']; lo = -5.0 if sl else 0; z = 10.2+bob+lo; dr = 1 if P['anim'] in ('walk', 'hop') else .35
    m.ell((-2.8, 0, z+b*.25), (7.0, 5.2, 5.0+b*.4), 'peau', 'body', pat=lambda f, s, u: [((u < -.55), 'peau2')]); m.ell((1.8, 0, z+.8), (4.6, 5.3, 5.3), 'peau', 'body')
    if not sl: E = (-9.8-2.6*(1-dr), P['sway']*1.2, z+2.0+8.4*dr-2.6*(1-dr)); m.taper((-8.8, 0, z+1.8), E, 1.0, .8, 'peau', 'tail', n=9); m.ell((E[0]-.2, E[1], E[2]+(1.2 if dr > .5 else -.8)), (1.3, 1.3, 1.9), 'crin', 'tail')
    for k in range(9):                                           # la criniere, en vrac
        f = 4.6-k*1.35; h = 4.9-.03*(k-3)**2; m.taper((f, 0, z+h), (f-2.6-P['lag']*1.6, ((-1)**k)*(1.6+P['sway']*.5), z+h+3.6+q*1.6-(k % 3)*.8), 1.7, .75, 'crin2' if k % 2 else 'crin', f'crin{k % 2}', n=6)
    with m.push((6.2, 0, z+3.4+b*.5-(1.2 if sl else 0)), ('f', P['sway']*7), ('s', (-6 if sl else -4+sin(w*2)*4*P['walk'])+q*10)):
        H = m.ell((0, 0, 0), (5.0, 5.6, 5.2), 'peau', 'head'); m.taper((2.6, 0, -1.0), (9.0, 0, -3.8), 4.0, 3.0, 'peau', 'snout', n=9, pat=lambda f, s, u: [((u < -.5), 'peau2')]); m.ell((11.4, 0, -4.4), (1.3, 3.2, 2.4), 'groin', 'nose', ('s', -8))
        for d in S2:
            m.ell((12.5, d*1.2, -4.5), (.7, .75, .8), 'crin2', 'nose'); m.taper((8.0, d*2.6, -4.2), (8.8, d*6.4, -.4+q*.4), 1.35, .75, 'defense', f'tusk{d}', n=9, bend=(.8, d*1.4, -1.4)); m.ell((5.0, d*3.7, -2.6), (1.3, 1.5, 1.2), 'peau2', f'verrue{d}')
            m.taper((-.8, d*3.8, 3.0), (-2.6-P['lag'], d*(6.8+q), 6.2+q*.8), 1.9, .9, 'peau', f'ear{d}', n=6, mats=lambda t: 'crin' if t > .75 else 'peau')
        for k in range(4): m.taper((1.0, (k-1.5)*1.2, 4.2), (2.4-(k % 2)*3, (k-1.5)*2.0+P['sway']*.6, 7.6+q*.8), 1.5, .75, 'crin' if k % 2 else 'crin2', 'tuft', n=5)
    for i, (f, d) in enumerate(((2.8, 1), (2.8, -1), (-6.0, 1), (-6.0, -1))):
        if sl: m.ell((f+(4.0 if f > 0 else 2.0), d*3.6, 1.2), (3.0, 1.4, 1.2), 'peau', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*3.2*P['walk']+(2.0 if f > 0 else -2.0)*q; du = max(0, cos(a))*2.6*P['walk']-.5*q
        m.taper((f, d*2.9, z-2.0), (f+df, d*2.9, 1.6+du), 2.0, 1.15, 'peau', f'l{i}', n=8); m.ell((f+df+.3, d*2.9, 1.0+du), (1.6, 1.4, 1.0), 'crin2', f'l{i}')
    k = {'open': 'eyeB', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.66, d*.62, .46), k, 'iris' if k == 'eyeB' else None)


def bille(m, P):
    """cloporte : au moindre bruit, il devient une bille."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; pw = P['walk']; z = 2.4+q*1.4
    if sl:                                                       # roule en boule
        with m.push((0, 0, 6.2+b*.25)):
            m.ell((0, 0, 0), (6.6+b*.2, 6.4+b*.2, 6.2+b*.2), 'dos', 'body', pat=lambda f, s, u: [((np.sin(np.arctan2(u, f)*4.5+.5) > .86), 'dos2'), ((np.abs(s) > .80), 'bord')])
            H = m.ell((3.0, 0, .4), (4.6, 5.9, 4.7), 'jaune', 'head')
            for d in S2: m.taper((5.6, d*2.2, 2.4), (6.4, d*5.4, 2.2+b*.3), .8, .7, 'bord', f'ant{d}', n=5, bend=(.4, 0, .6))
    else:
        for i in range(8):                                       # les arceaux de la carapace
            t = i/7; e = sin(pi*(.16+.74*t)); f = 4.6-11.8*t; m.ell((f, 0, z+1.2+.35*sin(w*2-t*6)*pw+b*.25), (2.0, 6.9*e, 7.2*e+b*.3), 'dos' if i % 2 else 'dos2', f'arc{i % 2}', pat=lambda f, s, u: [((np.abs(s) > .915), 'bord')])
        for d in S2: m.taper((-7.4, d*1.4, z+.8), (-10.0-q, d*2.6, z+.4+q*2), 1.1, .75, 'bord', f'cq{d}', n=5)
        for i in range(6):
            for d in S2: a = 2*pi*(P['ph']+i/6+(0 if d > 0 else .5)); f = 4.0-i*1.9; e = sin(pi*(.22+.12*i)); m.taper((f, d*4.4*e, z+.6), (f+sin(a)*1.5*pw, d*(6.7*e+.6+q*1.2), .8+max(0, cos(a))*1.3*pw), .95, .8, 'jaune', f'p{i}{d}', n=4)
        with m.push((6.6, 0, z+3.4+b*.4), ('f', P['sway']*8), ('s', q*8)):
            H = m.ell((0, 0, 0), (4.8, 6.7, 5.0), 'jaune', 'head')
            for d in S2: T = (3.4-P['lag']*1.6, d*(7.0+q), 7.6+P['sway']*d*.8+q*1.6+b*.4); m.taper((.8, d*3.2, 3.8), T, .85, .7, 'dos', f'ant{d}', n=8, bend=(-.4, d*.6, 1.8))
            if P['eye'] == 'happy': m.ell((4.1, 0, -1.6), (.7, 1.1, .7), 'bouche', 'head')
    frimousse(m, H, P, f=.82, s=.46, u=.10, bs=.76, bu=-.26)


def hantise(m, P):
    """chouette effraie : on ne l'entend jamais, c'est bien ca le probleme."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.2*P['walk']; lo = -2.2 if sl else 0; fl = P['flap'] if P['anim'] == 'hop' else .05*b+.08*abs(sin(w))*P['walk']; m.soft = True
    with m.push((0, 0, bob+lo), ('f', sin(w)*7*P['walk'])):
        m.ell((-1.0, 0, 9.4+b*.2), (5.2, 5.2, 6.6+b*.3), 'plume', 'body', ('s', 14), pat=lambda f, s, u: [((f > .02), 'blanc'), ((f > .1) & (np.sin(s*8+.4)*np.sin(u*9) > .62), 'fume')])
        for k in (-1, 0, 1): m.taper((-4.2, k*1.2, 5.6), (-7.6, k*1.8+P['sway']*.5, 2.6+q*1.4), 1.6, 1.1, 'plume', 'tail', n=7, mats=lambda t: 'fume' if .5 < t < .7 else 'plume')
        for d in S2: aile_corbeau(m, P, d, b, fl)
        with m.push((1.4, 0, 17.4+b*.6-(2.4 if sl else 0)), ('u', P['sway']*22), ('f', P['sway']*16), ('s', (-4 if sl else sin(w*2)*5*P['walk'])+q*4)):
            def coeur_(f, s, u):
                a = np.abs(s); C1 = ((a-.34)**2/.150+(u-.16)**2/.200 < 1) | ((a < .52*(u+.92)) & (u < .1)); C2 = ((a-.34)**2/.230+(u-.16)**2/.300 < 1) | ((a < .60*(u+1.05)) & (u < .1))
                return [((f > .05) & C2, 'bord'), ((f > .05) & C1, 'blanc'), ((f < .1) & (np.sin(f*9)*np.sin(s*8+u*5) > .45), 'fume')]
            H = m.ell((0, 0, 0), (5.2, 6.8, 5.8), 'plume', 'head', pat=coeur_); m.taper((4.6, 0, .4), (5.8, 0, -2.0), 1.0, .75, 'bec', 'beak', n=6, bend=(.3, 0, 0))
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*2.4*P['walk']; df = sin(a)*2.2*P['walk']
        m.taper((-.8, d*2.2, 5.6+bob+lo), (-.2+df*.7, d*2.4, 1.8+du-q*.6), 1.9, 1.2, 'blanc', f'ft{d}', n=6)
        for t in (-1, 0, 1): m.taper((df-.2, d*2.4, 1.1+du-q*.6), (2.8+df, d*2.4+t*1.5, .8+du-q*1.2), .95, .7, 'bec2', f'ft{d}', n=4)
    k = {'open': 'eyeB', 'closed': 'dodo', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.84, d*.40, .12), k, 'iris' if k == 'eyeB' else None)


# ------------------------------------------------------------------ lot 20
def rouquin(m, P):
    """renardeau roux : malin, surtout quand personne ne regarde."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lo = -3.4 if sl else 0; z = 7.6+bob+lo; sw = P['sway']*2.2+sin(w)*1.6*P['walk']
    m.ell((-2.4, 0, z+b*.25), (6.0, 4.6, 4.5+b*.4), 'roux', 'body', pat=lambda f, s, u: [((u < -.50), 'blanc')]); m.ell((2.4, 0, z+.4), (3.4, 4.0, 4.0), 'roux', 'body', pat=lambda f, s, u: [((f > .25) & (u < .4), 'blanc')])
    if not sl: queue_souple(m, (-6.2, 0, z+.8), (-9.8, sw*.2, z+.4), (-11.8, sw*.8, z+3.6+q), (-10.6, sw*1.5, z+7.8+q*1.6), lambda t: 1.6+1.7*sin(pi*min(1, t*.86+.04)), lambda t: 'blanc' if t > .72 else 'roux', n=18, fondu=.24)
    else: m.taper((-6.0, 1.2, 2.4), (5.4, 6.6, 2.2), 2.0, 2.6, 'roux', 'tail', n=13, bend=(-3.0, 3.6, 0), mats=lambda t: 'blanc' if t > .72 else 'roux')
    with m.push((4.0, 0, z+5.6+b*.6-(2.2 if sl else 0)), ('f', P['sway']*9), ('s', (0 if sl else sin(w*2)*3*P['walk'])+q*4)):
        H = m.ell((0, 0, 0), (5.4, 6.7, 5.3), 'roux', 'head', pat=lambda f, s, u: [((f > -.1) & (u < .02+.30*(np.abs(s)-.45)) & (np.abs(s) > .10), 'blanc'), ((u < -.45), 'blanc')])
        m.taper((3.6, 0, -1.4), (7.4, 0, -2.4), 2.4, 1.4, 'roux', 'snout', n=6, pat=lambda f, s, u: [((np.abs(s) > .45) | (u < -.1), 'blanc')]); m.ell((8.5, 0, -2.0), (.95, 1.3, .95), 'nez', 'nose')
        for d in S2:
            m.taper((-.8, d*3.9, 3.0), (-1.4-P['lag'], d*(5.6+P['lag']*.8+q*.4), 9.2-(1.8 if sl else 0)), 2.5, .85, 'roux', f'ear{d}', n=9, mats=lambda t: 'noir' if t > .62 else 'roux'); m.taper((.4, d*4.1, 3.8), (-.4-P['lag'], d*(5.3+P['lag']*.8+q*.4), 7.4-(1.8 if sl else 0)), 1.4, .7, 'blanc', f'ear{d}', n=6)
    for i, (f, d) in enumerate(((2.2, 1), (2.2, -1), (-5.2, 1), (-5.2, -1))):
        if sl: m.ell((f+(4.2 if f > 0 else 1.6), d*3.2, 1.2), (2.5, 1.4, 1.2), 'noir', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.5*P['walk']+(1.7 if f > 0 else -1.7)*q; du = max(0, cos(a))*2.0*P['walk']-.5*q
        m.taper((f, d*2.5, z-1.6), (f+df, d*2.6, 1.5+du), 1.7, 1.25, 'roux', f'l{i}', n=8, mats=lambda t: 'noir' if t > .48 else 'roux'); m.ell((f+df+.6, d*2.6, 1.0+du), (1.8, 1.4, 1.0), 'noir', f'l{i}')
    frimousse(m, H, P, f=.76, s=.54, u=.18, bs=.80, bu=-.16)


def ramure(m, P):
    """lucane : se prend pour un cerf, et personne n'ose lui dire."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; pw = P['walk']; bob = abs(sin(w))*.5*pw; lo = -1.6 if sl else 0; z = 5.4+bob+lo; ouv = q if P['anim'] == 'hop' else 0
    m.ell((-3.6, 0, z), (6.4, 4.7, 3.6), 'noir', 'body')
    for d in S2:                                                 # elytres, qui s'ouvrent pour voler
        if ouv > .15:
            with m.push((-1.0, d*2.0, z+2.2), ('u', d*(38+20*P['flap'])*ouv), ('f', d*(8+P['flap']*30)*ouv)): m.ell((-6.0, d*2.6, .2), (6.6, 3.0, .75), 'aile', f'voile{d}')
        with m.push((.6, d*1.0, z+.6), ('u', d*30*ouv), ('f', d*46*ouv)): m.ell((-4.6, d*1.7, .6+b*.2), (6.6, 3.7, 4.1), 'elytre', f'el{d}', pat=lambda f, s, u: [((u < -.35), 'noir')])
    m.ell((2.2, 0, z+.9), (3.0, 5.0, 3.9), 'thorax', 'thorax', pat=lambda f, s, u: [((np.abs(u-.2) < .08) & (np.abs(s) < .6), 'noir')])
    for i in range(3):
        for d in S2:
            a = 2*pi*(P['ph']+(i % 2)*.5+(0 if d > 0 else .5)); f = 2.4-i*3.4; df = sin(a)*1.8*pw; du = max(0, cos(a))*1.6*pw; K = (f+(1.6-i*1.6)+df*.5, d*7.0, z+.8+du*.5-(1.2 if sl else 0)); T = (f+(3.0-i*2.8)+df, d*(9.2-q*2.4), .8+du-q*.6)
            m.taper((f, d*3.0, z-1.4), K, 1.25, 1.05, 'thorax', f'p{i}{d}', n=5); m.taper(K, T, 1.0, .7, 'noir', f'p{i}{d}', n=6)
    with m.push((5.4, 0, z+1.8+b*.35-(.6 if sl else 0)), ('s', (-12 if sl else 0)+b*5+q*16+sin(w*2)*3*pw), ('u', P['sway']*8)):
        H = m.ell((0, 0, 0), (4.4, 5.7, 4.3), 'face', 'head', pat=lambda f, s, u: [((f > .3) & (u < -.34), 'clair')]); ser = 1-.32*q+.10*b
        for d in S2:
            A = (.4, d*2.6, 3.0); B = (2.2, d*(7.2*ser+.6), 10.4); C_ = (2.8, d*(3.0*ser+.4), 16.6)
            m.taper(A, B, 1.7, 1.45, 'bois', f'man{d}', n=9, bend=(-.4, d*1.0, .2)); m.taper(B, C_, 1.45, .85, 'bois', f'man{d}', n=9, bend=(.8, d*1.4, .4))
            m.taper((2.2, d*(7.0*ser+.6), 10.0), (3.2, d*(3.6*ser+.4), 11.0), 1.1, .75, 'bois', f'man{d}', n=5); m.taper((2.4, d*(7.2*ser+.6), 12.6), (2.2, d*(9.4*ser+.6), 15.8), 1.05, .75, 'bois', f'man{d}', n=5)
            m.taper((2.4, d*3.8, .2), (5.6, d*(7.4+P['sway']*.4), -.6+q*1.6), .75, .7, 'noir', f'ant{d}', n=6); m.ell((6.0, d*7.8, -.6+q*1.6), (1.3, .9, .9), 'bois', f'ant{d}')
    m.soft = True; eyes(m, H, P, f=.80, s=.54, u=.16, kind='eyeB', col='iris')


def pantoufle(m, P):
    """lapin de mer (une limace !) : moelleux des deux cotes."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; pw = P['walk']; et = sin(w)*pw; z = 4.6+q*.6-(.5 if sl else 0); m.soft = True
    pois = lambda f, s, u: [((np.sin(f*9.5+.8)*np.sin(s*9+1.2)*np.sin(u*8+.9) > .50) & (u > -.2), 'pois')]
    m.ell((-1.6-et*.6, 0, z+b*.3), (7.8+et*.9, 6.2-et*.3, 5.2+b*.4-et*.4), 'laine', 'body', pat=pois)
    for k in range(16):                                          # l'ourlet ondule
        a = 2*pi*k/16; o = sin(a*4-w*(1 if pw else 0)+P['ph2']*2*pi*(1-pw))*.7; m.ell((-1.4+cos(a)*(8.0+et*.9), sin(a)*6.6, 1.5+o*.6+q*(1.2+o)), (2.0, 1.7, 1.25), 'ourlet' if k % 2 else 'laine', 'jupe')
    for k in range(7):                                           # la houppette-branchie
        a = 2*pi*k/7; m.taper((-6.8, 0, z+3.2), (-7.8+cos(a)*2.4-P['lag']*.6, sin(a)*2.9+P['sway']*.6, z+6.6+sin(k*2.1)*.6+q*1.4+b*.4), 1.5, 1.0, 'rosee' if k % 2 else 'laine', f'houp{k % 2}', n=5)
    with m.push((4.4+et*.8, 0, z+2.0+b*.5-(.8 if sl else 0)), ('f', P['sway']*7), ('s', q*8+et*3)):
        H = m.ell((0, 0, 0), (5.4, 6.5, 5.0), 'laine', 'head')
        for d in S2:                                             # les « oreilles »
            T = (-1.4-P['lag']*2.4-(2.0 if sl else 0), d*(4.6+q*1.2+P['lag']*.6+(1.6 if sl else 0)), 10.6-(4.0 if sl else 0)+q*.8+b*.4); m.taper((-.2, d*2.8, 3.2), T, 1.9, 1.5, 'laine', f'ear{d}', n=11, bend=(.6, d*.6, 0), mats=lambda t: 'pois' if t > .70 else 'laine')
            m.ell((3.4, d*4.6, -2.6), (1.5, 1.5, 1.1), 'ourlet', f'palpe{d}')
        m.ell((5.2, 0, -.9), (.75, 1.1, .7), 'nez', 'nose')
    frimousse(m, H, P, f=.80, s=.50, u=.10, bs=.76, bu=-.20)


def rapine(m, P):
    """goeland : ce qui est a toi est a lui, surtout si ca se mange."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.2*P['walk']; lo = -2.6 if sl else 0; fl = P['flap'] if P['anim'] == 'hop' else .06*b+.10*abs(sin(w))*P['walk']; m.soft = True
    with m.push((0, 0, bob+lo), ('f', sin(w)*7*P['walk'])):
        m.ell((-1.6, 0, 8.6+b*.2), (6.8, 5.2, 5.4+b*.3), 'blanc', 'body', ('s', 18), pat=lambda f, s, u: [((u > .45) & (f < .35), 'plume')])
        for k in (-1, 0, 1): m.taper((-6.4, k*1.2, 7.4), (-11.0, k*2.0+P['sway']*.6, 6.0+q*1.6), 1.6, 1.0, 'blanc', 'tail', n=8)
        for d in S2: aile_corbeau(m, P, d, b, fl)
        with m.push((3.6, 0, 15.6+b*.8-(2.6 if sl else 0)), ('s', -6 if sl else sin(w*2)*7*P['walk']+q*16), ('f', P['sway']*12), ('u', P['sway']*14)):
            H = m.ell((0, 0, 0), (5.0, 5.3, 4.8), 'blanc', 'head'); o = q*2.4
            m.taper((3.4, 0, -.2), (8.6, 0, -.9), 2.0, 1.4, 'bec', 'beak', n=8, bend=(0, 0, .5)); m.taper((8.4, 0, -.9), (9.4, 0, -2.4), 1.35, .75, 'bec', 'beak', n=5)
            m.taper((3.0, 0, -1.8-o*.3), (7.6, 0, -2.4-o), 1.5, 1.0, 'bec', 'beak2', n=6, mats=lambda t: 'rouge' if .55 < t < .85 else 'bec')
            if o > .6: m.taper((3.4, 0, -1.4-o*.2), (6.6, 0, -1.7-o*.6), 1.2, .8, 'rouge', 'gueule', n=4)
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*2.6*P['walk']; df = sin(a)*2.6*P['walk']
        m.taper((-1.0, d*2.3, 4.8+bob+lo), (-.6+df, d*2.5, 1.4+du-q*.6), 1.2, 1.0, 'patte', f'ft{d}', n=5); m.ell((1.2+df, d*2.7, .8+du-q*(1.6 if P['anim'] == 'hop' else 1)), (2.5, 2.0, .85), 'patte', f'ft{d}', ('u', d*10))
    k = 'closed' if P['eye'] == 'closed' else 'fierce'
    for d in S2: m.decal(H, (.72, d*.62, .24), k, None if k == 'closed' else 'iris')


def frange(m, P):
    """poney shetland : il y a surement un poney la-dessous."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.3*P['walk']; lo = -4.6 if sl else 0; z = 8.8+bob+lo; sw = P['sway']*1.6+sin(w)*1.4*P['walk']
    m.ell((-2.4, 0, z+b*.3), (7.0, 5.5, 5.2+b*.4), 'robe', 'body', pat=lambda f, s, u: [((np.sin(f*4.5+.6)*np.sin(s*4.6+1.0) > .55) & (u > -.4), 'creme')])
    for k in range(5): y = (k-2)*.8; m.taper((-8.4, y*.6, z+2.2), (-11.4-q*2.4-P['lag'], y*1.8+sw, 1.6-(0 if sl else 0)+q*5.0), 1.7, .9, 'crin' if k % 2 else 'crin2', f'q{k % 2}', n=12, bend=(-2.2, sw*.2, 2.6))
    m.taper((2.4, 0, z+1.6), (5.0, 0, z+5.6-(1.4 if sl else 0)), 4.3, 3.7, 'robe', 'neck', n=6)
    with m.push((6.2, 0, z+7.6+b*.6-(2.2 if sl else 0)), ('f', P['sway']*8), ('s', (-2 if sl else sin(w*2)*5*P['walk'])+q*7)):
        H = m.ell((0, 0, 0), (5.3, 5.9, 5.3), 'robe', 'head'); m.taper((2.8, 0, -1.8), (7.0, 0, -3.4), 3.1, 2.5, 'robe', 'snout', n=7, mats=lambda t: 'creme' if t > .42 else 'robe')
        for d in S2: m.ell((9.0, d*1.1, -2.8), (.7, .8, .75), 'nez', 'nose'); m.taper((-1.0, d*3.4, 3.8), (-1.2-P['lag'], d*(4.6+q*.6), 7.8), 1.8, .8, 'robe', f'ear{d}', n=6)
        for k in range(7):                                       # la frange, enorme
            y = (k-3)/3; m.taper((-1.4, y*2.2, 5.0), (4.9-abs(y)*2.2+P['lag']*.4, y*4.7+P['sway']*.8+(sin(w)*.6*P['walk']), 1.6-abs(y)*2.6+q*1.6), 1.9, 1.0, 'crin2' if k % 2 else 'crin', f'fr{k % 2}', n=9, bend=(2.6, y*.8, 1.4))
        for k in range(6):                                       # la criniere
            for d in S2: m.taper((-2.8-k*.9, d*.5, 3.6-k*1.6), (-3.6-k*1.0-P['lag'], d*(5.0+q*1.4)+P['sway']*.5, -1.2-k*1.7+q*1.6), 1.7, .85, 'crin' if k % 2 else 'crin2', f'cr{k % 2}{d}', n=6, bend=(-.4, d*1.0, .8))
    for i, (f, d) in enumerate(((2.8, 1), (2.8, -1), (-5.8, 1), (-5.8, -1))):
        if sl: m.ell((f+(4.0 if f > 0 else 1.8), d*3.6, 1.4), (2.8, 1.6, 1.4), 'robe', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.7*P['walk']+(1.7 if f > 0 else -1.7)*q; du = max(0, cos(a))*2.3*P['walk']-.5*q
        m.taper((f, d*3.0, z-2.0), (f+df, d*3.0, 2.2+du), 2.0, 1.6, 'robe', f'l{i}', n=6); m.ell((f+df+.1, d*3.0, 2.3+du), (2.1, 2.0, 1.7), 'crin', f'l{i}'); m.ell((f+df+.7, d*3.0, 1.0+du), (2.0, 1.8, 1.0), 'nez', f'l{i}')
    frimousse(m, H, P, f=.72, s=.66, u=-.02, bs=.86, bu=-.36)


def orage(m, P):
    """salamandre tachetee : quand elle sort, prends un parapluie."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; pw = P['walk']; z = 4.4+abs(sin(w))*.4*pw-(1.2 if sl else 0); on = lambda t: 1.9*sin(t*4.2-w)*pw*(.4+.6*t)+P['sway']*.7*t
    ecl = lambda i: (lambda f, s, u: [((np.abs(s-.45*((i % 4)-1.5)*.8) < .24) & (u > -.2) & (i % 5 != 4), 'jaune'), ((np.abs(s+.62) < .16) & (i % 3 == 1), 'jaune')])
    for i in range(20):                                          # du cou a la pointe de la queue
        t = i/19; f = 3.4-19.0*t; r = (4.7-.4*t*2 if t < .5 else 4.3*(1-(t-.5)*1.65)); y = on(t) if not sl else 7.0*max(0, t-.35)**1.2*2.0; f = f if not sl else 3.4-19.0*t+8.0*max(0, t-.45)
        m.ell((f, y, max(r*.7, z-1.8*max(0, t-.45)*2)+q*3.2*max(0, t-.4)), (1.9, max(.9, r*1.08), max(.8, r*.88)+b*.2*(t < .5)), 'noir', 'body', pat=ecl(i))
    for i, (f, d) in enumerate(((1.8, 1), (1.8, -1), (-5.6, 1), (-5.6, -1))):
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.4*pw+(1.4 if f > 0 else -1.4)*q; du = max(0, cos(a))*1.6*pw; X = (f+df+(1.4 if f > 0 else -.6), d*(7.4+q*1.0), 1.1+du)
        m.taper((f, d*3.2, z-.8), X, 1.8, 1.3, 'noir', f'l{i}', n=7, bend=(0, d*.4, .8), mats=lambda t: 'jaune' if .40 < t < .66 else 'noir')
        for k in (-1, 0, 1): m.taper(X, (X[0]+2.0, X[1]+k*1.4+d*.6, .8+du), .95, .75, 'jaune', f'l{i}', n=4)
    with m.push((6.4, 0, z+2.6+b*.5-(.6 if sl else 0)), ('u', P['sway']*10+sin(w)*6*pw), ('s', q*9)):
        H = m.ell((0, 0, 0), (5.7, 6.6, 4.5), 'noir', 'head', pat=lambda f, s, u: [(((np.abs(s)-.56)**2/.105+(u-.36)**2/.22+(f-.45)**2/.40 < 1), 'jaune'), ((u < -.40), 'gris')])
        m.ell((3.4, 0, -.9), (3.4, 5.0, 2.7), 'noir', 'head', pat=lambda f, s, u: [((u < -.12), 'gris'), ((np.abs(u+.10) < .09) & (f > .2), 'line')])
        if P['eye'] == 'happy': m.ell((6.2, 0, -1.5), (.9, 1.8, .9), 'langue', 'head')
    k = {'open': 'eyeK', 'closed': 'dodo', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.62, d*.58, .50), k, 'iris' if k == 'eyeK' else None)


def duvet(m, P):
    """poussin de manchot empereur : tout en duvet, et deux pieds."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.0*P['walk']; lean = sin(w)*11*P['walk']; lo = -2.6 if sl else 0; z = 7.4+bob+lo
    with m.push((0, 0, 0), ('f', lean)):
        m.ell((-.8, 0, z+b*.3), (5.8, 6.1, 6.6+b*.4), 'gris', 'body', pat=lambda f, s, u: [((f > .25) & (np.abs(s) < .62) & (u < .5), 'clair')])
        for k in range(12): a = 2*pi*k/12+.26; m.taper((-.8+cos(a)*4.6, sin(a)*4.9, z-2.4), (-.9+cos(a)*6.0, sin(a)*6.4, z-5.2+(k % 2)*.9), 1.7, .8, 'gris2' if k % 2 else 'gris', f'poil{k % 2}', n=5)
        m.taper((-5.4, 0, z-3.0), (-7.4, P['sway']*.5, z-5.0+q), 1.5, .8, 'gris2', 'tail', n=4)
        for d in S2:
            ouv = q*82+abs(sin(w))*18*P['walk']+(P['sway']*8 if P['anim'] == 'idle' else 0)
            with m.push((.2, d*5.0, z+3.2), ('f', d*(14+ouv))): m.ell((.2, d*.6, -3.6), (2.4, 1.3, 4.4), 'gris2', f'aile{d}')
        with m.push((1.4, 0, z+8.4+b*.6-(2.0 if sl else 0)), ('f', P['sway']*9-lean*.5), ('s', (-6 if sl else 0)+q*7)):
            H = m.ell((0, 0, 0), (5.4, 6.4, 5.4), 'noir', 'head', pat=lambda f, s, u: [((f > -.25) & (((np.abs(s)-.42)**2/.24+(u-.02)**2/.34) < 1) & ~((np.abs(s) < .16) & (u > .12)), 'blanc')])
            m.taper((4.2, 0, -.5), (7.2, 0, -1.4), 1.7, .8, 'noir', 'beak', n=6); o = q*1.4; m.taper((4.0, 0, -1.7-o*.3), (6.4, 0, -2.2-o), 1.1, .75, 'noir', 'beak2', n=4)
            for k in range(3): m.taper((-.4, (k-1)*.8, 4.8), (-1.2, (k-1)*2.0+P['sway']*.4, 6.9-abs(k-1)*.7), 1.1, .65, 'noir', 'tuft', n=4)
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*1.8*P['walk']; df = sin(a)*1.8*P['walk']
        for t in (-1, 0, 1): m.taper((df+.4, d*2.9, 1.0+du-q*.6), (4.4+df, d*3.1+t*1.4, .9+du-q*1.0), 1.25, .85, 'pied', f'ft{d}', n=5)
    frimousse(m, H, P, f=.80, s=.48, u=.06, bs=.72, bu=-.26)


def paillasson(m, P):
    """boeuf musque : on ne sait pas ou il commence, ni ou finit le tapis."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*.9*P['walk']; lo = -3.2 if sl else 0; z = 10.4+bob+lo; bal = sin(w)*1.0*P['walk']
    m.ell((-3.4, 0, z+b*.3), (8.6, 6.6, 6.2+b*.4), 'poil', 'body', pat=lambda f, s, u: [((u > .50) & (np.abs(f) < .62), 'selle')]); m.ell((2.6, 0, z+1.8+b*.3), (5.6, 6.2, 6.0), 'poil', 'body')
    for k in range(18):                                          # la jupe de poils, jusqu'au sol
        a = 2*pi*k/18+.17; c0, s0 = cos(a), sin(a); m.taper((-2.6+c0*7.6, s0*5.8, z-.4), (-2.6+c0*8.8+bal-P['lag']*.6, s0*7.4, 2.2+(k % 3)*.7+q*2.6+bob*.6), 2.4, 1.1, ('poil2', 'poil', 'poil3')[k % 3], f'jupe{k % 3}', n=9)
    with m.push((7.0, 0, z+2.6+b*.5-(1.4 if sl else 0)), ('f', P['sway']*6), ('s', (-6 if sl else -4+sin(w*2)*3*P['walk'])+q*10)):
        H = m.ell((0, 0, 0), (5.2, 5.9, 5.5), 'poil', 'head', pat=lambda f, s, u: [((f > .2) & (u < .34) & (np.abs(s) < .80), 'face')]); m.taper((3.0, 0, -1.6), (7.4, 0, -3.6), 3.4, 2.9, 'face', 'snout', n=7, mats=lambda t: 'mufle' if t > .60 else 'face')
        for d in S2: m.ell((9.8, d*1.2, -3.4), (.75, .85, .8), 'nez', 'nose')
        for k in range(5): m.taper((2.0, (k-2)*1.5, -4.0), (2.4+(k % 2), (k-2)*2.0+P['sway']*.4, -8.2+abs(k-2)*.8+q), 1.7, .8, 'poil2' if k % 2 else 'poil3', 'barbe', n=6)
        for d in S2:                                             # les cornes : plaquees, puis relevees
            Q = [(2.2, d*.9, 4.8), (1.8, d*4.4, 5.6), (2.0, d*8.2, 2.0), (3.4, d*8.8, -2.6), (5.6, d*9.8, .6)]
            for i in range(17):
                t = i/16*(len(Q)-1.001); k = int(t); e = t-k; u_ = e*e*(3-2*e)*.4+e*.6; m.ell(tuple(Q[k][j]*(1-u_)+Q[k+1][j]*u_ for j in range(3)), 2.1-1.25*(i/16), 'corne' if i < 13 else 'nez', f'horn{d}')
            m.taper((-1.6, d*4.8, 1.0), (-2.6-P['lag'], d*(8.4+q), .2+q), 1.6, .9, 'poil3', f'ear{d}', n=5)
    for i, (f, d) in enumerate(((3.4, 1), (3.4, -1), (-7.4, 1), (-7.4, -1))):
        if sl: continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.6*P['walk']+(1.6 if f > 0 else -1.6)*q; du = max(0, cos(a))*1.8*P['walk']-.4*q
        m.taper((f, d*3.6, z-4.0), (f+df, d*3.6, 1.8+du), 2.2, 1.7, 'mufle', f'l{i}', n=6); m.ell((f+df+.6, d*3.6, 1.1+du), (2.3, 2.0, 1.1), 'nez', f'l{i}')
    k = {'open': 'eyeB', 'closed': 'closed', 'happy': 'happy'}[P['eye']]
    for d in S2: m.decal(H, (.78, d*.60, .14), k, 'iris' if k == 'eyeB' else None)


def pioupiou(m, P):
    """poussin : il dit ce qu'il pense, tout le temps."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.5*P['walk']; lean = sin(w)*8*P['walk']; lo = -2.0 if sl else 0; z = 6.4+bob+lo
    with m.push((0, 0, 0), ('f', lean)):
        m.ell((-1.2, 0, z+b*.3), (5.8, 5.8, 5.2+b*.4), 'jaune', 'body', pat=lambda f, s, u: [((u < -.35), 'peche')])
        for k in range(3): m.taper((-6.0, (k-1)*.9, z+.8), (-8.6, (k-1)*1.9+P['sway']*.6, z+2.8+q*1.4-abs(k-1)*.6), 1.4, .75, 'peche', 'tail', n=5)
        for d in S2:
            ouv = (P['flap']*70*q+20*q) if P['anim'] == 'hop' else abs(sin(w))*16*P['walk']+b*5
            with m.push((-.6, d*4.9, z+1.8), ('f', d*(6+ouv))): m.ell((-1.0, d*.7, -1.8), (3.2, 1.2, 2.7), 'jaune', f'aile{d}', ('s', 16), pat=lambda f, s, u: [((f < -.30), 'peche')])
        with m.push((1.8, 0, z+6.2+b*.7-(1.6 if sl else 0)), ('f', P['sway']*11-lean*.5), ('s', (-4 if sl else sin(w*2)*4*P['walk'])+q*8)):
            H = m.ell((0, 0, 0), (5.6, 6.5, 5.5), 'jaune', 'head'); o = q*2.0+(.9*max(0, P['sway']) if P['anim'] == 'idle' else 0)
            m.taper((4.6, 0, -.6), (7.2, 0, -1.2), 1.7, .8, 'bec', 'beak', n=5); m.taper((4.4, 0, -1.9-o*.3), (6.4, 0, -2.3-o), 1.3, .75, 'bec2', 'beak2', n=4)
            for k in range(3): m.taper((-.2, (k-1)*.7, 5.0), (-1.6-P['lag'], (k-1)*2.0+P['sway']*.6, 8.4-abs(k-1)*1.0+b*.3), 1.15, .7, 'peche' if k == 1 else 'jaune', 'tuft', n=6, bend=(.6, 0, 0))
    for i, d in enumerate(S2):
        a = 2*pi*(P['ph']+i*.5); du = max(0, cos(a))*2.0*P['walk']; df = sin(a)*2.0*P['walk']
        if not sl: m.taper((-.6, d*2.2, z-4.2), (df-.2, d*2.5, 1.4+du-q*.4), 1.1, .9, 'bec', f'ft{d}', n=4)
        for t in (-1, 0, 1): m.taper((df-.2, d*2.5, .95+du-q*.6), (2.8+df, d*2.6+t*1.6, .8+du-q*1.0), .95, .75, 'bec', f'ft{d}', n=4)
    frimousse(m, H, P, f=.78, s=.52, u=.14, bs=.76, bu=-.16)


def patchwork(m, P):
    """lycaon : cousu de restes, jamais deux pareils."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.2*P['walk']; lo = -5.2 if sl else 0; z = 9.8+bob+lo; sw = P['sway']*1.8+sin(w)*1.4*P['walk']
    def pieces(p0):
        def g(f, s, u):
            v = np.sin(f*4.4+p0)*np.sin(u*4.0+p0*1.7+1)+.7*np.sin(s*4.6+f*2.6+p0*.6); return [((v > .42), 'noir'), ((v < -.62), 'blanc')]
        return g
    m.ell((-2.4, 0, z+b*.25), (6.8, 4.5, 4.4+b*.3), 'fauve', 'body', pat=pieces(.8)); m.ell((2.6, 0, z+.5), (4.0, 4.3, 4.5), 'fauve', 'body', pat=pieces(2.6))
    if not sl: queue_souple(m, (-7.2, 0, z+1.2), (-10.4, sw*.2, z+.8), (-11.8, sw*.8, z+3.6+q), (-10.8, sw*1.5, z+7.4+q*1.8), lambda t: 1.4+.9*sin(pi*min(1, t*.9+.02)), lambda t: 'blanc' if t > .55 else 'noir' if t > .34 else 'fauve', n=16, fondu=.26)
    else: m.taper((-7.0, .8, 2.2), (1.6, 6.4, 1.6), 1.5, 1.7, 'fauve', 'tail', n=11, bend=(-2.6, 3.0, 0), mats=lambda t: 'blanc' if t > .60 else 'noir' if t > .38 else 'fauve')
    m.taper((3.6, 0, z+1.6), (6.0, 0, z+4.8-(1.2 if sl else 0)), 3.4, 3.0, 'fauve', 'neck', n=5, pat=pieces(4.1))
    with m.push((6.6, 0, z+7.0+b*.6-(2.0 if sl else 0)), ('f', P['sway']*9), ('s', (0 if sl else sin(w*2)*3*P['walk'])+q*5)):
        H = m.ell((0, 0, 0), (5.0, 5.7, 4.9), 'fauve', 'head', pat=lambda f, s, u: [((np.abs(s) < .13) & (u > -.1), 'noir'), ((f < -.25), 'noir')]); m.taper((3.2, 0, -1.4), (7.8, 0, -2.2), 2.6, 1.9, 'noir', 'snout', n=7); m.ell((9.2, 0, -1.6), (1.0, 1.4, 1.0), 'nez', 'nose')
        if P['eye'] == 'happy': m.ell((8.0, .3, -4.2), (1.4, 1.2, .8), 'langue', 'langue')
        for d in S2:
            with m.push((-1.2, d*4.0, 3.2), ('f', -d*(26+P['lag']*14+(20 if sl else 0))), ('u', d*14)): m.ell((0, 0, 3.4), (1.3, 3.1, 4.1), 'noir', f'ear{d}', pat=lambda f, s, u: [((f > .1) & (s*s/.52+(u+.1)**2/.56 < 1), 'rose')])
    for i, (f, d) in enumerate(((3.2, 1), (3.2, -1), (-6.0, 1), (-6.0, -1))):
        if sl: m.ell((f+(4.2 if f > 0 else 1.8), d*3.2, 1.2), (3.0, 1.3, 1.2), 'blanc' if i % 2 else 'fauve', f'l{i}'); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*3.0*P['walk']+(2.0 if f > 0 else -2.0)*q; du = max(0, cos(a))*2.5*P['walk']-.5*q
        T = (('fauve', 'noir', 'blanc'), ('noir', 'blanc', 'fauve'), ('fauve', 'blanc', 'noir'), ('fauve', 'noir', 'blanc'))[i]
        m.taper((f, d*2.5, z-1.8), (f+df, d*2.6, 1.6+du), 1.8, 1.25, 'fauve', f'l{i}', n=11, mats=lambda t, T=T: T[0] if t < .40 else T[1] if t < .70 else T[2]); m.ell((f+df+.7, d*2.6, 1.0+du), (1.9, 1.4, 1.0), T[2], f'l{i}')
    frimousse(m, H, P, f=.74, s=.58, u=.16, bs=.82, bu=-.20)


def berceuse(m, P):
    """grillon : il joue tous les soirs, meme sans public."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; pw = P['walk']; bob = abs(sin(w))*.8*pw; lo = -.8 if sl else 0; z = 4.9+bob+lo; joue = (abs(P['sway'])*9 if P['anim'] == 'idle' else 0)+q*(18+P['flap']*22)
    m.ell((-3.0, 0, z+b*.2), (7.0, 4.8, 4.3+b*.3), 'corps', 'body', ('s', 6), pat=lambda f, s, u: [((np.abs(np.sin(f*7.5)) < .22) & (u < .2), 'ombre'), ((u < -.5), 'clair')])
    for d in S2:
        m.taper((-8.6, d*1.6, z-.2), (-12.6, d*(3.4+q), z+1.6+q*2), .85, .65, 'ombre', f'cq{d}', n=6)
        with m.push((.8, d*1.4, z+3.0), ('u', d*joue*.7), ('f', d*(-4+joue))): m.ell((-4.8, d*1.6, .4+b*.3), (6.2, 3.3, 1.5), 'aile', f'wing{d}', pat=lambda f, s, u: [((np.abs(np.sin(f*5+s*4)) < .20), 'nervure')])
    for i in range(2):
        for d in S2:
            a = 2*pi*(P['ph']+(i*.5)+(0 if d > 0 else .5)); f = 2.6-i*3.4; m.taper((f, d*3.2, z-1.2), (f+2.0-i*2.2+sin(a)*1.6*pw, d*(7.8+q*1.0), .8+max(0, cos(a))*1.4*pw+q*1.0), .95, .75, 'ombre', f'p{i}{d}', n=8, bend=(0, d*.6, 1.6))
    for d in S2:                                                 # les grandes pattes de derriere
        a = 2*pi*(P['ph']+(0 if d > 0 else .5)); pl = q if P['anim'] == 'hop' else 0; K = (-9.0-pl*2.4, d*(9.0-pl*3.0), z+8.6-pl*8.0-(2.6 if sl else 0)+sin(a)*1.0*pw); T = (-12.6-pl*4.0+sin(a)*1.8*pw, d*(10.0-pl*3.6), .9+max(0, cos(a))*1.2*pw-pl*.4)
        m.taper((-2.6, d*4.4, z-.4), K, 2.5, 1.15, 'corps', f'saut{d}', n=11, pat=lambda f, s, u: [((np.abs(np.sin(f*5+u*3)) < .20), 'ombre')]); m.taper(K, T, 1.0, .75, 'ombre', f'saut{d}', n=12); m.ell((T[0]+1.0, T[1], T[2]), (1.7, 1.0, .85), 'ombre', f'saut{d}')
    with m.push((4.6, 0, z+3.8+b*.5-(1.0 if sl else 0)), ('f', P['sway']*10), ('s', (0 if sl else sin(w*2)*3*pw)+q*7)):
        H = m.ell((0, 0, 0), (5.0, 6.2, 5.2), 'corps', 'head', pat=lambda f, s, u: [((f > .15) & (u < .56-.4*np.abs(s)) & (np.abs(s) < .86), 'clair')])
        for d in S2: m.taper((1.6, d*2.2, 4.6), (-6.0-P['lag']*2.4, d*(9.4+q*1.6)+P['sway']*.8, 11.0-(5.0 if sl else 0)+b*.5+q*1.4), .75, .62, 'ombre', f'ant{d}', n=20, bend=(4.4, 0, 2.6))
        m.ell((5.2, 0, -1.7), (.75, 1.3, .7), 'nez', 'nose')
    frimousse(m, H, P, f=.80, s=.52, u=.10, bs=.80, bu=-.20)


def relique(m, P):
    """tigre a dents de sabre : tout le monde le croyait disparu, lui le premier."""
    b = P['br']; w = P['ph']*2*pi; sl = P['sleep']; q = P['air']; bob = abs(sin(w))*1.1*P['walk']; lo = -5.0 if sl else 0; z = 10.4+bob+lo; rl = sin(w)*4*P['walk']; sw = P['sway']*1.2+sin(w)*.9*P['walk']
    m.soft = True; raies = lambda f, s, u: [((np.sin(f*7.5+np.abs(u)*2.4) > .74) & (u > .0), 'ocre'), ((u < -.52), 'creme')]
    with m.push((0, 0, 0), ('f', rl)):
        m.ell((-3.6, 0, z-.4+b*.2), (6.8, 5.2, 4.9+b*.3), 'fur', 'body', ('s', 8), pat=raies); m.ell((2.0, 0, z+1.2+b*.3), (5.6, 5.9, 5.8+b*.3), 'fur', 'body', pat=raies)
        if not sl: queue_souple(m, (-8.8, 0, z+1.2), (-11.0, sw*.3, z+1.6), (-12.0, sw*.8, z+3.0+q), (-11.8, sw*1.3, z+5.0+q*1.6), lambda t: 1.7-.35*t, lambda t: 'ocre' if t > .68 else 'fur', n=11, fondu=.34)
        else: m.taper((-8.6, .6, 3.0), (-9.6, 4.0, 1.7), 1.6, 1.3, 'fur', 'tail', n=5, mats=lambda t: 'ocre' if t > .6 else 'fur')
        for k in range(7): a = (k-3)*30*pi/180; m.taper((4.0, sin(a)*4.4, z+3.6+cos(a)*2.0), (1.8-P['lag'], sin(a)*6.6, z+4.0+cos(a)*3.8), 1.9, .9, 'ocre' if k == 3 else 'fur', f'col{k % 2}', n=5)
        with m.push((7.2, 0, z+5.4+b*.6-(2.2 if sl else 0)), ('f', P['sway']*8-rl*.5), ('s', (-2 if sl else sin(w*2)*3*P['walk'])+q*9)):
            H = m.ell((0, 0, 0), (5.6, 6.5, 5.4), 'fur', 'head', pat=lambda f, s, u: [((u > .52) & (np.abs(np.abs(s)-.24) < .09), 'ocre')])
            m.taper((3.0, 0, -1.2), (6.0, 0, -1.9), 3.4, 2.8, 'creme', 'snout', n=5, pat=lambda f, s, u: [((u > .55) & (np.abs(s) < .6), 'fur')]); m.ell((8.5, 0, -.9), (1.1, 1.9, 1.1), 'nez', 'nose'); o = q*2.4+.3*b
            m.taper((2.6, 0, -3.6-o*.4), (5.8, 0, -4.3-o), 2.3, 1.7, 'creme', 'jaw', n=5)
            if o > .8: m.taper((3.8, 0, -3.0-o*.2), (6.4, 0, -3.2-o*.6), 1.8, 1.3, 'gueule', 'gueule', n=4)
            for d in S2:
                m.taper((7.0, d*2.1, -2.6), (7.4, d*2.5, -9.0), 1.25, .75, 'sabre', f'tooth{d}', n=9, bend=(.9, 0, 0)); m.ell((-1.6, d*4.8, 4.4), (1.5, 2.1, 2.2), 'fur', f'ear{d}', pat=lambda f, s, u: [((f > .1) & (s*s+u*u < .45), 'creme')])
                m.taper((-.6, d*5.2, -1.0), (-1.4-P['lag']*.5, d*7.8, -4.2), 1.8, .85, 'creme', f'favori{d}', n=5)
    for i, (f, d) in enumerate(((3.6, 1), (3.6, -1), (-6.4, 1), (-6.4, -1))):
        if sl: m.ell((f+(4.4 if f > 0 else 1.8), d*3.9, 1.6), (3.4, 1.9, 1.6), 'fur', f'l{i}', pat=lambda f, s, u: [((f > .4), 'creme')]); continue
        a = 2*pi*(P['ph']+(0, .5, .5, 0)[i]); df = sin(a)*2.9*P['walk']+(1.9 if f > 0 else -1.9)*q; du = max(0, cos(a))*2.2*P['walk']-.5*q; r0 = 2.6 if f > 0 else 2.3
        m.taper((f, d*3.4, z-1.4), (f+df, d*3.6, 2.0+du), r0, 1.8, 'fur', f'l{i}', n=9, mats=lambda t: 'ocre' if .30 < t < .42 or .56 < t < .66 else 'fur'); m.ell((f+df+1.0, d*3.6, 1.3+du), (2.7, 2.1, 1.3), 'ocre', f'l{i}')
    k = 'closed' if P['eye'] == 'closed' else 'happy' if P['eye'] == 'happy' else 'fierce'
    for d in S2: m.decal(H, (.78, d*.50, .22), k, 'iris' if k == 'fierce' else None)


C = lambda **k: k
ROSTER = [
 C(id='soufflin', name='Soufflin', fn=pissenlievre, biome='forest', rarity='common', animal='Lièvre pissenlit', traits=['mignon', 'petit', 'brun'], speed=60, food='food_berry_gold',
   text='Sa queue s’envole en aigrettes quand il court. Là où elles retombent, un pissenlit pousse au printemps.',
   pal=dict(fur='#c99a72', cream='#fbeed6', petal='#ffcf3a', petal2='#f5a623', seed='#f4f2ea', leaf='#6aa84a', pink='#e27f86'),
   chroma=dict(fur='#8f9bb8', cream='#f1f3ff', petal='#ff9ec4', petal2='#ee6fa4', seed='#fff3f8', leaf='#4aa79a', pink='#e27f86')),
 C(id='ambrin', name='Ambrin', fn=chabricot, biome='forest', rarity='common', animal='Chat du soleil couchant', traits=['mignon', 'petit', 'à quatre pattes'], speed=52, food='food_berry',
   text='Il suit les taches de soleil toute la journée. Le soir, son pelage reste tiède jusqu’à la nuit.',
   pal=dict(fur='#f9b25e', cream='#fff0d2', blush='#ee7a50', leaf='#6db04c', leaf2='#4c8a3a', stem='#8a5a34', nose='#b8483c'),
   chroma=dict(fur='#8a5f9e', cream='#f3e2f2', blush='#5b3b7c', leaf='#a9c24e', leaf2='#7d9a36', stem='#6b4a34', nose='#3c2450')),
 C(id='brumelou', name='Brumelou', fn=brumelou, biome='forest', rarity='rare', animal='Louveteau des brumes', traits=['à quatre pattes', 'bleu'], speed=62, food='food_berry_blue',
   text='Il sort avec le brouillard du matin. Quand il hurle, la brume se lève et montre le chemin.',
   pal=dict(fur='#6f86ae', mist='#eef2f0', mane='#46587f', amber='#f3b03c', nose='#2b2b40'),
   chroma=dict(fur='#b5747a', mist='#fff0e4', mane='#7c4657', amber='#56c1b0', nose='#33222e')),
 C(id='ploc', name='Ploc', fn=grenobotte, biome='forest', rarity='common', animal='Grenouille en bottes', traits=['mignon', 'petit', 'vert'], speed=48, food='food_berry_blue',
   text='Ses pattes jaunes ne prennent jamais l’eau. Elle saute dans toutes les flaques, exprès.',
   pal=dict(skin='#74bf57', belly='#e9f3bd', boot='#ffcb35', sole='#e08f22', cheek='#f08a6a', line='#2f5a34'),
   chroma=dict(skin='#58b8c4', belly='#e6f7ea', boot='#ff7f6e', sole='#d14f58', cheek='#f7a1b0', line='#23535e')),
 C(id='plumelune', name='Plumelune', fn=plumelune, biome='forest', rarity='uncommon', animal='Chouette lunaire', traits=['mignon', 'bleu'], speed=44, food='food_berry_blue',
   text='Le croissant de son front suit la vraie lune. Les nuits de pleine lune, elle ne dort pas du tout.',
   pal=dict(night='#6a74c4', night2='#434d96', face='#fdf0d5', star='#c8d8ff', fleck='#a9b4ec', gold='#ffc83d'),
   chroma=dict(night='#3f7d74', night2='#275650', face='#f6f3e4', star='#d2ffe6', fleck='#84c9b4', gold='#ff9e5a')),
 C(id='bourdine', name='Bourdine', fn=bourdoudou, biome='forest', rarity='common', animal='Bourdon peluche', traits=['mignon', 'petit', 'violet'], speed=50, food='food_berry_gold',
   text='Son écharpe de duvet tient chaud toute l’année. Il la prête volontiers aux plus frileux.',
   pal=dict(plum='#7b559e', cream='#ffe0a3', fluff='#fff4e0', wing='#c9ecf2', wing2='#8fcbd9', gold='#ffbf3f', cheek='#f58a9b', line='#3a2650', line2='#523672'),
   chroma=dict(plum='#3d7f6c', cream='#ffd1c2', fluff='#fff0f0', wing='#e8dcff', wing2='#b8a1e6', gold='#ff8f6b', cheek='#ff9c9c', line='#1e4238', line2='#2b5a4d')),
 C(id='ardoise', name='Ardoise', fn=tortuile, biome='forest', rarity='uncommon', animal='Tortue à toit de tuiles', traits=['costaud', 'à quatre pattes', 'vert'], speed=22, food='food_berry',
   text='Les oiseaux nichent dans sa cheminée. Elle marche doucement pour ne pas réveiller les œufs.',
   pal=dict(skin='#9dbf7d', belly='#efe6bd', tile='#5f83a8', tile2='#7397ba', joint='#466588', rim='#d8c08c', brick='#c65d45', brick2='#9d4236', cheek='#f0a07c'),
   chroma=dict(skin='#d9b27a', belly='#fbf0d0', tile='#a35a7d', tile2='#b86f91', joint='#7c3f62', rim='#ead7a6', brick='#5c8f8a', brick2='#41706d', cheek='#ee8b74')),
 C(id='lumignon', name='Lumignon', fn=lucargot, biome='forest', rarity='uncommon', animal='Escargot-lanterne', traits=['petit', 'rose'], speed=16, food='food_berry',
   text='Sa coquille garde la lumière du jour et la rend la nuit. On le suit sans crainte de se perdre.',
   pal=dict(skin='#e79aa2', foot='#f6c9c0', shell='#f6ab3a', band='#a85a2c', glow='#ffe67a', core='#fff6c2', cheek='#d9606e'),
   chroma=dict(skin='#8fb6de', foot='#cfe4f2', shell='#74cfa6', band='#2f7a70', glow='#e3ffab', core='#fbffe2', cheek='#6a86cf')),
 C(id='lazuli', name='Lazuli', fn=loutremer, biome='beach', rarity='uncommon', animal='Loutre outremer', traits=['mignon', 'bleu'], speed=54, food='food_berry_blue',
   text='Elle dort sur le dos et dérive au gré du courant. Elle se réveille toujours sur une plage inconnue.',
   pal=dict(fur='#3557c4', cream='#fbeedd', foam='#8fd6f0', coral='#ff8a70', gold='#ffd08a', whisk='#c79c86', line='#1c2450'),
   chroma=dict(fur='#8a4a86', cream='#fdeee6', foam='#ffc0d4', coral='#ffc65c', gold='#ffe9b0', whisk='#c79c86', line='#3a1c42')),
 C(id='clarine', name='Clarine', fn=hippocampanule, biome='beach', rarity='common', animal='Hippocampe campanule', traits=['mignon', 'petit', 'vert'], speed=34, food='food_berry',
   text='Ses clochettes tintent quand la marée monte. Les pêcheurs les écoutent avant de sortir en mer.',
   pal=dict(skin='#55bfae', skin2='#3a9c92', cream='#fbf0cf', belt='#dccb9c', fin='#bfeee2', fin2='#8fd8cb', petal='#8b72e0', petal2='#a994f2', gold='#ffd257', leaf='#5f9f48', cheek='#f79aa0', line='#174640'),
   chroma=dict(skin='#f29a8a', skin2='#d97570', cream='#fff3dd', belt='#e6c9a4', fin='#ffe0d2', fin2='#fcc3b2', petal='#f6f2ff', petal2='#e2dcf6', gold='#ffc13d', leaf='#5f9f48', cheek='#e8607a', line='#5a2a34')),
 C(id='pompon', name='Pompon', fn=macarond, biome='beach', rarity='common', animal='Macareux pompon', traits=['mignon', 'petit', 'rose'], speed=40, food='food_berry_gold',
   text='Il gonfle ses plumes pour paraître plus grand. En vrai, il roule plus vite qu’il ne marche.',
   pal=dict(shell='#ee8fa8', shell2='#d56f90', cream='#fff2d0', white='#fffaf4', orange='#ff8b3a', slate='#5e6f94', cheek='#ffb0b8'),
   chroma=dict(shell='#a6cf86', shell2='#80ae66', cream='#ffe4ec', white='#fffaf4', orange='#f2675c', slate='#7a5c86', cheek='#ffc0a8')),
 C(id='nerine', name='Nérine', fn=phoquelicot, biome='beach', rarity='rare', animal='Phoque coquelicot', traits=['mignon', 'blanc'], speed=30, food='food_berry_gold',
   text='Une graine portée par le vent a germé sur sa tête. Il refuse de plonger tant qu’elle est en fleur.',
   pal=dict(fur='#c6ced8', fur2='#a3afbf', cream='#f8f4ea', spot='#97a4b6', poppy='#ee3f36', poppy2='#d22c30', heart='#33233a', leaf='#6b9c4a', cheek='#f2a6a6', line='#2c2c3c'),
   chroma=dict(fur='#e9d3b0', fur2='#cdb088', cream='#fff8e8', spot='#c49f74', poppy='#6b7be8', poppy2='#4f5cc8', heart='#ffe27a', leaf='#6b9c4a', cheek='#f2a68c', line='#4a3424')),
 C(id='lichen', name='Lichen', fn=marmousse, biome='mountain', rarity='common', animal='Marmotte moussue', traits=['mignon', 'petit', 'brun'], speed=36, food='food_berry',
   text='Elle dort si longtemps que la mousse pousse sur elle. Au réveil, elle est déjà coiffée.',
   pal=dict(fur='#cf9a5e', cream='#fbeccb', moss='#7da946', dark='#7c5338', tooth='#fffdf2', flower='#fff6fb', flower2='#ffd9ea', cheek='#ee8a72', line='#3c2620'),
   chroma=dict(fur='#a7a3b8', cream='#f4f0f6', moss='#e08a4a', dark='#5d5672', tooth='#fffdf2', flower='#ffe9a8', flower2='#ffd36a', cheek='#e79aae', line='#2e2a3c')),
 C(id='iberyl', name='Ibéryl', fn=bouquartz, biome='mountain', rarity='uncommon', animal='Bouquetin aux cornes de cristal', traits=['costaud', 'à quatre pattes'], speed=50, food='food_berry_gold',
   text='Ses cornes poussent d’un anneau par hiver. Au lever du soleil, elles teintent la montagne de rose.',
   pal=dict(fur='#a99a8c', cream='#f5ecdc', dark='#6b5a52', hoof='#4a3f40', quartz='#f7a8c4', quartz2='#e07fa6', cheek='#e99a92', line='#2f2628'),
   chroma=dict(fur='#7f93a3', cream='#eef3f5', dark='#4d6072', hoof='#37424f', quartz='#ffd977', quartz2='#eeb84a', cheek='#e9a79a', line='#232c38')),
 C(id='nimbo', name='Nimbo', fn=nimbo, biome='mountain', rarity='rare', animal='Yak des nuages', traits=['costaud', 'à quatre pattes', 'blanc'], speed=30, food='food_berry_blue',
   text='Sa toison est un vrai petit nuage. Quand il est ému, il pleut un peu sous son ventre.',
   pal=dict(cloud='#f4f7fb', cloud2='#bccadf', hide='#6e7f9e', muzzle='#c9d3e4', horn='#f3dfb6', rain='#4fa8ec', cheek='#f0a0ac', line='#2b3145'),
   chroma=dict(cloud='#ffe3d6', cloud2='#eeb0b4', hide='#8d6a94', muzzle='#e3cbe2', horn='#fff1c9', rain='#ffd35c', cheek='#ff9a9a', line='#38233f')),
 C(id='borea', name='Boréa', fn=boreal, biome='snow', rarity='rare', animal='Ourson des aurores', traits=['mignon', 'à quatre pattes', 'blanc'], speed=38, food='food_berry_blue',
   text='L’aurore de son dos change selon son humeur. Quand il rêve, elle monte jusqu’au ciel.',
   pal=dict(fur='#e4edf3', snow='#fbfdfd', aur1='#7fe3bf', aur2='#53b9e0', aur3='#9a7fe6', cheek='#f3a9b6', line='#273049'),
   chroma=dict(fur='#3d4a78', snow='#8d9ac6', aur1='#ff9fc0', aur2='#ffc46a', aur3='#fff0a6', cheek='#e08aa8', line='#161b33')),
 C(id='basalte', name='Basalte', fn=basalte, biome='volcano', rarity='uncommon', animal='Pangolin de lave', traits=['costaud', 'à quatre pattes'], speed=34, food='food_berry_gold',
   text='La lave luit entre ses écailles. Il dort roulé en boule et réchauffe tout le monde autour.',
   pal=dict(rock='#57505f', rock2='#6a6172', lava='#ff7f2a', lava2='#ffc545', skin='#dcb79a', cheek='#ee7f68', line='#241c28'),
   chroma=dict(rock='#e6dfd6', rock2='#cfc5ba', lava='#3fb6e8', lava2='#9ceaff', skin='#b9a5c4', cheek='#e58aa8', line='#2f2938')),
 C(id='echo', name='Écho', fn=echo, biome='cave', rarity='common', animal='Chauve-souris à pavillons', traits=['mignon', 'petit', 'violet'], speed=56, food='food_berry',
   text='Il répète le dernier mot entendu, toujours un peu plus doucement. La grotte adore lui répondre.',
   pal=dict(claw='#f2e4d8', fur='#8b6c92', ruff='#e9d3da', ear1='#ffc0a4', ear2='#e8707a', wing='#9a5876', bone='#d9a0a8', cheek='#f58c9c', line='#2a1f38'),
   chroma=dict(claw='#fff4e0', fur='#d9b25c', ruff='#fff2cf', ear1='#bff0e0', ear2='#3fa99a', wing='#a8683e', bone='#f0c98a', cheek='#ef8a6a', line='#3a2818')),
 C(id='ocre', name='Ocre', fn=ocre, biome='cave', rarity='rare', animal='Poulain des parois', traits=['à quatre pattes', 'brun'], speed=66, food='food_berry_gold',
   text='On dit qu’il est descendu d’une peinture très ancienne. Ses marques racontent chacune une course.',
   pal=dict(fur='#e6bf88', cream='#fbecd0', mane='#4c352d', paint='#b8452a', paint2='#7a3a2c', line='#2f1f1a'),
   chroma=dict(fur='#8b95a6', cream='#e6ebf0', mane='#2c3242', paint='#f2f0e6', paint2='#d6dbe4', line='#1d2230')),
 C(id='maille', name='Maille', fn=maille, biome='snow', rarity='uncommon', animal='Hermine aux losanges', traits=['blanc', 'à quatre pattes'], speed=68, food='food_berry_blue',
   text='Vive, fière et un peu voleuse. Les losanges de son dos se resserrent quand le froid arrive.',
   pal=dict(white='#f3f2ee', yarn='#2f4f86', yarn2='#d64a55', tip='#25232f', cheek='#efb0b4', amber='#ffb42e', line='#33303f'),
   chroma=dict(white='#e9d8c2', yarn='#7a3b4e', yarn2='#f2c14e', tip='#4a2a20', cheek='#e8a08e', amber='#5fd0b8', line='#3b2a24')),
 C(id='faience', name='Faïence', fn=faience, biome='beach', rarity='uncommon', animal='Oie de porcelaine', traits=['blanc', 'bleu'], speed=38, food='food_berry_blue',
   text='Fragile en apparence seulement. La ligne d’or sur son flanc est une vieille fêlure dont elle est fière.',
   pal=dict(white='#f6f9fd', blue='#3a68c8', blue2='#7fa3e6', gold='#eeb547', cheek='#f3b3bd', line='#25305a'),
   chroma=dict(white='#fdf6ea', blue='#c2473f', blue2='#e8907c', gold='#dfae4e', cheek='#f3a9a0', line='#4a231f')),
 C(id='cendral', name='Cendral', fn=cendral, biome='volcano', rarity='rare', animal='Vautour de cendre', traits=['grand'], speed=46, food='food_berry',
   text='Il se pose là où le feu vient de s’éteindre, et attend. Personne ne l’a jamais entendu crier.',
   pal=dict(body='#4c4653', wing='#38333f', wing2='#5a5364', ash='#c9c2c6', ash2='#9d959d', skin='#b9574d', beak='#e6d3ae', beak2='#4a3d3c', ember='#ff7430', ember2='#ffc64a', line='#1d1822'),
   chroma=dict(body='#e3dccf', wing='#cfc4b2', wing2='#f3ecdd', ash='#6b6472', ash2='#4d4756', skin='#5d7fa6', beak='#f3e3bd', beak2='#5b5262', ember='#4aa8f2', ember2='#a8f0ff', line='#2f2938')),
 C(id='menhir', name='Menhir', fn=menhir, biome='mountain', rarity='rare', animal='Gorille des pierres levées', traits=['costaud', 'grand'], speed=28, food='food_berry_gold',
   text='Les pierres de son dos sont plus vieilles que la montagne. Leurs gravures s’allument quand il veille.',
   pal=dict(fur='#5d6373', skin='#8d8390', skin2='#77707f', stone='#a9a79c', stone2='#cfccbf', moss='#7f9c58', rune='#4fc7bd', rune2='#a5fff0', line='#1d1d27'),
   chroma=dict(fur='#8a5a48', skin='#c79a7e', skin2='#ab7f68', stone='#dcc9a4', stone2='#efe0bf', moss='#a58a4a', rune='#ff8a4a', rune2='#ffd98a', line='#26161a')),
 C(id='frimas', name='Frimas', fn=frimas, biome='snow', rarity='rare', animal='Cerf de l’hiver', traits=['grand', 'à quatre pattes', 'bleu'], speed=70, food='food_berry_blue',
   text='On ne le voit qu’à la première neige, immobile entre les arbres. Le lendemain, il ne reste que du givre.',
   pal=dict(coat='#33405f', frost='#dfeaf3', bone='#ece6da', ice='#8fdcf7', ice2='#e6fbff', line='#151a2c'),
   chroma=dict(coat='#e8e6ea', frost='#ffffff', bone='#3d3850', ice='#f59ad0', ice2='#ffe3f4', line='#2a2438')),
 C(id='protee', name='Protée', fn=protee, biome='cave', rarity='uncommon', animal='Salamandre des profondeurs', traits=['violet'], speed=26, food='food_berry',
   text='Il vit si loin du jour qu’il s’est mis à luire tout seul. Il sourit à tout ce qui bouge dans le noir.',
   pal=dict(skin='#4b4266', band='#ffd84a', pale='#d3c8ee', fin='#8d6fd8', fin2='#b79bf0', mouth='#5e4a86', cheek='#f09ab0', gill='#5fc99a', gill2='#b4f5b0', lum='#ffd84a', lum2='#fff8c4', line='#1b1528'),
   chroma=dict(skin='#e4dccb', band='#d8524e', pale='#fffaf0', fin='#e08a86', fin2='#f5b5ac', mouth='#8a6a5c', cheek='#f0a090', gill='#4a9fc4', gill2='#a5e0f0', lum='#d8524e', lum2='#ff9a88', line='#3c2c2a')),
 C(id='bulle', name='Bulle', fn=bulle, biome='volcano', rarity='common', animal='Capybara des sources', traits=['mignon', 'brun', 'à quatre pattes'], speed=20, food='food_berry_gold',
   text='Il a trouvé la source chaude avant tout le monde et n’a jamais vu de raison d’en sortir.',
   pal=dict(fur='#b07f55', dark='#74503a', foam='#f3fbfd', towel='#fdf6ea', towel2='#ee6f6a', bub='#a9e4f2', steam='#f6fbff', cheek='#ee9179', line='#33211a'),
   chroma=dict(fur='#8f96a8', dark='#5b6076', foam='#fff3f8', towel='#fdf6ea', towel2='#4f9fd6', bub='#f7c3e2', steam='#fff7fb', cheek='#ec98a6', line='#232637')),
 C(id='nuance', name='Nuance', fn=nuance, biome='forest', rarity='uncommon', animal='Lérot caméléon', traits=['mignon', 'petit', 'brun'], speed=54, food='food_berry_gold',
   text='Le panache de sa queue prend peu à peu les couleurs de l’endroit où on l’aime.',
   pal=dict(fur='#b79a8c', cream='#fff4e4', mask='#5b4650', inner='#f2b3a8', t1='#e59a8a', t2='#f7c489', t3='#fff0c4', nose='#8a4a52', cheek='#f3a097', line='#35242a'),
   chroma=dict(fur='#8ea0c0', cream='#f3f7ff', mask='#3f4a70', inner='#c9b2ea', t1='#9d8be0', t2='#d7a3ea', t3='#ffe0f4', nose='#4a4470', cheek='#e6a0c4', line='#232842')),
 C(id='once', name='Once', fn=once, biome='snow', rarity='rare', animal='Panthère des neiges', traits=['grand', 'à quatre pattes', 'blanc'], speed=74, food='food_berry_blue',
   text='Elle marche sans laisser de traces. On sait qu’elle est passée quand la neige se met à tomber.',
   pal=dict(fur='#cdd5e2', snow='#fafcff', spot='#5d6b92', ice='#6fe0ee', nose='#7a5a70', line='#262c42'),
   chroma=dict(fur='#4a4666', snow='#a59fc4', spot='#8fd9e6', ice='#ffd25a', nose='#e08aa0', line='#191628')),
 C(id='baron', name='Baron', fn=baron, biome='snow', rarity='uncommon', animal='Morse à moustache', traits=['costaud', 'grand'], speed=22, food='food_berry',
   text='Il lisse sa moustache avant chaque repas, et attend qu’on lui souhaite bon appétit.',
   pal=dict(hide='#a9705f', fold='#8a574c', belly='#d8a48c', tash='#fff3dc', ivory='#fdf8ea', gold='#e6ae45', line='#38211f'),
   chroma=dict(hide='#6f88a6', fold='#546b8a', belly='#afc4d6', tash='#f0a04a', ivory='#fdf8ea', gold='#c94f58', line='#1f2a3c')),
 C(id='ribambelle', name='Ribambelle', fn=ribambelle, biome='snow', rarity='uncommon', animal='Famille de manchots', traits=['mignon', 'petit', 'blanc'], speed=30, food='food_berry_blue',
   text='Ils font tout ensemble, même la sieste. Si l’un s’arrête, les trois autres l’attendent.',
   pal=dict(coat='#343b55', white='#fbfaf5', down='#a3afc6', down2='#dfe5ee', gold='#ffc24a', beak='#ef7f4a', cheek='#f3a6a8', line='#22263a'),
   chroma=dict(coat='#7a4a5e', white='#fff8ee', down='#e3b9a6', down2='#f8e2d4', gold='#8fd9c4', beak='#f2b04a', cheek='#f08a94', line='#3a222e')),
 C(id='enclume', name='Enclume', fn=enclume, biome='volcano', rarity='uncommon', animal='Rhinocéros de fer', traits=['costaud', 'grand', 'à quatre pattes'], speed=32, food='food_berry_gold',
   text='On entend ses pas à des lieues : trois coups sourds, un silence, trois coups sourds.',
   pal=dict(iron='#74809a', iron2='#525c74', iron3='#93a0ba', hide='#8b7f86', steel='#cdd7e6', horn='#e6dcc8', rivet='#e2b455', rust='#a8694a', heat='#ff6f2a', heat2='#ffd05a', line='#1c1f2b'),
   chroma=dict(iron='#b87444', iron2='#8a5230', iron3='#d99a62', hide='#c9ac8e', steel='#f4d890', horn='#fff2d8', rivet='#5fd0bc', rust='#5f9a86', heat='#3fc0ea', heat2='#c4f8ff', line='#2f1c14')),
 C(id='apis', name='Apis', fn=apis, biome='volcano', rarity='rare', animal='Taureau du soleil levant', traits=['costaud', 'grand', 'à quatre pattes'], speed=46, food='food_berry_gold',
   text='Des peuples entiers lui ont bâti des temples. Lui n’a rien demandé, et préfère l’herbe.',
   pal=dict(coat='#3d3650', curl='#5d5478', under='#5d5478', gold='#f2bc40', turq='#36b5b0', red='#d8483e', horn='#f5ead2', sun='#ffe882', sun2='#ff9436', muz='#a08a98', line='#181424'),
   chroma=dict(coat='#f2e9dc', curl='#d8c8b4', under='#d8c8b4', gold='#4a8fd0', turq='#e8a33a', red='#8a4fc0', horn='#5b5470', sun='#dcf6ff', sun2='#6fb4f2', muz='#dcb4a4', line='#3a3048')),
 C(id='mirage', name='Mirage', fn=mirage, biome='volcano', rarity='common', animal='Suricate guetteur', traits=['mignon', 'petit', 'brun'], speed=58, food='food_berry',
   text='Il prévient toujours quand quelque chose approche. Une fois sur deux, il n’y avait rien.',
   pal=dict(fur='#e2b468', cream='#fff2d6', dark='#54394a', haze1='#ee8f5c', haze2='#e0607a', cheek='#f2977c', line='#3a2430'),
   chroma=dict(fur='#a9b9c9', cream='#f4f8fa', dark='#38415c', haze1='#6fc3c9', haze2='#7a86e0', cheek='#e8a0b0', line='#232a3c')),
 C(id='boussole', name='Boussole', fn=boussole, biome='cave', rarity='common', animal='Taupe rose des vents', traits=['mignon', 'petit'], speed=34, food='food_berry',
   text='La pointe rouge sur son ventre montre toujours le nord. Elle, par contre, se perd tout le temps.',
   pal=dict(fur='#5a5480', face='#8d86b4', belly='#b9b2da', pink='#f3a8a0', claw='#fff6e8', star='#fff3cf', star2='#8d86b4', north='#ee4a50', cheek='#ef98a4', line='#211d36'),
   chroma=dict(fur='#b8854e', face='#e2bb86', belly='#f6e2bc', pink='#f7b8a4', claw='#fffaf0', star='#3f6fb8', star2='#d6b07c', north='#2fae9a', cheek='#ee9076', line='#38261a')),
 C(id='ecume', name='Écume', fn=partial(nuance, form='plage'), biome='beach', rarity='rare', animal='Nuance des plages', traits=['mignon', 'petit', 'bleu'], speed=54, food='food_berry_blue',
   text='Une Nuance qui a passé un été au bord de l’eau. Sa queue déferle, mais ne mouille jamais personne.',
   pal=dict(fur='#e6cda4', cream='#fffaf0', mask='#4f8f9e', inner='#f7b7a6', t1='#4aa6c8', t2='#7fd0de', t3='#f4fdff', sock='#7fd0de', nose='#4a5a72', cheek='#f5a090', line='#2f3a48'),
   chroma=dict(fur='#f2b8b0', cream='#fff6f0', mask='#a04a70', inner='#ffe0a8', t1='#d95f86', t2='#f79ab0', t3='#fff0f4', sock='#f79ab0', nose='#6a3450', cheek='#f07a80', line='#4a2436')),
 C(id='cime', name='Cime', fn=partial(nuance, form='montagne'), biome='mountain', rarity='rare', animal='Nuance des sommets', traits=['mignon', 'petit', 'brun'], speed=50, food='food_berry',
   text='Une Nuance montée trop haut pour avoir envie de redescendre. Il neige toujours un peu sur le bout de sa queue.',
   pal=dict(fur='#8c8578', cream='#efe6d4', mask='#4c5a4a', inner='#d8a490', t1='#6f7f72', t2='#9fb0a8', t3='#fbfdff', sock='#5a5f56', nose='#4a3a38', cheek='#e09a84', line='#2a2c28'),
   chroma=dict(fur='#b0785a', cream='#f8e6cc', mask='#6a3a34', inner='#f0b49a', t1='#a04e40', t2='#d98a5a', t3='#ffe9b0', sock='#6a3a34', nose='#4a2420', cheek='#ee8a6a', line='#341c1a')),
 C(id='neve', name='Névé', fn=partial(nuance, form='neige'), biome='snow', rarity='rare', animal='Nuance des neiges', traits=['mignon', 'petit', 'blanc'], speed=48, food='food_berry_blue',
   text='Une Nuance si bien cachée dans la neige qu’on la trouve surtout en marchant dessus. Elle pardonne vite.',
   pal=dict(fur='#dfe8f2', cream='#ffffff', mask='#8aa0c8', inner='#f4bcc8', t1='#a9bfe0', t2='#d0def0', t3='#fdfeff', sock='#a9bfe0', nose='#6a6f96', cheek='#f6aebc', line='#3c4666'),
   chroma=dict(fur='#cfe8dc', cream='#fbfffa', mask='#5fa08c', inner='#ffd2b0', t1='#86c8b0', t2='#b8e6d2', t3='#f6fff8', sock='#86c8b0', nose='#4a7a70', cheek='#f6b8a0', line='#2c4a44')),
 C(id='tison', name='Tison', fn=partial(nuance, form='volcan'), biome='volcano', rarity='rare', animal='Nuance des volcans', traits=['mignon', 'petit', 'rouge'], speed=58, food='food_berry_gold',
   text='Une Nuance qui s’est endormie trop près du cratère. Sa queue crépite quand elle est contente.',
   pal=dict(fur='#5e5058', cream='#f2dcc6', mask='#2f262e', inner='#e8776a', t1='#d9443c', t2='#ff8a3a', t3='#ffe070', sock='#d9443c', nose='#3a2430', cheek='#f0806a', line='#201820'),
   chroma=dict(fur='#d8cfc6', cream='#fffaf2', mask='#6a5f78', inner='#a8d8f0', t1='#3f78d8', t2='#5cc0f0', t3='#e0fbff', sock='#3f78d8', nose='#4a4a6a', cheek='#f0a8a8', line='#343048')),
 C(id='geode', name='Géode', fn=partial(nuance, form='grotte'), biome='cave', rarity='rare', animal='Nuance des grottes', traits=['mignon', 'petit', 'violet'], speed=52, food='food_berry',
   text='Une Nuance qui a grandi sans soleil et s’est fabriqué sa propre lumière. Elle prête volontiers sa queue comme veilleuse.',
   pal=dict(fur='#585a86', cream='#dcd8f0', mask='#33335a', inner='#b48ad0', t1='#2f9fb0', t2='#5fe0d8', t3='#e4fffb', sock='#33335a', nose='#2c2a4a', cheek='#d890b8', line='#1c1b34'),
   chroma=dict(fur='#7a5648', cream='#f6e4d0', mask='#4a2f2c', inner='#e8b890', t1='#c0487a', t2='#ff7fae', t3='#ffe6f0', sock='#4a2f2c', nose='#3a201e', cheek='#f09a86', line='#2c1816')),
 C(id='plic', name='Plic', fn=plic, biome='cave', rarity='common', animal='Araignée peluche', traits=['mignon', 'petit'], speed=60, food='food_berry_blue',
   text='Elle attrape la première goutte qui tombe du plafond et la garde comme chapeau. Elle en change tous les matins.',
   pal=dict(fur='#a99ad6', fur2='#c8bcec', cream='#f7f1ff', mark='#5a4a80', drop='#58c4ee', shine='#f0fcff', iris='#6f8fe0', ink='#221a34', cheek='#f39ab4', line='#2a2142'),
   chroma=dict(fur='#8fc7a4', fur2='#b8e6c8', cream='#f8fff2', mark='#3f6f5e', drop='#ffb04a', shine='#fff8e6', iris='#5fae7a', ink='#16282c', cheek='#f2a08c', line='#1f3a30')),
 C(id='aven', name='Aven', fn=aven, biome='cave', rarity='rare', animal='Ours des cavernes', traits=['costaud', 'grand', 'à quatre pattes', 'brun'], speed=30, food='food_berry_gold',
   text='Il dort depuis si longtemps que la grotte a commencé à pousser sur lui. Mieux vaut parler bas.',
   pal=dict(fur='#7d6358', fur2='#94776a', dark='#4d3b38', muz='#c4a48c', bone='#efe4cc', stone='#a39c96', stone2='#c9c2b8', fos='#d9b98a', fos2='#a8835a', glow='#6fe6d4', claw='#f6ecd8', line='#241a1c'),
   chroma=dict(fur='#5b6486', fur2='#737da2', dark='#363c58', muz='#aab2d0', bone='#f2eef8', stone='#8a7a9c', stone2='#b6a6c6', fos='#e6b8c8', fos2='#b97f98', glow='#ffd45a', claw='#fdf6ff', line='#181a2c')),
 C(id='phalene', name='Phalène', fn=phalene, biome='cave', rarity='uncommon', animal='Papillon aux yeux d’or', traits=['blanc'], speed=44, food='food_berry',
   text='Ses quatre grands yeux ne sont que des dessins. On finit pourtant toujours par détourner le regard.',
   pal=dict(wing='#ece3d6', wing2='#dccbc8', edge='#7a5470', edge2='#b78ea0', ring='#4e3654', gold='#f4c24c', ink='#241828', white='#ffffff', fur='#f8f2ea', fluf='#e2cfc8', line='#352438'),
   chroma=dict(wing='#4a5474', wing2='#3c4464', edge='#a8e0d8', edge2='#7ab4b8', ring='#e8f4ec', gold='#ff8a5c', ink='#1a1e30', white='#ffffff', fur='#8f9cc0', fluf='#6f7ca4', line='#161a2c')),
 C(id='autan', name='Autan', fn=autan, biome='mountain', rarity='rare', animal='Aigle des vents', traits=['grand', 'brun'], speed=66, food='food_berry',
   text='Quand il bat des ailes, le vent change de sens dans toute la vallée. Il le sait, et il en joue.',
   pal=dict(body='#8d5a3e', wing='#6d4232', wing2='#a87048', cream='#f8ead0', wind='#7fd4e6', head='#f3e2c0', beak='#5b5564', beak2='#3a3444', cere='#f6b73c', line='#2a1a1a'),
   chroma=dict(body='#4f6b8c', wing='#3a4f70', wing2='#6f8fb0', cream='#f0f6fa', wind='#ffb45c', head='#e2ecf4', beak='#6a5a5a', beak2='#453a3c', cere='#ff8a5a', line='#1a2236')),
 C(id='octobre', name='Octobre', fn=octobre, biome='mountain', rarity='uncommon', animal='Panda roux d’automne', traits=['mignon', 'à quatre pattes', 'rouge'], speed=42, food='food_berry_gold',
   text='Il attend toute l’année que les arbres soient enfin de la même couleur que lui.',
   pal=dict(fur='#d3603a', cream='#fff3e0', dark='#47293a', rust='#a23c30', gold='#f7b552', leaf='#e8452f', cheek='#f2998a', line='#331c26'),
   chroma=dict(fur='#7d8f4e', cream='#fbf8e2', dark='#3a4030', rust='#5a6a38', gold='#d9d06a', leaf='#e9b23a', cheek='#eeaa8c', line='#252a1c')),
 C(id='altesse', name='Altesse', fn=altesse, biome='mountain', rarity='uncommon', animal='Lama très distingué', traits=['grand', 'blanc'], speed=40, food='food_berry_gold',
   text='Elle ne regarde personne de haut. C’est juste que tout le monde est plus bas.',
   pal=dict(wool='#f8efdf', wool2='#e9d8c2', face='#c49a7c', rug='#d8414e', gold='#f6bd45', teal='#2fa6a0', cheek='#ee9a90', line='#3b2628'),
   chroma=dict(wool='#8a6a66', wool2='#75575a', face='#d8b496', rug='#4a7fd0', gold='#f2e08a', teal='#e87fa8', cheek='#e89a8a', line='#2c1c20')),
 C(id='brocante', name='Brocante', fn=brocante, biome='beach', rarity='uncommon', animal='Poulpe collectionneur', traits=['violet'], speed=28, food='food_berry_blue',
   text='Huit bras, donc huit trésors. Il hésite chaque jour à en lâcher un pour te dire bonjour.',
   pal=dict(skin='#8a63b8', spot='#b98fe0', suck='#f0d4ee', gold='#ffcb45', gold2='#d8923a', shell='#ffd0bc', shell2='#ee8f86', glass='#5fbf96', paper='#fff4d8', cork='#a4703f', cheek='#f08fb0', line='#2b1c42'),
   chroma=dict(skin='#e2785a', spot='#f6ac84', suck='#ffe6d4', gold='#8fe0d8', gold2='#4aa6a8', shell='#d8d0f6', shell2='#9a8adc', glass='#5a8fd8', paper='#fff4d8', cork='#7a4f3a', cheek='#ffc09a', line='#44201c')),
 C(id='voltige', name='Voltige', fn=voltige, biome='beach', rarity='rare', animal='Raie cerf-volant', traits=['mignon', 'rouge'], speed=52, food='food_berry_blue',
   text='Par grand vent, elle quitte l’eau et file au-dessus de la plage. Les enfants cherchent toujours la ficelle.',
   pal=dict(skin='#4b86c6', edge='#2f5590', red='#ee5a4f', gold='#ffc94a', teal='#3fb8a8', cream='#fff3d8', cheek='#f5a3a8', line='#1c2c4c'),
   chroma=dict(skin='#7a5aa8', edge='#50387c', red='#4fb0e8', gold='#f49ac0', teal='#ffb054', cream='#f6f0ff', cheek='#f5b0c0', line='#281a44')),
 C(id='calin', name='Câlin', fn=calin, biome='forest', rarity='uncommon', animal='Bébé koala', traits=['mignon', 'petit'], speed=26, food='food_berry',
   text='Il dort avec son cœur, mange avec son cœur et se promène avec son cœur. Il veut bien te le prêter, mais pas longtemps.',
   pal=dict(fur='#b7b8d6', cream='#f6f3ff', rose='#ffc4d0', nez='#4a4560', eclat='#ffffff', coeur='#ff7c93', iris='#8a7fd0', cheek='#ff9fb4', line='#45406a'),
   chroma=dict(fur='#f3c6cf', cream='#fff6f4', rose='#ffe0a8', nez='#6a4352', eclat='#ffffff', coeur='#7fb6ff', iris='#d98098', cheek='#ff8fa6', line='#6a3f52')),
 C(id='flocon', name='Flocon', fn=flocon, biome='snow', rarity='uncommon', animal='Lapereau bélier', traits=['mignon', 'petit', 'blanc'], speed=50, food='food_berry_blue',
   text='Ses oreilles traînent dans la neige, alors il a toujours froid au bout. Il faut les lui réchauffer dans les mains.',
   pal=dict(fur='#fbf6ff', cream='#ffffff', robe='#c3a9c9', rose='#ff8fa8', iris='#a0709c', cheek='#ffadc0', line='#5e4668'),
   chroma=dict(fur='#fff6e6', cream='#ffffff', robe='#efb287', rose='#ef7f7c', iris='#b86f4a', cheek='#ffa994', line='#70463a')),
 C(id='bouee', name='Bouée', fn=bouee, biome='beach', rarity='common', animal='Caneton à bouée', traits=['mignon', 'petit'], speed=36, food='food_berry_gold',
   text='Il sait très bien nager. La bouée, c’est au cas où l’eau, elle, ne saurait pas.',
   pal=dict(fur='#ffe48a', cream='#fffaf0', corail='#ff8d84', bec='#ffab4a', bec2='#f08a3c', iris='#e08a5a', cheek='#ffa691', line='#7a5030'),
   chroma=dict(fur='#bfe6f4', cream='#ffffff', corail='#8f9cf0', bec='#ffc05a', bec2='#f09a4a', iris='#5a90c8', cheek='#ffb0c4', line='#3f5a80')),
 C(id='pepite', name='Pépite', fn=pepite, biome='volcano', rarity='common', animal='Hamster doré', traits=['mignon', 'petit'], speed=44, food='food_berry_gold',
   text='Il cache ses pépites dans ses joues, puis oublie qu’elles y sont. C’est pour ça qu’il sourit bizarrement.',
   pal=dict(fur='#f6bd6e', cream='#fff6e4', rose='#ffb2ae', eclat='#ffffff', **{'or': '#ffd23f'}, iris='#b8743c', cheek='#ff9f94', line='#70432a'),
   chroma=dict(fur='#c9b8ee', cream='#fbf6ff', rose='#ffbcd4', eclat='#ffffff', **{'or': '#7fe6e0'}, iris='#8a6fd0', cheek='#ffa6c4', line='#54427c')),
 C(id='encre', name='Encre', fn=encre, biome='mountain', rarity='rare', animal='Tigre au pinceau', traits=['grand', 'à quatre pattes', 'blanc'], speed=68, food='food_berry',
   text='Quelqu’un l’a peint d’un seul trait, un matin, puis a laissé la feuille ouverte. Il est parti sans se retourner.',
   pal=dict(fur='#f8f4ea', ombre='#dcd6d0', encre='#26242f', lavis='#a4a3b2', sceau='#dd3f34', line='#2a2733'),
   chroma=dict(fur='#2e3350', ombre='#232740', encre='#f2d9a0', lavis='#8a7f86', sceau='#4fc2d8', line='#12152a')),
 C(id='sieste', name='Sieste', fn=sieste, biome='mountain', rarity='common', animal='Agneau en bonnet de nuit', traits=['mignon', 'petit'], speed=24, food='food_berry_blue',
   text='Il marche en dormant et arrive toujours au bon endroit. Ceux qui essaient de compter les moutons finissent par lui.',
   pal=dict(laine='#fdf6ff', peau='#ffe3d2', rose='#ff9fae', sabot='#b98fa6', bonnet='#8f9cf0', etoile='#ffe07a', ourlet='#ffffff', iris='#8a7fd0', cheek='#ffa6b4', line='#5f5488'),
   chroma=dict(laine='#ffe2ec', peau='#fff3e4', rose='#ff8fa6', sabot='#c08a8a', bonnet='#6fc4b8', etoile='#fff2a8', ourlet='#ffffff', iris='#5aa89c', cheek='#ff9cae', line='#7a4a66')),
 C(id='larcin', name='Larcin', fn=larcin, biome='cave', rarity='uncommon', animal='Raton laveur chapardeur', traits=['brun', 'petit'], speed=60, food='food_berry_gold',
   text='Il ne vole pas, il range ailleurs. Dans son sac, il y a sûrement quelque chose à toi.',
   pal=dict(fur='#9a97a8', cream='#f3eee6', noir='#38344a', sac='#cfa468', corde='#8a5f38', piece='#b9584c', **{'or': '#ffcb45'}, or2='#d8923a', argent='#d6dfea', line='#262236'),
   chroma=dict(fur='#c98f5e', cream='#fff0d8', noir='#5a3428', sac='#6f94b8', corde='#3f5878', piece='#e8b04a', **{'or': '#9ff0d8'}, or2='#4aa898', argent='#ffe0b0', line='#38201a')),
 C(id='presage', name='Présage', fn=presage, biome='cave', rarity='rare', animal='Corbeau à trois yeux', traits=['violet'], speed=48, food='food_berry',
   text='Il voit ce qui va arriver, et le garde pour lui. S’il te suit, c’est que la suite l’intéresse.',
   pal=dict(plume='#39345a', plume2='#2c2847', reflet='#5f58a0', fume='#8a7fc4', fume2='#c9c0ee', bec='#57506a', bec2='#3d3850', oeil='#8ef07a', oeil3='#ffd95a', line='#14111f'),
   chroma=dict(plume='#e6e4ee', plume2='#cfcbdc', reflet='#ffffff', fume='#e8a0b4', fume2='#ffd6de', bec='#8a7f96', bec2='#6a6078', oeil='#ff5a6e', oeil3='#5ac8ff', line='#3a344e')),
 C(id='mitaine', name='Mitaine', fn=mitaine, biome='snow', rarity='common', animal='Chaton à moufles', traits=['mignon', 'petit', 'à quatre pattes', 'blanc'], speed=44, food='food_berry',
   text='Elle a perdu ses moufles une fois et a pleuré tout l’hiver. Depuis, elle ne les enlève plus, même pour dormir.',
   pal=dict(fur='#fff4e8', blanc='#ffffff', brun='#b08f94', brun2='#dcb9ae', rose='#ff9db0', moufle='#ff7f93', iris='#5fa8ea', cheek='#ffaab8', line='#6b4a56'),
   chroma=dict(fur='#dfe0f2', blanc='#ffffff', brun='#7f84b0', brun2='#bfc2e0', rose='#ffb0c4', moufle='#5fc0b4', iris='#e8a03a', cheek='#ffb0c0', line='#464a78')),
 C(id='jarl', name='Jarl', fn=jarl, biome='snow', rarity='rare', animal='Mammouth chef de clan', traits=['costaud', 'grand', 'à quatre pattes', 'brun'], speed=26, food='food_berry_gold',
   text='Son clan a disparu il y a dix mille ans. Il porte encore le bouclier, au cas où ils reviendraient.',
   pal=dict(fur='#8a5440', fur2='#a56a4c', sombre='#54322c', givre='#e6f0f8', peau='#a88878', ivoire='#fbf1da', tresse='#c98352', **{'or': '#f0bb48'}, rouge='#c8433c', bois='#6a4632', rune='#4fb0e0', rune2='#b0f0ff', line='#26161a'),
   chroma=dict(fur='#5f6f96', fur2='#7c8db4', sombre='#3a4464', givre='#ffe9d2', peau='#98a2bc', ivoire='#fff6e4', tresse='#a8b6da', **{'or': '#f2a45a'}, rouge='#3f9a8c', bois='#4a4258', rune='#ff8a5a', rune2='#ffe09a', line='#1a1f34')),
 C(id='flamenca', name='Flamenca', fn=flamenca, biome='volcano', rarity='uncommon', animal='Flamant danseur', traits=['rouge', 'grand'], speed=50, food='food_berry',
   text='Elle répète toujours le même pas depuis des années. Elle dit qu’il n’est pas encore tout à fait juste.',
   pal=dict(corail='#ff7f86', corail2='#ffc0b4', rouge='#e23f56', creme='#fff0e2', noir='#38283a', **{'or': '#ffcf55'}, patte='#f0909a', line='#4a1f30'),
   chroma=dict(corail='#8f86e8', corail2='#d0c8ff', rouge='#5a4fc0', creme='#f4f0ff', noir='#28243c', **{'or': '#ffb0c8'}, patte='#a89ff0', line='#241c4a')),
 C(id='jade', name='Jade', fn=jade, biome='volcano', rarity='rare', animal='Crocodile du temple', traits=['costaud', 'grand', 'à quatre pattes', 'vert'], speed=24, food='food_berry_gold',
   text='Une ville entière lui a demandé la pluie. Il a accepté, à condition de garder le temple.',
   pal=dict(jade='#4fae8c', jade2='#7fd0a8', jade3='#358a78', joint='#235e56', ventre='#f0e2b8', pierre='#c2b69c', pierre2='#e0d6bc', **{'or': '#f0b840'}, or2='#ffe88a', mousse='#8cb452', dent='#fff8e6', line='#14302e'),
   chroma=dict(jade='#c8604e', jade2='#ec9270', jade3='#9c4244', joint='#642a34', ventre='#ffe6c4', pierre='#8c93a8', pierre2='#b4bccc', **{'or': '#6fd8d0'}, or2='#d0fff4', mousse='#d8a848', dent='#fff8e6', line='#341820')),
 C(id='escale', name='Escale', fn=escale, biome='beach', rarity='uncommon', animal='Pélican facteur', traits=['blanc', 'grand'], speed=42, food='food_berry_blue',
   text='Il livre par tous les temps, mais lit les cartes postales en route. Les lettres sentent toujours un peu le poisson.',
   pal=dict(plume='#fbf6ee', ombre='#dcdce6', noir='#3a3c50', huppe='#fff0c4', bec='#f5a040', poche='#ffc46a', rouge='#e0503f', papier='#fffdf4', pli='#ffb4be', bleue='#9ad4f4', marine='#35539c', **{'or': '#ffd04e'}, cuir='#a9683f', cuir2='#7d4a30', iris='#3f7fc0', line='#33293c'),
   chroma=dict(plume='#ffd9dc', ombre='#f0b4be', noir='#7a3f58', huppe='#fff0e4', bec='#e87f6a', poche='#ffb49a', rouge='#4a9ad8', papier='#fffdf4', pli='#fff0a8', bleue='#a8e8c8', marine='#3f8a72', **{'or': '#ffe9a0'}, cuir='#6f7fae', cuir2='#4f5c88', iris='#3f9a7a', line='#43233a')),
 C(id='varech', name='Varech', fn=varech, biome='beach', rarity='rare', animal='Iguane marin à crête', traits=['à quatre pattes', 'vert'], speed=36, food='food_berry',
   text='Il fait la tête depuis la dernière marée. Ne lui dis pas que sa crête est jolie, il le sait déjà.',
   pal=dict(peau='#4a5160', ecaille='#363c4c', corail='#c85a4e', ventre='#8c8f94', sel='#e4e8ea', algue='#3fae5a', algue2='#2c8a5c', pointe='#d8f06a', ligne='#23252f', **{'or': '#f2c14a'}, line='#171923'),
   chroma=dict(peau='#4f8c8a', ecaille='#36706f', corail='#8fe0b8', ventre='#d8dcb4', sel='#fff4dc', algue='#e04f86', algue2='#b8387a', pointe='#ffd06a', ligne='#17343a', **{'or': '#f4f0e0'}, line='#10282e')),
 C(id='refuge', name='Refuge', fn=refuge, biome='mountain', rarity='uncommon', animal='Chiot saint-bernard', traits=['mignon', 'petit', 'à quatre pattes', 'brun'], speed=46, food='food_berry_gold',
   text='Il part sauver des gens tous les matins. Jusqu’ici il a sauvé deux gants, une luge et un caillou.',
   pal=dict(fur='#fffaf2', roux='#d98a4e', brun='#96573a', sac='#e8564a', sac2='#ff8a6a', sangle='#7a4a3c', natte='#5aa0d8', natte2='#cfe8fa', lueur='#ffe88a', **{'or': '#f0b444'}, rose='#ff8f9e', ligne='#4a2f36', iris='#a8683c', cheek='#ffa8a4', line='#5c3a3c'),
   chroma=dict(fur='#f4f4fc', roux='#7f86a8', brun='#565c80', sac='#4fae94', sac2='#8adcc0', sangle='#4a4a68', natte='#f0b04a', natte2='#ffe8b8', lueur='#c4ffe8', **{'or': '#e8e0c8'}, rose='#ff9fb4', ligne='#2f3248', iris='#5a8ad8', cheek='#ffb0bc', line='#3a3c58')),
 C(id='solstice', name='Solstice', fn=solstice, biome='snow', rarity='rare', animal='Renard des deux saisons', traits=['à quatre pattes', 'blanc', 'brun'], speed=72, food='food_berry',
   text='Il devait choisir entre l’hiver et l’été. Il a pris un peu des deux, et depuis les saisons tournent rond.',
   pal=dict(hiver='#f6fbff', hiver2='#d4e4f4', givre='#a8cdee', ete='#c8764a', ete2='#a05c40', pointe1='#ffe2b4', creme='#ffeed4', noir='#4a3038', rose='#f4a8a8', fleur='#ffb23e', glace='#8fd8f8', **{'or': '#ffcf4a'}, oeil1='#6ab04a', oeil2='#4a9ae8', line='#3c2c44'),
   chroma=dict(hiver='#e4dcff', hiver2='#c0b2ea', givre='#8f7fd8', ete='#4a4468', ete2='#383254', pointe1='#ffc0d4', creme='#c8bce4', noir='#262040', rose='#f0a0c0', fleur='#ff7fa8', glace='#ffe28a', **{'or': '#ffe28a'}, oeil1='#ff8fb0', oeil2='#ffc84a', line='#231c38')),
 C(id='ronin', name='Ronin', fn=ronin, biome='volcano', rarity='rare', animal='Scorpion samouraï', traits=['rouge'], speed=52, food='food_berry_gold',
   text='Il s’entraîne à couper la fumée en deux. Il y arrive, mais elle fait semblant de rien.',
   pal=dict(laque='#c83a38', noir='#33324a', **{'or': '#f2bc48'}, corde='#f0e4d0', lame='#e4ecf6', eclat='#ffffff', visage='#1f1c2c', os='#f0e4d0', oeil='#ffd84a', line='#1e1524'),
   chroma=dict(laque='#2f6aa8', noir='#26283a', **{'or': '#e4e8f0'}, corde='#8fe0f0', lame='#ffd68a', eclat='#fff6d8', visage='#141624', os='#c8f0f4', oeil='#ff6a5a', line='#10162a')),
 C(id='paillette', name='Paillette', fn=paillette, biome='cave', rarity='common', animal='Chinchilla à paillettes', traits=['mignon', 'petit', 'bleu'], speed=56, food='food_berry_blue',
   text='Elle prend son bain dans la poussière de gemmes. On la suit à la trace, et on en retrouve encore des semaines après.',
   pal=dict(fur='#b9bfe0', fonce='#9aa2cf', blanc='#ffffff', rose='#ffb8cc', rose2='#ff9db6', g1='#ffe35a', g2='#6af0e0', g3='#ff8fd0', g4='#ffffff', iris='#7a6ae0', cheek='#ffa8c0', line='#4c4a7c'),
   chroma=dict(fur='#ffd9b0', fonce='#f4b98a', blanc='#fffaf0', rose='#ff9f9a', rose2='#ff8a86', g1='#ff6a8a', g2='#8a7af0', g3='#5ac8f0', g4='#ffffff', iris='#e0705a', cheek='#ff9c94', line='#7a4a44')),
 C(id='souche', name='Souche', fn=souche, biome='forest', rarity='uncommon', animal='Blaireau aux cernes', traits=['costaud', 'à quatre pattes', 'brun'], speed=32, food='food_berry',
   text='Un cerne de plus chaque hiver, comme les arbres. Compte-les pendant qu’il dort : c’est le seul moment où il se laisse faire.',
   pal=dict(ecorce='#7d6558', ecorce2='#66504a', bois='#f4cf92', cerne='#c98a4c', coeur='#8f5733', noir='#3b3138', blanc='#fbf3e6', griffe='#f0e2c8', tige='#6f8f3e', feuille='#8cc84a', feuille2='#6aa83e', ligne='#241c22', iris='#d89038', line='#2a2024'),
   chroma=dict(ecorce='#e4dcd2', ecorce2='#c4b8b0', bois='#ffd4c4', cerne='#e08c80', coeur='#b85a5c', noir='#5f4a58', blanc='#ffffff', griffe='#ffe9d0', tige='#c8883e', feuille='#ffb04a', feuille2='#e8843a', ligne='#33262e', iris='#5a9ad0', line='#3c2c38')),
 C(id='ronce', name='Ronce', fn=ronce, biome='forest', rarity='rare', animal='Sanglier au roncier', traits=['costaud', 'grand', 'à quatre pattes', 'brun'], speed=50, food='food_berry_blue',
   text='Il a traversé un roncier à toute allure, et le roncier est resté. Au printemps, les abeilles le suivent partout.',
   pal=dict(poil='#5f4a52', poil2='#7a6064', sombre='#382b34', joue='#8d6f6a', groin='#d08c86', ivoire='#fbf0d8', tige='#4f7f46', tige2='#3c6a44', epine='#c8d88a', feuille='#74ac4c', fleur='#ffb4cc', **{'or': '#ffd45a'}, mure='#5a3a86', sabot='#241c22', oeil='#ffb43a', line='#1e161c'),
   chroma=dict(poil='#a86a48', poil2='#c4875a', sombre='#6a3c30', joue='#d8a078', groin='#e8a898', ivoire='#fff6e4', tige='#5a5f8c', tige2='#474a78', epine='#b8c4f0', feuille='#7f8fd0', fleur='#fff4c8', **{'or': '#ff9a4a'}, mure='#c8344a', sabot='#3c221c', oeil='#7ae0ff', line='#331c18')),
 C(id='volute', name='Volute', fn=volute, biome='forest', rarity='common', animal='Écureuil fougère', traits=['mignon', 'petit', 'brun'], speed=64, food='food_berry_gold',
   text='Sa queue se déroule au soleil et s’enroule à la première goutte. Les autres écureuils s’en servent pour connaître la météo.',
   pal=dict(fur='#d9814a', queue='#c96a3c', clair='#f5b072', fonce='#93452e', creme='#fff0dc', rose='#ffb0a8', ligne='#4a2a2a', iris='#6a9a3a', cheek='#ff9f94', line='#5a2f2c'),
   chroma=dict(fur='#8fb878', queue='#6f9f62', clair='#c8e49a', fonce='#446b48', creme='#fbf8e0', rose='#ffc0b0', ligne='#2a3a2c', iris='#c8783a', cheek='#ffb49c', line='#2f4a34')),
 C(id='giboulee', name='Giboulée', fn=giboulee, biome='forest', rarity='rare', animal='Paon des averses', traits=['bleu', 'grand'], speed=34, food='food_berry_blue',
   text='Il attend la pluie, puis le soleil, puis il fait la roue. L’ordre est très important.',
   pal=dict(bleu='#2f6fb8', plume='#2f9a8c', plume2='#247a78', aile='#c8a878', aile2='#94744f', blanc='#f4fbff', bec='#d8c8a8', goutte='#e8fbff', v1='#ff6a7a', v2='#ff9f4a', v3='#ffd84a', v4='#6fd06a', v5='#4ab0f0', v6='#9a7af0', patte='#8a7a70', iris='#f0b040', line='#152c4a'),
   chroma=dict(bleu='#f4f4fa', plume='#c8d4e8', plume2='#a8b8d4', aile='#e8dcd4', aile2='#c4b0b0', blanc='#7a86a8', bec='#f0b87a', goutte='#ffffff', v1='#ffb0bc', v2='#ffd0a4', v3='#fff0a8', v4='#b8ecb8', v5='#a8dcfa', v6='#d0c0fa', patte='#d89a80', iris='#e05a7a', line='#4a5070')),
 C(id='ombrelle', name='Ombrelle', fn=ombrelle, biome='beach', rarity='uncommon', animal='Méduse à la dérive', traits=['mignon', 'rose'], speed=26, food='food_berry_blue',
   text='Elle ne sait pas où elle va, et elle y va doucement. On dit qu’elle fait briller les flaques où elle passe.',
   pal=dict(cloche='#ffc4e0', cloche2='#ff9fcc', nerv='#ffe6f4', coeur='#ff7fb4', ourlet='#fff0f8', fil='#c8a8f0', lueur='#8ff0ff', bras='#fff4fa', bras2='#ffb4d8', iris='#9a5ae0', cheek='#ff7fa8', line='#7a3f78'),
   chroma=dict(cloche='#b4f0e8', cloche2='#7fdcd4', nerv='#e4fffa', coeur='#ffd85a', ourlet='#f0fffc', fil='#7fb8f0', lueur='#fff07a', bras='#f4fffc', bras2='#a0e8dc', iris='#2f8ab8', cheek='#ffb0a0', line='#2a5f70')),
 C(id='houle', name='Houle', fn=houle, biome='beach', rarity='rare', animal='Requin-marteau', traits=['costaud', 'grand', 'bleu'], speed=76, food='food_berry',
   text='Il nage même quand il n’y a plus d’eau. Personne n’a osé lui dire.',
   pal=dict(peau='#4f7596', dos='#3a5a7c', ecume='#c4e4ee', ventre='#f0f4f4', gueule='#7a2f3c', dent='#ffffff', oeil='#ffd24a', line='#16263c'),
   chroma=dict(peau='#c87a5a', dos='#a05a48', ecume='#ffe0b8', ventre='#fff4e4', gueule='#5a2a3c', dent='#ffffff', oeil='#6af0e8', line='#401f22')),
 C(id='trompette', name='Trompette', fn=trompette, biome='mountain', rarity='uncommon', animal='Éléphanteau', traits=['mignon', 'petit', 'à quatre pattes', 'brun'], speed=34, food='food_berry_gold',
   text='Le premier jour, il a marché sur sa trompe. Le deuxième aussi. Le troisième, il a trouvé ça drôle.',
   pal=dict(fur='#b5a29c', terre='#e8b98a', rose='#ffb3a8', houppe='#7a4f42', ongle='#fff0e0', iris='#8a5a3a', cheek='#ff9c90', line='#54403e'),
   chroma=dict(fur='#f4e8ec', terre='#c8a8e0', rose='#ff9fc4', houppe='#8a6ab8', ongle='#ffffff', iris='#7a5ac8', cheek='#ffa0c8', line='#6a4f7c')),
 C(id='relief', name='Relief', fn=relief, biome='mountain', rarity='rare', animal='Lynx aux courbes de niveau', traits=['à quatre pattes', 'grand', 'brun'], speed=68, food='food_berry',
   text='Toute la montagne est dessinée sur son dos. Les randonneurs perdus n’ont qu’à le regarder passer.',
   pal=dict(fauve='#dcaa6c', courbe='#8a4a2c', sommet='#fbe4b4', creme='#fff2dc', noir='#3c2a2c', nez='#a8544a', iris='#4fae6a', line='#3e2624'),
   chroma=dict(fauve='#7fa088', courbe='#33584a', sommet='#b0ccaa', creme='#f0f4e0', noir='#22332f', nez='#c87a6a', iris='#f0a83a', line='#1c302c')),
 C(id='pelote', name='Pelote', fn=pelote, biome='snow', rarity='common', animal='Lagopède tout rond', traits=['mignon', 'petit', 'blanc'], speed=30, food='food_berry',
   text='Quand il a froid, il gonfle. Quand il a chaud, il gonfle aussi. On n’a jamais vu sa vraie taille.',
   pal=dict(fur='#ffffff', ombre='#dfe9f8', brun='#c8a890', noir='#4a4a60', chausson='#f0dcc8', bec='#5a4a5a', rouge='#ff5a5a', iris='#5a7ad0', cheek='#ffb0bc', line='#5a628c'),
   chroma=dict(fur='#ffe4b0', ombre='#f4c888', brun='#c8784a', noir='#7a4a3a', chausson='#e8a070', bec='#7a4a3c', rouge='#4ab8d8', iris='#c86a3a', cheek='#ffa890', line='#7a4c38')),
 C(id='hargne', name='Hargne', fn=hargne, biome='snow', rarity='uncommon', animal='Glouton des neiges', traits=['costaud', 'à quatre pattes', 'brun'], speed=54, food='food_berry',
   text='Il a fait reculer un ours, puis un traîneau, puis l’hiver. L’hiver est revenu, mais plus poliment.',
   pal=dict(poil='#5a4038', poil2='#72524a', miel='#d8a468', sombre='#382830', neige='#f4faff', gueule='#c84a50', dent='#ffffff', griffe='#f4ead4', ligne='#1e161c', iris='#ffd04a', line='#22161a'),
   chroma=dict(poil='#4a5a7a', poil2='#5f7092', miel='#a8d4e8', sombre='#2c3650', neige='#fff4e4', gueule='#e0607a', dent='#ffffff', griffe='#ffe4b8', ligne='#141a2a', iris='#ff8a4a', line='#161e34')),
 C(id='panache', name='Panache', fn=panache, biome='volcano', rarity='rare', animal='Lion de fumée', traits=['costaud', 'grand', 'à quatre pattes'], speed=58, food='food_berry_gold',
   text='Quand il dort, on croit que le volcan se réveille. Quand il se réveille, on le regrette un peu.',
   pal=dict(basalte='#4a4654', basalte2='#383540', braise='#ffb03a', rouge='#d8482f', fum1='#6f6c7c', fum2='#9c9aa8', fum3='#d0ced8', ligne='#1c1a22', oeil='#ff9a2a', line='#1a1820'),
   chroma=dict(basalte='#e4d8cc', basalte2='#c4b4a8', braise='#5ae0f0', rouge='#3a94c8', fum1='#5a5f8c', fum2='#8088b8', fum3='#b4bce0', ligne='#3a3040', oeil='#3ac8f0', line='#33283a')),
 C(id='scorie', name='Scorie', fn=scorie, biome='volcano', rarity='common', animal='Scarabée d’obsidienne', traits=['petit', 'violet'], speed=30, food='food_berry',
   text='Il se glisse sous les pierres pour les réchauffer. Pose-le sur tes genoux en hiver, il ne demande rien d’autre.',
   pal=dict(verre='#3a3350', verre2='#2a2538', reflet='#6a5a94', eclat='#d4c8f4', lave='#ff9a3a', rouge='#e0482e', aile='#ffc46a', oeil='#ffc03a', line='#14101e'),
   chroma=dict(verre='#2f6a5a', verre2='#214a44', reflet='#5aa88c', eclat='#d0ffe8', lave='#c8f05a', rouge='#7ac84a', aile='#e8ffa8', oeil='#e8ff6a', line='#0e2422')),
 C(id='filon', name='Filon', fn=filon, biome='cave', rarity='rare', animal='Serpent veiné d’or', traits=['grand'], speed=40, food='food_berry_gold',
   text='Les mineurs suivaient ses traces pour trouver de l’or. Ils ont surtout trouvé un serpent.',
   pal=dict(peau='#3c3a4e', ecaille='#53516c', ventre='#8a8098', ligne='#16141e', langue='#ff5a78', **{'or': '#ffc83e'}, oeil='#9cff6a', line='#12101a'),
   chroma=dict(peau='#e8e0d8', ecaille='#cfc4be', ventre='#fff8f0', ligne='#5a4a54', langue='#5a7af0', **{'or': '#4ab0a8'}, oeil='#ff6a5a', line='#4a3c48')),
 C(id='lueur', name='Lueur', fn=lueur, biome='cave', rarity='common', animal='Gecko phosphorescent', traits=['mignon', 'petit', 'vert'], speed=58, food='food_berry_blue',
   text='Il a peur du noir, alors il s’allume. Du coup il n’a jamais vu le noir.',
   pal=dict(peau='#a8ecc8', bande='#74cfae', ventre='#f4fff0', lumi='#f4ff7a', doigt='#ffc46a', sourire='#4a9a88', langue='#ff8f9e', iris='#3a9ab8', cheek='#ffb09a', line='#2c5f5c'),
   chroma=dict(peau='#d0b8f8', bande='#a88ae4', ventre='#fbf4ff', lumi='#7afff0', doigt='#ff9fc8', sourire='#6a4ab0', langue='#ff8fb0', iris='#e05aa0', cheek='#ffa8d0', line='#4a3478')),
 C(id='bogue', name='Bogue', fn=bogue, biome='forest', rarity='common', animal='Hérisson châtaigne', traits=['mignon', 'petit', 'brun'], speed=32, food='food_berry',
   text='Il s’est endormi un automne au pied d’un châtaignier. Depuis, les écureuils essaient de l’emporter.',
   pal=dict(marron='#8c4022', sombre='#66291c', clair='#b8653a', eclat='#f4c8a0', hile='#e8cc9c', hile2='#cfa874', creme='#ffeccf', patte='#e0a888', rose='#ffb0a0', iris='#8a5a2a', cheek='#ffa494', line='#40201a'),
   chroma=dict(marron='#d8953e', sombre='#b06c2c', clair='#f0bc62', eclat='#fff2c8', hile='#8a5a44', hile2='#6c4234', creme='#fff6e4', patte='#d89a90', rose='#ffb0b0', iris='#b0682a', cheek='#ffa0a0', line='#5c3418')),
 C(id='lavande', name='Lavande', fn=lavande, biome='forest', rarity='uncommon', animal='Moufette parfumée', traits=['mignon', 'petit', 'violet'], speed=44, food='food_berry_blue',
   text='Quand elle a peur, tout le monde s’enfuit par habitude. Ceux qui restent disent que ça sent très bon.',
   pal=dict(noir='#4a4060', gris='#c8bcd8', blanc='#fbf6ff', lav1='#c49af0', lav2='#9a6ee0', lav3='#dcc4fa', tige='#7fae6a', nez='#2c2238', iris='#a070f0', cheek='#ff9fc0', line='#241c38'),
   chroma=dict(noir='#7a4a3a', gris='#f0d0b0', blanc='#fff6e8', lav1='#ffb84a', lav2='#f08a3a', lav3='#ffe08a', tige='#8a9a4a', nez='#3a201c', iris='#e07a3a', cheek='#ffa08a', line='#3c2018')),
 C(id='embrun', name='Embrun', fn=embrun, biome='beach', rarity='rare', animal='Baleineau à bosse', traits=['mignon', 'bleu'], speed=38, food='food_berry_blue',
   text='Il pleut toujours un peu quand il passe. Les fleurs de la dune l’attendent tous les soirs.',
   pal=dict(peau='#3f5fae', peau2='#5478c8', blanc='#f4f8ff', pli='#b4c8ec', eau='#9ae4ff', ecume='#eafcff', etoile='#bfe4ff', iris='#4a8af0', cheek='#ff9fb8', line='#1c2a5a'),
   chroma=dict(peau='#b46a8c', peau2='#cc84a4', blanc='#fff4f4', pli='#f0c4cc', eau='#ffe08a', ecume='#fff8d8', etoile='#ffe0ec', iris='#c04a7a', cheek='#ffb4a0', line='#4c2440')),
 C(id='estran', name='Estran', fn=estran, biome='beach', rarity='uncommon', animal='Héron des marées', traits=['grand', 'bleu'], speed=36, food='food_berry',
   text='Il peut rester immobile une marée entière. Les bigorneaux ont fini par lui donner un nom, eux aussi.',
   pal=dict(plume='#8fa4bc', plume2='#71879f', reflet='#a8bccf', fume='#5fb4b8', fume2='#a8ecdc', blanc='#f6f8fa', noir='#2f3648', bec='#f0b04a', patte='#b08a5a', patte2='#8c6a44', iris='#ffd04a', line='#222a3c'),
   chroma=dict(plume='#e8c4a4', plume2='#d0a484', reflet='#f4dcc4', fume='#f08a7a', fume2='#ffd08a', blanc='#fffaf0', noir='#6a3c44', bec='#5ab0b4', patte='#c87a6a', patte2='#a05a50', iris='#4ac0d8', line='#4a2a2c')),
 C(id='meche', name='Mèche', fn=meche, biome='mountain', rarity='common', animal='Veau des hautes terres', traits=['mignon', 'petit', 'à quatre pattes', 'brun'], speed=30, food='food_berry_gold',
   text='Il n’a jamais vu où il allait, et il y est toujours arrivé. Ne lui coupe surtout pas la frange.',
   pal=dict(poil='#d98a4c', poil2='#b86a38', poil3='#f0ae6a', mufle='#ffd8c0', corne='#fff0d8', corne2='#a87c5c', sabot='#7a4a3a', ligne='#a8685a', iris='#7a4a2c', cheek='#ff9c8c', line='#5c2f22'),
   chroma=dict(poil='#f0e6dc', poil2='#d0c0b8', poil3='#ffffff', mufle='#ffc8c8', corne='#e8d4b0', corne2='#8a6a5a', sabot='#8a7a80', ligne='#c0808c', iris='#5a7ab0', cheek='#ffa8b0', line='#6a5660')),
 C(id='aiguille', name='Aiguille', fn=aiguille, biome='mountain', rarity='uncommon', animal='Porc-épic des crêtes', traits=['à quatre pattes'], speed=28, food='food_berry',
   text='De loin, on dirait une chaîne de montagnes. De près aussi, mais elle grogne.',
   pal=dict(poil='#5a4c58', museau='#a08a88', roche='#7c86a4', roche2='#4a5270', neige='#f8fcff', dent='#fff0c8', ligne='#241c28', iris='#e0a04a', line='#221c2c'),
   chroma=dict(poil='#7a4436', museau='#d8a88c', roche='#d8784a', roche2='#8a3c34', neige='#fff0b8', dent='#fff6e0', ligne='#34181a', iris='#5ac0a8', line='#38191a')),
 C(id='opale', name='Opale', fn=opale, biome='snow', rarity='rare', animal='Cygne de givre', traits=['blanc', 'grand'], speed=42, food='food_berry_blue',
   text='On ne l’entend pas arriver. On voit juste la neige changer de couleur.',
   pal=dict(plume='#ffffff', plume2='#eef4fc', ombre='#d4e0f2', op1='#ffc4dc', op2='#c4b8ff', op3='#a4e4ff', op4='#b8f4d8', noir='#3a3c54', bec='#f0a878', iris='#6a8ae0', line='#5a6890'),
   chroma=dict(plume='#3f4668', plume2='#333a5a', ombre='#2a3050', op1='#ffb05a', op2='#ff7a8a', op3='#ffe07a', op4='#f0a0e0', noir='#1a1c30', bec='#e84a5a', iris='#ffc84a', line='#151930')),
 C(id='toundra', name='Toundra', fn=toundra, biome='snow', rarity='rare', animal='Élan aux lichens', traits=['costaud', 'grand', 'à quatre pattes', 'brun'], speed=40, food='food_berry_gold',
   text='Des oiseaux nichent dans ses bois sans demander la permission. Il fait attention en passant sous les branches.',
   pal=dict(poil='#6a4e44', poil2='#83645a', sombre='#4a342f', mufle='#a07e70', jambe='#c8b09c', bois='#d8c0a0', givre='#f0faff', lichen='#a8c878', lichen2='#7fa860', iris='#c07a3a', line='#2a1b1a'),
   chroma=dict(poil='#9aa4b8', poil2='#b4bccc', sombre='#6a7490', mufle='#d0c8d0', jambe='#eef0f4', bois='#7a6a8c', givre='#ffe8a8', lichen='#f0a060', lichen2='#d87848', iris='#4a90d0', line='#383e54')),
 C(id='furie', name='Furie', fn=furie, biome='volcano', rarity='rare', animal='Casoar du cratère', traits=['costaud', 'grand', 'bleu'], speed=78, food='food_berry',
   text='Elle court vers le danger pour voir sa tête. En général, c’est le danger qui change de trottoir.',
   pal=dict(noir='#33303c', noir2='#45414f', braise='#ff8a3a', bleu='#3f9ae0', bleu2='#2f6fc0', rouge='#e8443c', casque='#a8683c', bec='#4a4450', patte='#b0a48c', griffe='#2a2630', oeil='#ffb02a', line='#16141c'),
   chroma=dict(noir='#e4dcd0', noir2='#ccc0b4', braise='#5ad0f0', bleu='#f0a03a', bleu2='#d87a2c', rouge='#8a4ac0', casque='#5a7a9a', bec='#8a7a78', patte='#8a7a9a', griffe='#4a3c50', oeil='#6ae08a', line='#4a3c3c')),
 C(id='sirocco', name='Sirocco', fn=sirocco, biome='volcano', rarity='common', animal='Fennec des sables chauds', traits=['mignon', 'petit', 'à quatre pattes'], speed=66, food='food_berry',
   text='Il entend une fourmi changer d’avis. Du coup, il dort très mal pendant les orages.',
   pal=dict(sable='#f4d0b4', dune='#dba88c', blanc='#fffaf4', nuit='#5a4058', soir1='#ffa88c', soir2='#b48ae0', iris='#8a5ac8', cheek='#ff9f98', line='#6a4650'),
   chroma=dict(sable='#c0b4e8', dune='#9a8ace', blanc='#fbf6ff', nuit='#3a3268', soir1='#ffd08a', soir2='#ff8fa0', iris='#e08a3a', cheek='#ffa8c0', line='#443a70')),
 C(id='abysse', name='Abysse', fn=abysse, biome='cave', rarity='uncommon', animal='Baudroie des grottes', traits=['violet'], speed=24, food='food_berry',
   text='Elle fait peur à tout le monde sauf à elle-même, parce qu’elle a toujours de la lumière. Elle prête volontiers.',
   pal=dict(peau='#4a4478', peau2='#6a62a0', verrue='#625a94', ventre='#8f86bc', gueule='#2a1a38', dent='#fffbe8', nag='#7a6ac0', lumi='#fbffd8', lumi2='#a8f07a', oeil='#c0ff8a', line='#1a1634'),
   chroma=dict(peau='#a84a5a', peau2='#c86a74', verrue='#c0606c', ventre='#e8a8a0', gueule='#3a1420', dent='#fffbe8', nag='#e8846a', lumi='#ffffff', lumi2='#7ae4ff', oeil='#a8f4ff', line='#38121e')),
 C(id='agate', name='Agate', fn=agate, biome='cave', rarity='uncommon', animal='Tatou d’agate', traits=['mignon', 'petit', 'à quatre pattes', 'rose'], speed=48, food='food_berry_gold',
   text='Roulé en boule, on le prend pour une pierre précieuse. Il a déjà passé trois jours dans une vitrine.',
   pal=dict(peau='#ecc8b8', peau2='#c89c90', ag1='#d8708a', ag2='#fff0e8', ag3='#f0a878', ag4='#a85a98', ag5='#ffd0c0', rose='#ff9fa8', nez='#7a4450', iris='#a85080', cheek='#ff9a9a', line='#5c3040'),
   chroma=dict(peau='#c8d4dc', peau2='#94a8b8', ag1='#3f8ab0', ag2='#f0fcff', ag3='#6ad0b8', ag4='#3a5a9a', ag5='#b8ecf0', rose='#ffb0b8', nez='#3a4a64', iris='#2f8a9a', cheek='#ffb0b0', line='#28405a')),
 C(id='samare', name='Samare', fn=samare, biome='forest', rarity='uncommon', animal='Libellule d’érable', traits=['petit', 'rouge'], speed=70, food='food_berry_blue',
   text='En automne, elle tourne en descendant, pour le plaisir. Les graines d’érable la regardent avec envie.',
   pal=dict(corps='#a8432c', bande='#e08a4a', graine='#7a3a2a', aile='#f0b45a', nerv='#c8743a', pointe='#e4603a', oeil='#5a8a4a', oeil2='#3c6238', eclat='#d8f0b0', line='#421c18'),
   chroma=dict(corps='#3f7a58', bande='#8cc86a', graine='#2f5a48', aile='#c8e88a', nerv='#7ab05a', pointe='#5aa878', oeil='#c84a6a', oeil2='#8a3050', eclat='#ffd0dc', line='#18362c')),
 C(id='truffe', name='Truffe', fn=truffe, biome='forest', rarity='common', animal='Porcelet des sous-bois', traits=['mignon', 'petit', 'à quatre pattes', 'rose'], speed=36, food='food_berry',
   text='Il a le nez dans la terre du matin au soir. Il a déjà trouvé trois trésors, et les a tous réenterrés.',
   pal=dict(rose='#ffc0bc', tache='#a8706c', creux='#f08f94', nez='#f79a9c', trou='#a84e5c', terre='#8a5a44', sabot='#8a5a58', iris='#8a5a3a', cheek='#ff8f98', line='#6e3a42'),
   chroma=dict(rose='#d8c8f0', tache='#7a68a8', creux='#b89ae0', nez='#c8a4ea', trou='#6a4a94', terre='#5a7a5c', sabot='#5c4a80', iris='#4a8a7a', cheek='#ff9fc8', line='#45305f')),
 C(id='bouffi', name='Bouffi', fn=bouffi, biome='beach', rarity='common', animal='Poisson-globe', traits=['mignon', 'petit'], speed=28, food='food_berry_gold',
   text='Il se gonfle quand il a peur, quand il est content, et quand il a oublié pourquoi.',
   pal=dict(dos='#f4c04a', ventre='#fffbf0', tache='#c8803a', pique='#a8683a', nag='#ff9a5a', levre='#ff9a8a', ligne='#8a4a3a', iris='#3a8ac8', cheek='#ff9a80', line='#6a4024'),
   chroma=dict(dos='#6ac8c0', ventre='#fbfff8', tache='#3a8a98', pique='#2f6a80', nag='#ffd06a', levre='#ffa8a0', ligne='#2a5a68', iris='#d8703a', cheek='#ffb09a', line='#1f4a58')),
 C(id='nacre', name='Nacre', fn=nacre, biome='beach', rarity='rare', animal='Nautile rayé', traits=['blanc'], speed=20, food='food_berry_blue',
   text='Ses ancêtres nageaient déjà avant les arbres. Il raconte tout ça très lentement.',
   pal=dict(coque='#fff2e0', rouille='#c8603c', perle='#f0d8f0', perle2='#a8c8f0', chair='#f0b494', tent='#ffd8bc', capuche='#a8583e', iris='#4a6ab0', line='#5a2c26'),
   chroma=dict(coque='#f0f4ff', rouille='#5a6ac0', perle='#ffe8c0', perle2='#ffb8b0', chair='#b8a4e0', tent='#dccff4', capuche='#4a4a94', iris='#e08a3a', line='#262650')),
 C(id='crepuscule', name='Crépuscule', fn=crepuscule, biome='mountain', rarity='rare', animal='Hibou grand-duc', traits=['grand', 'brun'], speed=40, food='food_berry',
   text='Quand il ouvre les yeux, le soleil comprend et s’en va. Il n’a jamais eu besoin de hausser la voix.',
   pal=dict(plume='#8a6548', plume2='#6a4a38', reflet='#c89c6c', fume='#4a3630', fume2='#33262a', noir='#33262a', creme2='#e0bc88', masque='#e8b478', bec='#3a3038', serre='#4a3c40', iris='#ff9a2a', line='#1f1618'),
   chroma=dict(plume='#7a84a8', plume2='#5c658a', reflet='#b4bcd8', fume='#3a4064', fume2='#282c4a', noir='#2a2e4c', creme2='#e4e6f2', masque='#a8b0d0', bec='#33364c', serre='#454a66', iris='#5ae0c8', line='#171a30')),
 C(id='chardon', name='Chardon', fn=chardon, biome='mountain', rarity='uncommon', animal='Ânon aux chardons', traits=['mignon', 'petit', 'à quatre pattes', 'violet'], speed=32, food='food_berry_blue',
   text='Il dit non à tout, puis il vient quand même. Les papillons se posent sur lui et il fait semblant de râler.',
   pal=dict(fur='#c4aed0', creme='#fff6f0', fonce='#7f6394', rose='#ffb8cc', fleur='#c45ae0', fleur2='#f0a0fa', fleur3='#9440c0', ligne='#8a6a90', iris='#8a4ad0', cheek='#ff9fc0', line='#523a66'),
   chroma=dict(fur='#e8c8a0', creme='#fffaf0', fonce='#a87048', rose='#ffb8a8', fleur='#ff9a4a', fleur2='#ffdc7a', fleur3='#e0683a', ligne='#a87a5a', iris='#3a8a80', cheek='#ff9f90', line='#6a4030')),
 C(id='blizzard', name='Blizzard', fn=blizzard, biome='snow', rarity='rare', animal='Loup blanc', traits=['grand', 'à quatre pattes', 'blanc'], speed=78, food='food_berry',
   text='Le vent se lève quand il court, et retombe quand il s’arrête. Personne ne sait lequel des deux suit l’autre.',
   pal=dict(fur='#fbfdff', fur2='#e6eef8', ombre='#c4d4e8', gris='#98a8c4', glace='#a0dcf8', ligne='#2a3044', iris='#4ab8f0', line='#48587c'),
   chroma=dict(fur='#3c4260', fur2='#4a5174', ombre='#2c3150', gris='#6a74a0', glace='#c89cf4', ligne='#12141f', iris='#ffcf4a', line='#141729')),
 C(id='grelot', name='Grelot', fn=grelot, biome='snow', rarity='common', animal='Souris des neiges', traits=['mignon', 'petit', 'blanc'], speed=62, food='food_berry_gold',
   text='Il a roulé une minuscule boule de neige un matin. Elle n’a jamais fondu, et il n’a jamais voulu la lâcher.',
   pal=dict(fur='#e4e0f4', blanc='#ffffff', neige='#ffffff', ombre='#cfe0f4', rose='#ffb4c8', rose2='#ff90b0', iris='#6a7ae0', cheek='#ffa4c0', line='#5c5684'),
   chroma=dict(fur='#ffe0c0', blanc='#fffaf2', neige='#e0f8ff', ombre='#a8dcf0', rose='#ff9f98', rose2='#ff7a80', iris='#c0603a', cheek='#ff9f98', line='#7a4c40')),
 C(id='rictus', name='Rictus', fn=rictus, biome='volcano', rarity='uncommon', animal='Hyène des cendres', traits=['costaud', 'à quatre pattes', 'brun'], speed=60, food='food_berry_gold',
   text='Elle rit toute la nuit au bord du cratère. Le plus inquiétant, c’est que parfois le volcan lui répond.',
   pal=dict(cendre='#b8a898', tache='#5a4a4a', braise='#ff8a3a', sombre='#463a40', crin='#6a5856', gueule='#a83c44', dent='#fffbec', ligne='#1e181c', iris='#ffb83a', line='#2a2024'),
   chroma=dict(cendre='#5a6080', tache='#2c3050', braise='#5af0c8', sombre='#23263f', crin='#3a3f62', gueule='#7a3a8a', dent='#f4fbff', ligne='#0f1120', iris='#6affd8', line='#14162a')),
 C(id='etincelle', name='Étincelle', fn=etincelle, biome='volcano', rarity='uncommon', animal='Colibri de braise', traits=['petit', 'rouge'], speed=80, food='food_berry_blue',
   text='On voit d’abord une lueur rouge, puis plus rien, puis une fleur qui bouge. C’était lui.',
   pal=dict(metal='#c8382e', reflet='#ff8a4a', gorge='#ffd23a', gorge2='#ff9a2e', creme='#ffe6c4', queue='#8a2430', aile='#e0a090', aile2='#f4c4ac', bec='#3a2430', iris='#5a2a1a', line='#3e1420'),
   chroma=dict(metal='#8a4ac0', reflet='#d08af4', gorge='#3ac8f0', gorge2='#8af4e0', creme='#f8f0ff', queue='#5a2f94', aile='#c8a8b8', aile2='#e4c8d4', bec='#3a2c48', iris='#3a2a5a', line='#28143c')),
 C(id='gravier', name='Gravier', fn=gravier, biome='cave', rarity='common', animal='Crapaud-caillou', traits=['costaud', 'brun'], speed=22, food='food_berry',
   text='Trois randonneurs se sont assis dessus cette année. Il n’a rien dit, mais il s’en souvient.',
   pal=dict(roche='#8c847c', grain='#6c6460', ventre='#c4b8a4', gorge='#e4d4b4', galet1='#a89c90', galet2='#7c7a84', galet3='#b8a084', mousse='#8cb45a', ligne='#3a3234', iris='#ffc23a', line='#2c2628'),
   chroma=dict(roche='#a86a5a', grain='#824a42', ventre='#ecc0a0', gorge='#ffe0c0', galet1='#c88a70', galet2='#8a4c54', galet3='#e0a878', mousse='#6ac0a8', ligne='#4a201e', iris='#8af06a', line='#3a1a1a')),
 C(id='cortege', name='Cortège', fn=cortege, biome='cave', rarity='uncommon', animal='Mille-pattes laqué', traits=['violet'], speed=44, food='food_berry',
   text='Quand il part en promenade, le devant arrive toujours avant l’arrière. Il s’attend lui-même au virage.',
   pal=dict(laque='#5a3a78', laque2='#6e4a90', joint='#3a2450', point='#ff8a5a', eclat='#d0b0f0', patte='#e8904a', iris='#ffd04a', line='#1e1230'),
   chroma=dict(laque='#2f7a80', laque2='#3f9498', joint='#1c5058', point='#ffe05a', eclat='#b8f4f0', patte='#ff7a8a', iris='#ff9ab0', line='#0e3038')),
 C(id='loupiote', name='Loupiote', fn=loupiote, biome='forest', rarity='common', animal='Luciole', traits=['mignon', 'petit'], speed=46, food='food_berry_blue',
   text='Elle s’allume quand elle est contente, et elle est souvent contente. Les nuits d’été, on n’éteint jamais la forêt.',
   pal=dict(corps='#7a4a54', tete='#8a5468', elytre='#e0567a', voile='#ffe8d0', nerv='#e8b8a8', lum1='#fbff9a', lum2='#dcee5a', lum3='#b4c848', eclat='#ffffff', iris='#8ab83a', cheek='#ff9fa8', line='#3a2234'),
   chroma=dict(corps='#3f4a78', tete='#54609a', elytre='#5a7ae0', voile='#e0ecff', nerv='#a8c0f0', lum1='#ffd0f4', lum2='#ff9ae0', lum3='#d070c0', eclat='#ffffff', iris='#c85ac0', cheek='#ffa0c8', line='#1f2444')),
 C(id='toctoc', name='Toc-Toc', fn=toctoc, biome='forest', rarity='uncommon', animal='Pic épeiche', traits=['petit', 'rouge'], speed=50, food='food_berry',
   text='Il frappe toujours avant d’entrer. Les arbres trouvent ça très poli, au début.',
   pal=dict(noir='#443a44', blanc='#ffffff', creme='#f8dcb4', rouge='#e8483c', bec='#8a90a8', bec2='#666c86', iris='#a8502c', cheek='#ffa89c', line='#2a2028'),
   chroma=dict(noir='#4a7a5c', blanc='#fbfff4', creme='#e8f0c0', rouge='#f0a83a', bec='#a89478', bec2='#80705a', iris='#c87a2a', cheek='#ffb890', line='#20382c')),
 C(id='lagune', name='Lagune', fn=lagune, biome='beach', rarity='rare', animal='Tortue marine', traits=['mignon', 'bleu'], speed=30, food='food_berry_blue',
   text='Sur son dos, l’eau bouge vraiment, comme dans un lagon. Certains soirs, on y voit passer des poissons.',
   pal=dict(eau='#4ad0d8', profond='#2aa4c8', reflet='#c8fff4', ecume='#f4ffff', sable='#f4d8a0', ventre='#fff0d0', peau='#7ad0b0', tache='#4aa890', iris='#2a8ab0', cheek='#ffa8a0', line='#1f5868'),
   chroma=dict(eau='#ff9ac0', profond='#e86aa4', reflet='#fff0f4', ecume='#fff8fa', sable='#d8b8f0', ventre='#fff0e8', peau='#e8b8a0', tache='#c88a7a', iris='#c0487a', cheek='#ff9f98', line='#6e2f54')),
 C(id='cobalt', name='Cobalt', fn=cobalt, biome='beach', rarity='rare', animal='Homard bleu', traits=['costaud', 'bleu'], speed=34, food='food_berry_gold',
   text='Un homard sur deux millions naît bleu. Il a compté lui-même, et il te le redira.',
   pal=dict(bleu='#2f6ae0', bleu2='#4a8af4', fonce='#1f459c', clair='#a4d0ff', ventre='#8ab0e0', creme='#fff0d8', corail='#ff8a6a', oeil='#1a1c30', eclat='#ffffff', line='#121f4c'),
   chroma=dict(bleu='#f0ece0', bleu2='#ffffff', fonce='#c0b0b4', clair='#ffd0a0', ventre='#e0d0cc', creme='#ff9a7a', corail='#f0b04a', oeil='#5a1f3a', eclat='#ffffff', line='#6a5660')),
 C(id='bambou', name='Bambou', fn=bambou, biome='mountain', rarity='uncommon', animal='Bébé panda', traits=['mignon', 'petit', 'à quatre pattes', 'blanc'], speed=26, food='food_berry',
   text='Il descend toutes les pentes en roulé-boulé. Il remonte à pied, et il recommence.',
   pal=dict(blanc='#fffdf8', noir='#45415a', tige='#8ab04a', feuille='#8ed05a', ligne='#2c2838', iris='#6a8a4a', cheek='#ffa8b0', line='#35304a'),
   chroma=dict(blanc='#fff4e0', noir='#a8623e', tige='#c89a3a', feuille='#f0c84a', ligne='#5a2f22', iris='#c8783a', cheek='#ffa090', line='#5c3222')),
 C(id='guingois', name='Guingois', fn=guingois, biome='mountain', rarity='rare', animal='Dahu', traits=['grand', 'à quatre pattes', 'brun'], speed=48, food='food_berry_gold',
   text='Deux pattes courtes d’un côté, parfait pour la pente. Sur le plat, il fait semblant de réfléchir.',
   pal=dict(poil='#b4845a', fonce='#6a4434', creme='#fbeacc', corne='#4a3c40', ligne='#3a2628', iris='#d89a3a', line='#3c2420'),
   chroma=dict(poil='#9ab0c8', fonce='#4a5a80', creme='#f6fafc', corne='#e8c070', ligne='#2a3048', iris='#e0708a', line='#2a3450')),
 C(id='perceneige', name='Perce-Neige', fn=perceneige, biome='snow', rarity='rare', animal='Narval', traits=['mignon', 'blanc'], speed=44, food='food_berry_blue',
   text='On voit d’abord la pointe sortir de la neige. Il faut attendre un peu pour savoir si c’est la fleur ou lui.',
   pal=dict(peau='#e4f2fc', gris='#b8d4ec', tache='#86aed8', blanc='#ffffff', corne='#fff4e0', corne2='#e0c8a0', vert='#9ad08a', iris='#4a8ad8', cheek='#ffb0c4', line='#3f5c8c'),
   chroma=dict(peau='#f4d0e4', gris='#d89ac4', tache='#b86aa4', blanc='#fff8fc', corne='#ffe48a', corne2='#e8b04a', vert='#8ad0c0', iris='#b04aa8', cheek='#ff9fb8', line='#70406c')),
 C(id='congere', name='Congère', fn=congere, biome='snow', rarity='uncommon', animal='Bison blanc', traits=['costaud', 'grand', 'à quatre pattes', 'blanc'], speed=32, food='food_berry_gold',
   text='La neige s’arrête sur lui et ne repart plus. Au dégel, il devient deux fois plus petit.',
   pal=dict(laine='#f8fafe', poil='#dce4f0', ombre='#c4d0e4', gris='#a4b0c8', sombre='#6a7490', neige='#ffffff', glace='#a8e0f8', eclat='#f0fcff', corne='#e8dcc4', ligne='#2c3044', iris='#4a90d0', line='#454f6e'),
   chroma=dict(laine='#c8a07a', poil='#a87c5c', ombre='#8f664c', gris='#6a4a40', sombre='#4a322e', neige='#fff4dc', glace='#ffd07a', eclat='#fff6d8', corne='#f0e0c0', ligne='#241614', iris='#e8a03a', line='#38221c')),
 C(id='coulee', name='Coulée', fn=coulee, biome='volcano', rarity='rare', animal='Girafe de lave', traits=['grand', 'à quatre pattes', 'rouge'], speed=54, food='food_berry_gold',
   text='Ses taches ont refroidi, mais pas ce qu’il y a dessous. La nuit, on la voit de très loin.',
   pal=dict(plaque='#5a3f44', plaque2='#6e4c4a', lave='#ff8a34', lave2='#ffc04a', creme='#f4d8b4', ligne='#2c1c22', iris='#e06a2a', line='#24161c'),
   chroma=dict(plaque='#3a4068', plaque2='#4a527e', lave='#4ae0d0', lave2='#a8fff0', creme='#d8e4f4', ligne='#1a1c34', iris='#3ab0c0', line='#161a34')),
 C(id='bourbe', name='Bourbe', fn=bourbe, biome='volcano', rarity='common', animal='Bébé hippopotame', traits=['mignon', 'petit', 'à quatre pattes', 'violet'], speed=30, food='food_berry',
   text='Elle sort du bain de boue plus sale qu’en y entrant. C’est exactement ce qu’elle voulait.',
   pal=dict(peau='#b89ac0', boue='#8a6250', eclat='#f4e4fa', rose='#ffc0cc', gueule='#d86a84', dent='#fffbf0', ligne='#5a3f60', iris='#7a4ab0', cheek='#ff9fb8', line='#46304e'),
   chroma=dict(peau='#a8d0c8', boue='#c87a5a', eclat='#ecfffa', rose='#ffc8b8', gueule='#e07a70', dent='#fffbf0', ligne='#3a5e5c', iris='#2f8a8a', cheek='#ffa89a', line='#2c4c4c')),
 C(id='ficelle', name='Ficelle', fn=ficelle, biome='cave', rarity='common', animal='Furet', traits=['mignon', 'petit', 'brun'], speed=68, food='food_berry',
   text='Il passe partout, même là où il n’y a pas de passage. Il ressort toujours plus loin qu’on ne l’attendait.',
   pal=dict(fur='#ecd4b0', brun='#7a5444', brun2='#d0ac84', creme='#fffaf0', masque='#b08468', rose='#ffb4b0', nez='#e88a8a', iris='#8a4a3a', cheek='#ffa49c', line='#523430'),
   chroma=dict(fur='#e4e4f4', brun='#5a5f8c', brun2='#bcc0e0', creme='#ffffff', masque='#8f94c0', rose='#ffb8d0', nez='#f08ab0', iris='#c84a8a', cheek='#ffa8c8', line='#3a3e64')),
 C(id='silex', name='Silex', fn=silex, biome='cave', rarity='uncommon', animal='Tamanoir', traits=['costaud', 'grand', 'à quatre pattes'], speed=30, food='food_berry',
   text='Quand il aiguise ses griffes sur la roche, ça fait des étincelles. Les fourmis ont appris à compter les secondes.',
   pal=dict(poil='#8a8490', poil2='#6e6876', noir='#2e2a36', blanc='#f8f4ee', griffe='#f0e0c0', langue='#ff7f9a', ligne='#1c1a24', iris='#c08a3a', line='#1e1b26'),
   chroma=dict(poil='#d8a070', poil2='#b87c50', noir='#5a2a2a', blanc='#fff4dc', griffe='#ffe8c0', langue='#ff6a8a', ligne='#38181a', iris='#4a90b0', line='#3c1e1c')),
 C(id='copeau', name='Copeau', fn=copeau, biome='forest', rarity='common', animal='Castor', traits=['mignon', 'petit', 'brun'], speed=30, food='food_berry',
   text='Il commence toujours par la dernière branche. Ses barrages tiennent quand même, personne ne sait comment.',
   pal=dict(fur='#b0744a', clair='#e8bc8a', fonce='#6a4232', ecorce='#6e463c', ecorce2='#a87454', dent='#fff6dc', nez='#4a2c2a', iris='#7a4a2a', cheek='#ff9f8c', line='#4a2820'),
   chroma=dict(fur='#8a9ac0', clair='#d4def0', fonce='#4a5682', ecorce='#5a6690', ecorce2='#98a8d0', dent='#ffffff', nez='#2f3654', iris='#4a7ad0', cheek='#ffa8b8', line='#2f3a60')),
 C(id='gommette', name='Gommette', fn=gommette, biome='forest', rarity='common', animal='Coccinelle', traits=['mignon', 'petit', 'rouge'], speed=34, food='food_berry_blue',
   text='Elle se pose sur ton doigt et attend que tu fasses un vœu. Après, elle repart le livrer.',
   pal=dict(rouge='#f0443c', noir='#3a3040', eclat='#ffd0c4', blanc='#fff8f0', voile='#f4e4e8', iris='#7a5a8a', cheek='#ff9fb0', line='#241a28'),
   chroma=dict(rouge='#ffc83a', noir='#4a3a2c', eclat='#fff8d4', blanc='#fffdf0', voile='#fff4d8', iris='#a8702a', cheek='#ffb08a', line='#2e2218')),
 C(id='cabriole', name='Cabriole', fn=cabriole, biome='beach', rarity='uncommon', animal='Dauphin', traits=['mignon', 'bleu'], speed=74, food='food_berry',
   text='Il saute par-dessus les vagues, puis par-dessus son ombre. Pour l’ombre, il s’entraîne encore.',
   pal=dict(dos='#4a74b8', flanc='#a4c8ec', ventre='#f8fcff', ligne='#3a5488', iris='#3a6ad0', cheek='#ffa8bc', line='#223a6a'),
   chroma=dict(dos='#d8788c', flanc='#ffc4cc', ventre='#fff8f4', ligne='#a04e64', iris='#a83a6a', cheek='#ff9f9c', line='#6a2c40')),
 C(id='tapage', name='Tapage', fn=tapage, biome='beach', rarity='uncommon', animal='Ara', traits=['rouge', 'grand'], speed=56, food='food_berry_gold',
   text='Il répète tout ce qu’il entend, en un peu mieux. Ne lui confie aucun secret, sauf si tu veux que ça se sache.',
   pal=dict(rouge='#ec3f3a', jaune='#ffc83a', bleu='#2f74d8', blanc='#fff8f0', bec='#fbead0', bec2='#4a4454', patte='#7a7284', iris='#8a5a2a', cheek='#ffb4a4', line='#3a1a2c'),
   chroma=dict(rouge='#3a9ae0', jaune='#8ae06a', bleu='#6a4ad0', blanc='#fbfff8', bec='#4a4454', bec2='#2e2a38', patte='#6a7090', iris='#e0a03a', cheek='#ffc0b4', line='#182a4c')),
 C(id='rebond', name='Rebond', fn=rebond, biome='mountain', rarity='uncommon', animal='Wallaby des rochers', traits=['brun'], speed=70, food='food_berry',
   text='Il ne marche jamais, il rebondit. Même pour aller se coucher.',
   pal=dict(fur='#c08a6a', creme='#fff0dc', fonce='#6e4440', rose='#ffb4a8', nez='#4a2e30', iris='#7a4a30', cheek='#ffa08f', line='#4a2c2a'),
   chroma=dict(fur='#9ab4a8', creme='#f8fff4', fonce='#46605e', rose='#ffc0b8', nez='#2c3e40', iris='#c8783a', cheek='#ffac9c', line='#2c4244')),
 C(id='strate', name='Strate', fn=strate, biome='mountain', rarity='rare', animal='Zèbre des falaises', traits=['grand', 'à quatre pattes', 'brun'], speed=64, food='food_berry_gold',
   text='Une rayure par époque, de la plus vieille en bas à la plus jeune en haut. Il en gagne une tous les mille ans.',
   pal=dict(c1='#fff0d4', c2='#c0583a', c3='#f4c080', c4='#7e4434', crin='#5a3230', iris='#b8582c', line='#40201e'),
   chroma=dict(c1='#f0f8ff', c2='#5a8ad0', c3='#b0e0ec', c4='#3a4a94', crin='#2c3468', iris='#e08a4a', line='#1e2450')),
 C(id='avalanche', name='Avalanche', fn=avalanche, biome='snow', rarity='uncommon', animal='Samoyède', traits=['mignon', 'à quatre pattes', 'blanc'], speed=58, food='food_berry_gold',
   text='Il arrive en courant et il ne sait pas s’arrêter. Prépare les bras.',
   pal=dict(fur='#ffffff', ombre='#e4ecf8', rose='#ffc8c8', langue='#ff8fa0', ligne='#3e3a50', iris='#6a4a3a', cheek='#ffb4bc', line='#5e688e'),
   chroma=dict(fur='#ffe4c4', ombre='#f4c89c', rose='#ffb8a8', langue='#ff8a90', ligne='#4a2e2a', iris='#7a4a2a', cheek='#ffa898', line='#7e5440')),
 C(id='banquise', name='Banquise', fn=banquise, biome='snow', rarity='rare', animal='Orque', traits=['costaud', 'grand', 'blanc'], speed=72, food='food_berry_blue',
   text='Quand elle dort, les manchots montent dessus sans faire attention. Au réveil, c’est elle qui sursaute.',
   pal=dict(noir='#343c58', blanc='#ffffff', gris='#8a9ab8', gueule='#d86a80', dent='#fffdf4', iris='#7ae0ff', line='#141a30'),
   chroma=dict(noir='#7a4a90', blanc='#fff4fa', gris='#c09ad0', gueule='#e8708a', dent='#fffdf4', iris='#ffe06a', line='#301a40')),
 C(id='cocorico', name='Cocorico', fn=cocorico, biome='volcano', rarity='uncommon', animal='Coq de braise', traits=['rouge'], speed=44, food='food_berry_gold',
   text='Il se lève avant le soleil pour être sûr de lui parler en premier. Le soleil fait parfois semblant de dormir.',
   pal=dict(corps='#a83a2c', corps2='#8a2c28', plume='#3a3448', plume2='#4c4460', braise='#ff7a2c', braise2='#ffd04a', **{'or': '#f8b03a'}, or2='#e0862c', rouge='#ee3c34', bec='#ffcc5a', iris='#7a3a1a', line='#2c1218'),
   chroma=dict(corps='#4a5a98', corps2='#38467c', plume='#f0ece4', plume2='#ffffff', braise='#5ad0e8', braise2='#c8fff4', **{'or': '#c8d8f4'}, or2='#9ab0dc', rouge='#d84a8a', bec='#ffd08a', iris='#3a4a90', line='#1a2044')),
 C(id='comete', name='Comète', fn=comete, biome='volcano', rarity='rare', animal='Guépard', traits=['grand', 'à quatre pattes'], speed=84, food='food_berry',
   text='On ne la voit pas passer, on voit seulement la traînée. Fais un vœu, au cas où.',
   pal=dict(fauve='#f4b04a', creme='#fff2d4', noir='#4a2c2c', flamme='#ff7a2c', flamme2='#ffc83a', flamme3='#fff0a0', nez='#6a3030', iris='#d86a1c', line='#42201c'),
   chroma=dict(fauve='#b8c4e8', creme='#fbfcff', noir='#343a68', flamme='#4aa8f0', flamme2='#8ae8ff', flamme3='#e4ffff', nez='#3a406c', iris='#3a9ae0', line='#22284e')),
 C(id='froufrou', name='Froufrou', fn=froufrou, biome='cave', rarity='uncommon', animal='Axolotl', traits=['mignon', 'petit', 'rose'], speed=32, food='food_berry_blue',
   text='Elle ne grandira jamais, et elle trouve que c’est une excellente décision.',
   pal=dict(peau='#ffd4dc', ventre='#fff4f2', voile='#ffb8d0', branche='#f06a9c', frange='#ff98bc', doigt='#ffb0c0', sourire='#c86a88', iris='#5a4a90', cheek='#ff8fac', line='#8a4a68'),
   chroma=dict(peau='#fff0b0', ventre='#fffdf0', voile='#ffe07a', branche='#e8963a', frange='#ffc05a', doigt='#ffd888', sourire='#b87a34', iris='#5a7a3a', cheek='#ffb088', line='#7e5a2c')),
 C(id='minuit', name='Minuit', fn=minuit, biome='cave', rarity='rare', animal='Panthère noire', traits=['grand', 'à quatre pattes', 'violet'], speed=76, food='food_berry',
   text='Elle attend que tout le monde dorme pour traverser le refuge. Le matin, il manque toujours une gamelle.',
   pal=dict(nuit='#4a4478', ombre='#37325c', halo='#8a80d0', gris='#6e66a4', nez='#2a2444', iris='#ffd43a', line='#1a1634'),
   chroma=dict(nuit='#f0e4d8', ombre='#d4c0b4', halo='#d8a050', gris='#fffaf2', nez='#a86a60', iris='#4ac0a8', line='#5e4640')),
 C(id='grenat', name='Grenat', fn=grenat, biome='forest', rarity='common', animal='Rouge-gorge', traits=['mignon', 'petit', 'rouge'], speed=48, food='food_berry',
   text='Il pèse moins qu’une lettre et se prend pour un aigle. Le jardin entier est d’accord avec lui.',
   pal=dict(brun='#9a7458', brun2='#7a5a48', gris='#c4c0c8', rouge='#f2702e', blanc='#fffaf0', bec='#4a3a3c', patte='#a86a58', iris='#6a3a24', cheek='#ffb08c', line='#42282a'),
   chroma=dict(brun='#6a7fa8', brun2='#4f6288', gris='#d4dcec', rouge='#e85a9a', blanc='#ffffff', bec='#2f3850', patte='#8a7a98', iris='#3a4a90', cheek='#ffa8c4', line='#27304e')),
 C(id='mollo', name='Mollo', fn=mollo, biome='forest', rarity='uncommon', animal='Paresseux', traits=['mignon', 'vert'], speed=8, food='food_berry_gold',
   text='Il a commencé à te dire bonjour ce matin. Il devrait avoir fini avant ce soir.',
   pal=dict(poil='#b09a80', poil2='#968068', creme='#f8e8cc', masque='#7a5c4c', mousse='#8cba58', mousse2='#6a9c48', griffe='#f0e4cc', ligne='#4a3430', iris='#6a4a3a', cheek='#ffa894', line='#4a3a30'),
   chroma=dict(poil='#d8a4b4', poil2='#c08a9c', creme='#fff0ec', masque='#8a5a78', mousse='#6ac8c0', mousse2='#4aa4a4', griffe='#fff4e4', ligne='#54344a', iris='#7a4a8a', cheek='#ff9fb0', line='#5a3850')),
 C(id='ricochet', name='Ricochet', fn=ricochet, biome='beach', rarity='uncommon', animal='Poisson volant', traits=['petit', 'bleu'], speed=78, food='food_berry_blue',
   text='Il voulait voir ce qu’il y avait au-dessus. Depuis, il ne redescend que pour raconter.',
   pal=dict(bleu='#2f5cb8', bleu2='#3f78d8', argent='#b8d0e8', eclat='#eaf6ff', ventre='#ffffff', aile='#a4e4f4', aile2='#78c8ec', ligne='#3a4a78', iris='#2f6ac0', cheek='#ffb0bc', line='#18284e'),
   chroma=dict(bleu='#c8483e', bleu2='#e8664a', argent='#ffd4a8', eclat='#fff4dc', ventre='#ffffff', aile='#ffe48a', aile2='#ffc85a', ligne='#7a3a38', iris='#a83a4a', cheek='#ffb494', line='#4c1c20')),
 C(id='bariole', name='Bariole', fn=bariole, biome='beach', rarity='uncommon', animal='Toucan', traits=['petit'], speed=46, food='food_berry_gold',
   text='Son bec arrive toujours avant lui. Il s’excuse, puis il recommence.',
   pal=dict(noir='#343448', noir2='#484860', jaune='#ffe48a', orange='#ff9a2e', dore='#ffc83e', rouge='#e8483c', rouge2='#d83a34', cercle='#5ac0f0', patte='#7a90b0', iris='#3a5a90', cheek='#ffb48c', line='#1a1a2a'),
   chroma=dict(noir='#f0ece8', noir2='#d8d0d0', jaune='#c4f0d8', orange='#4ab8d8', dore='#8ae0ea', rouge='#7a6ae0', rouge2='#4a5ad0', cercle='#ffc85a', patte='#a89aa8', iris='#c87a3a', cheek='#ffc0c0', line='#4e4858')),
 C(id='rocaille', name='Rocaille', fn=rocaille, biome='mountain', rarity='rare', animal='Bélier aux ammonites', traits=['costaud', 'grand', 'à quatre pattes'], speed=36, food='food_berry',
   text='Ses cornes sont plus vieilles que la montagne. Quand il baisse la tête, on entend un peu la mer.',
   pal=dict(laine='#f4ead8', laine2='#dccfbc', roche='#6a6270', roche2='#8a8290', clair='#b4a8ac', corne='#d8a868', corne2='#a8703e', ligne='#2c2630', iris='#e0a03a', line='#3a3038'),
   chroma=dict(laine='#8a94b8', laine2='#707aa0', roche='#e8dcd0', roche2='#ffffff', clair='#fff4ea', corne='#8ae0d0', corne2='#4aa8a0', ligne='#4a4450', iris='#d85a7a', line='#2e3454')),
 C(id='grognon', name='Grognon', fn=grognon, biome='mountain', rarity='rare', animal='Manul', traits=['à quatre pattes'], speed=38, food='food_berry_gold',
   text='Il n’est pas fâché, c’est sa tête. Enfin si, il est un peu fâché aussi.',
   pal=dict(fur='#c4b49c', pale='#f4ead4', raie='#6a5648', rose='#e8a898', nez='#b86a60', ligne='#54403a', iris='#d8d84a', line='#463630'),
   chroma=dict(fur='#a8b0d4', pale='#f0f2ff', raie='#4a5288', rose='#f0a8c0', nez='#a85a80', ligne='#383e68', iris='#ffb83a', line='#2e3458')),
 C(id='gresil', name='Grésil', fn=gresil, biome='snow', rarity='uncommon', animal='Faon de renne', traits=['mignon', 'petit', 'à quatre pattes', 'brun'], speed=60, food='food_berry',
   text='Il a neigé le jour de sa naissance. Quelques flocons sont restés sur son dos, et personne n’a voulu les enlever.',
   pal=dict(fur='#b8937c', blanc='#ffffff', nez='#5a3a40', rose='#ffb8b4', bois='#7a5a50', iris='#5a7ab8', cheek='#ff9fa0', line='#4c343a'),
   chroma=dict(fur='#8fa8d8', blanc='#ffffff', nez='#3a4470', rose='#ffb8d0', bois='#e8c078', iris='#c87a3a', cheek='#ffa8c4', line='#364270')),
 C(id='reverence', name='Révérence', fn=reverence, biome='snow', rarity='rare', animal='Grue du Japon', traits=['blanc', 'grand'], speed=44, food='food_berry_blue',
   text='Quand la première neige tombe, elle danse. Si tu danses avec elle, elle fait semblant que tu danses bien.',
   pal=dict(blanc='#ffffff', ombre='#dce4f0', noir='#363848', rouge='#e83c3c', bec='#a8a07c', patte='#5a5a68', iris='#8a5a2a', line='#3c4258'),
   chroma=dict(blanc='#ffe8ec', ombre='#f0c4d0', noir='#6a3a6a', rouge='#ffc83a', bec='#e8a88a', patte='#8a5a80', iris='#4a8a9a', line='#5e3458')),
 C(id='panique', name='Panique', fn=panique, biome='volcano', rarity='uncommon', animal='Autruche', traits=['grand'], speed=90, food='food_berry_gold',
   text='Elle court d’abord et demande pourquoi ensuite. En général, il n’y avait rien.',
   pal=dict(noir='#3c3844', noir2='#504a58', blanc='#fffaf4', peau='#f4a898', duvet='#6a5a58', bec='#ffc46a', bec2='#e09a4a', iris='#6a3a2a', cheek='#ff8a8a', line='#241c26'),
   chroma=dict(noir='#b06a4a', noir2='#c8805a', blanc='#fff4e0', peau='#a8c4e8', duvet='#5a6a98', bec='#f0e4b8', bec2='#c8b888', iris='#3a4a80', cheek='#ffa8b8', line='#4a2a22')),
 C(id='tignasse', name='Tignasse', fn=tignasse, biome='volcano', rarity='common', animal='Cobaye', traits=['mignon', 'petit', 'rouge'], speed=34, food='food_berry',
   text='Tu peux le coiffer si tu veux. Il se recoiffera à sa façon dès que tu auras le dos tourné.',
   pal=dict(roux='#e8743a', **{'or': '#ffb84a'}, blanc='#fff8ec', brun='#8a4030', pointe='#ffe07a', rose='#ffb0a4', nez='#e8848a', iris='#7a3a24', cheek='#ff9484', line='#54241e'),
   chroma=dict(roux='#5a7ae0', **{'or': '#8ac0ff'}, blanc='#f8fbff', brun='#38489a', pointe='#d4f4ff', rose='#ffb8cc', nez='#e88aa8', iris='#3a4aa0', cheek='#ffa8c0', line='#22295c')),
 C(id='tetu', name='Têtu', fn=tetu, biome='cave', rarity='rare', animal='Ratel', traits=['costaud', 'à quatre pattes', 'blanc'], speed=52, food='food_berry_gold',
   text='Il ne recule jamais, il ne sait pas faire. Pour sortir d’un cul-de-sac, il creuse.',
   pal=dict(noir='#383440', noir2='#504a58', blanc='#f8f4ec', gris='#b8b0b0', gueule='#c84a58', dent='#fffdf4', griffe='#f0e4cc', nez='#1e1a24', iris='#ffc83a', line='#1a161e'),
   chroma=dict(noir='#7a3a3a', noir2='#944c48', blanc='#ffe08a', gris='#e8a850', gueule='#e8607a', dent='#fffdf4', griffe='#fff0d0', nez='#3a1618', iris='#6ae0e0', line='#361416')),
 C(id='dodu', name='Dodu', fn=dodu, biome='cave', rarity='common', animal='Wombat', traits=['mignon', 'à quatre pattes', 'brun'], speed=28, food='food_berry',
   text='Il a creusé un terrier à sa taille, puis il a mangé. Il a fallu creuser un deuxième terrier.',
   pal=dict(fur='#a88468', clair='#f6e2c6', fonce='#5e4640', rose='#ffb4b0', nez='#4a3438', eclat='#a88a90', iris='#6a4438', cheek='#ff9f98', line='#42302f'),
   chroma=dict(fur='#e4d4e8', clair='#ffffff', fonce='#9a84b0', rose='#ffb8d0', nez='#6a4a80', eclat='#c8b0dc', iris='#7a4ab0', cheek='#ffa8c8', line='#64507c')),
 C(id='rallonge', name='Rallonge', fn=rallonge, biome='forest', rarity='common', animal='Teckel', traits=['mignon', 'petit', 'à quatre pattes', 'brun'], speed=46, food='food_berry',
   text='Quand son nez arrive quelque part, sa queue est encore en route. Elle remue quand même.',
   pal=dict(fur='#b8683c', clair='#ffd9a0', oreille='#7e4230', nez='#3a2630', iris='#6a3a2a', cheek='#ff9484', line='#44242a'),
   chroma=dict(fur='#5a6078', clair='#ffc890', oreille='#3c4058', nez='#22243a', iris='#4a6ab0', cheek='#ff9fa8', line='#1e2034')),
 C(id='filigrane', name='Filigrane', fn=filigrane, biome='forest', rarity='rare', animal='Okapi', traits=['grand', 'à quatre pattes', 'brun'], speed=56, food='food_berry_blue',
   text='De face, on le prend pour un cerf. De dos, pour un zèbre. Il laisse les gens discuter et s’en va.',
   pal=dict(robe='#7a4038', blanc='#fff6ea', pale='#e8d4c4', fonce='#48282e', rose='#e8a090', langue='#7a7ad0', iris='#5a3a6a', cheek='#f4968c', line='#321a24'),
   chroma=dict(robe='#4a5a9a', blanc='#f4f8ff', pale='#d4def4', fonce='#2c3464', rose='#e8a0c0', langue='#e87aa0', iris='#c8883a', cheek='#ffa4c0', line='#1e2450')),
 C(id='melimelo', name='Méli-Mélo', fn=melimelo, biome='beach', rarity='uncommon', animal='Ornithorynque', traits=['mignon', 'petit', 'à quatre pattes', 'brun'], speed=40, food='food_berry_blue',
   text='Un bec, une queue plate, des palmes et de la fourrure. Il a pris un peu de tout, et tout lui va.',
   pal=dict(fur='#b07254', fonce='#7a4840', ventre='#ffe4bc', bec='#5c5874', bec2='#7c7896', bec3='#f0a0a0', patte='#f0a04a', iris='#6a4430', cheek='#ff9c8c', line='#3e2430'),
   chroma=dict(fur='#4aa49a', fonce='#2f7a7c', ventre='#f4ffe4', bec='#f0a040', bec2='#ffc872', bec3='#ff9c9c', patte='#e8786a', iris='#2f6a80', cheek='#ffb0a4', line='#1c444c')),
 C(id='castagne', name='Castagne', fn=castagne, biome='beach', rarity='rare', animal='Squille multicolore', traits=['petit', 'vert'], speed=44, food='food_berry_gold',
   text='Elle est belle comme un arc-en-ciel et cogne comme la foudre. Frappe avant d’entrer, elle fera pareil.',
   pal=dict(vert='#3fae7c', vert2='#2f9478', bleu2='#3f74d8', orange='#ffa23c', rouge='#f0503c', creme='#fff0c4', oeil='#f0ecff', rose='#ff8ab4', iris='#7a3ac0', line='#16343e'),
   chroma=dict(vert='#e87aa8', vert2='#d0609a', bleu2='#7a5ae0', orange='#8af0d0', rouge='#4ac8e0', creme='#fff4fa', oeil='#fff4d8', rose='#ffc85a', iris='#c84a2a', line='#4a1c48')),
 C(id='roupille', name='Roupille', fn=roupille, biome='mountain', rarity='common', animal='Ourson brun', traits=['mignon', 'à quatre pattes', 'brun'], speed=28, food='food_berry_gold',
   text='Il a dormi tout l’hiver. Au printemps, il a bâillé, regardé les fleurs, et repris où il en était.',
   pal=dict(fur='#94583a', fonce='#6a3c30', miel='#ffdc9c', nez='#3a2428', langue='#f08a94', iris='#6a3c28', cheek='#ff9480', line='#3c2026'),
   chroma=dict(fur='#e8b860', fonce='#b8803c', miel='#fff8dc', nez='#5a3a30', langue='#f08a94', iris='#3a7a9a', cheek='#ffa48c', line='#6a4424')),
 C(id='serenade', name='Sérénade', fn=serenade, biome='mountain', rarity='rare', animal='Grand tétras', traits=['costaud', 'bleu', 'vert'], speed=40, food='food_berry',
   text='Il chante au lever du jour, tout en haut, pour toute la vallée. La vallée aurait bien dormi encore un peu.',
   pal=dict(ardoise='#4a5270', noir='#2c3046', vert='#2f8a78', vert2='#5ac8a0', brun='#7a5648', brun2='#a07a60', blanc='#f4f0ea', rouge='#f03c46', bec='#ffe8b8', bec2='#b0a08c', iris='#8a4a2a', line='#161a2c'),
   chroma=dict(ardoise='#8a5a8a', noir='#54345e', vert='#d86a5a', vert2='#ffb07a', brun='#d8b0a0', brun2='#f0d4c0', blanc='#fff4f0', rouge='#ffc83a', bec='#fff0c8', bec2='#c8a898', iris='#3a6a9a', line='#321a3c')),
 C(id='edredon', name='Édredon', fn=edredon, biome='snow', rarity='common', animal='Blanchon', traits=['mignon', 'petit', 'blanc'], speed=22, food='food_berry_blue',
   text='Il ne sait pas encore nager, ni marcher, ni se retourner. Il sait très bien être un oreiller.',
   pal=dict(blanc='#ffffff', ombre='#dfe8f4', gris='#a8b4cc', nez='#2e2c40', iris='#4a4a7a', cheek='#ffaab4', line='#5a678a'),
   chroma=dict(blanc='#ffe6ee', ombre='#f4c8d8', gris='#c890b0', nez='#4a2844', iris='#8a4a9a', cheek='#ff94ac', line='#8a527a')),
 C(id='bourrasque', name='Bourrasque', fn=bourrasque, biome='snow', rarity='rare', animal='Faucon gerfaut', traits=['blanc'], speed=88, food='food_berry',
   text='On sent un coup de vent, on lève la tête, et il est déjà posé. Il a l’air d’attendre depuis une heure.',
   pal=dict(plume='#ffffff', plume2='#eef2fa', reflet='#c0c8da', gris='#8a92a8', fume='#6a728a', fume2='#474e66', cire='#ffc43c', bec='#454a60', iris='#f0a020', line='#343a52'),
   chroma=dict(plume='#4a4a66', plume2='#3a3a54', reflet='#74749a', gris='#8a8ab4', fume='#c84a5a', fume2='#ff7a6a', cire='#6ad8e8', bec='#22222f', iris='#ff5a5a', line='#16161f')),
 C(id='oasis', name='Oasis', fn=oasis, biome='volcano', rarity='uncommon', animal='Dromadaire', traits=['grand', 'à quatre pattes'], speed=38, food='food_berry_gold',
   text='Il traverse le désert sans se presser. S’il mâche en te regardant, c’est qu’il réfléchit à ta question.',
   pal=dict(fur='#e8b46c', clair='#ffe8c0', laine='#b87a44', laine2='#9a6238', nez='#6a4030', iris='#6a4a30', cheek='#ff9c84', line='#5a3626'),
   chroma=dict(fur='#f4ece4', clair='#ffffff', laine='#5aa8a0', laine2='#3f8a88', nez='#5a5a68', iris='#2f8a8a', cheek='#ffb0a8', line='#4a5460')),
 C(id='sursaut', name='Sursaut', fn=sursaut, biome='volcano', rarity='uncommon', animal='Gerboise', traits=['mignon', 'petit'], speed=82, food='food_berry',
   text='Un grain de sable a bougé. Elle est déjà à trois mètres, et le grain de sable s’en veut.',
   pal=dict(fur='#d9a090', blanc='#fff8ee', noir='#4a3440', rose='#ffb8b4', nez='#d86a78', iris='#7a3a3a', cheek='#ff8f8c', line='#5a2f34'),
   chroma=dict(fur='#8a94c8', blanc='#f8faff', noir='#343a68', rose='#ffb8d4', nez='#d86a9a', iris='#4a4ab0', cheek='#ffa0c0', line='#2a3060')),
 C(id='flair', name='Flair', fn=flair, biome='cave', rarity='common', animal='Kiwi', traits=['mignon', 'petit', 'brun'], speed=42, food='food_berry_blue',
   text='Il n’y voit presque rien. Mais il a su que tu venais avant que tu décides de venir.',
   pal=dict(plume='#8a6450', plume2='#b48a68', creme='#ffe6c4', bec='#ffd8b4', bec2='#e8a08c', patte='#e8a078', iris='#5a3a4a', cheek='#ff9c90', line='#3a2430'),
   chroma=dict(plume='#7a9a5a', plume2='#a4c878', creme='#f8ffdc', bec='#ffe8a0', bec2='#e8b050', patte='#c89a5a', iris='#4a5a2a', cheek='#ffb48c', line='#2f4028')),
 C(id='insomnie', name='Insomnie', fn=insomnie, biome='cave', rarity='rare', animal='Aye-aye', traits=['petit', 'à quatre pattes'], speed=48, food='food_berry_gold',
   text='Il tapote les murs du bout du doigt et il écoute. Quelquefois, ça répond.',
   pal=dict(poil='#4e4454', poil2='#3a323f', givre='#d8d0dc', pale='#ecdcd4', cerne='#33293a', oeil='#ffb02e', nuit='#1e1826', oreille='#3a2f3c', rose='#a86a78', nez='#e88a94', iris='#1e1826', line='#1c1622'),
   chroma=dict(poil='#d8c0a0', poil2='#c0a484', givre='#fffaf0', pale='#fff4e4', cerne='#8a5a5a', oeil='#7af0a8', nuit='#3a2430', oreille='#b88a78', rose='#f4b0a8', nez='#e88a94', iris='#3a2430', line='#5a3e38')),
 C(id='pointille', name='Pointillé', fn=pointille, biome='forest', rarity='uncommon', animal='Bébé tapir', traits=['mignon', 'petit', 'à quatre pattes', 'brun'], speed=34, food='food_berry_blue',
   text='Ses rayures le cachent parfaitement dans les sous-bois. Son nez, qui dépasse du buisson, un peu moins.',
   pal=dict(fur='#8e6670', clair='#c89a98', creme='#fff0cc', rose='#f0a0a0', iris='#6a3a5a', cheek='#ff9c9c', line='#38202e'),
   chroma=dict(fur='#5a86a8', clair='#9ac0d8', creme='#fffbe0', rose='#ffb0c0', iris='#2f5a9a', cheek='#ffa8b8', line='#1e3450')),
 C(id='virgule', name='Virgule', fn=virgule, biome='forest', rarity='rare', animal='Maki catta', traits=['petit', 'à quatre pattes'], speed=66, food='food_berry',
   text='Sa queue s’enroule toujours du même côté. Quand il passe, les autres marquent une pause.',
   pal=dict(gris='#a4a8bc', blanc='#fbfaf6', noir='#3c3a4c', nuit='#262434', ambre='#ffb428', rose='#e8a0a0', iris='#262434', line='#2a2838'),
   chroma=dict(gris='#e0a080', blanc='#fff8ee', noir='#8a3f4a', nuit='#4a2434', ambre='#6ae0c0', rose='#ffb8b0', iris='#4a2434', line='#4a2430')),
 C(id='lambin', name='Lambin', fn=lambin, biome='beach', rarity='common', animal='Lamantin', traits=['mignon', 'grand', 'bleu'], speed=18, food='food_berry_blue',
   text='Il est parti ce matin pour l’autre bout de la plage. Il y sera bientôt. Demain, au plus tard.',
   pal=dict(peau='#8fa9bc', clair='#d8e4ea', ombre='#6f8aa0', mousse='#8cc088', nez='#5a6a84', iris='#3f5a8a', cheek='#ff9fa4', line='#34465e'),
   chroma=dict(peau='#e8a8a0', clair='#ffe8e0', ombre='#c8807e', mousse='#ffd87a', nez='#a85a62', iris='#8a3f5a', cheek='#ff8a90', line='#6a3440')),
 C(id='rancune', name='Rancune', fn=rancune, biome='beach', rarity='rare', animal='Murène', traits=['violet'], speed=50, food='food_berry_gold',
   text='Un jour, quelqu’un a marché sur sa queue. Elle ne sait plus qui, alors elle soupçonne tout le monde.',
   pal=dict(peau='#74509c', clair='#b48ccc', point='#ffd862', nageoire='#4cc4d4', gueule='#e86a7a', dent='#fffdf4', iris='#ffd23c', line='#261a3c'),
   chroma=dict(peau='#e8b83c', clair='#fff0b0', point='#7a3a2a', nageoire='#f0704a', gueule='#d84a5a', dent='#fffdf4', iris='#3aa0d8', line='#4a2a1c')),
 C(id='bajoue', name='Bajoue', fn=bajoue, biome='mountain', rarity='common', animal='Tamia', traits=['mignon', 'petit', 'à quatre pattes'], speed=60, food='food_berry_gold',
   text='Demande-lui s’il a encore de la place : il hoche la tête, il ne peut plus parler depuis mardi.',
   pal=dict(fur='#dc8c48', creme='#fff0d0', noir='#5c3630', rose='#f4a898', nez='#d8606c', dent='#ffffff', iris='#6a3a28', cheek='#ff948c', line='#44241f'),
   chroma=dict(fur='#9a8ad0', creme='#fbf4ff', noir='#42346e', rose='#f4b0cc', nez='#d8609a', dent='#ffffff', iris='#5a3aa0', cheek='#ffa4c4', line='#2e2450')),
 C(id='trogne', name='Trogne', fn=trogne, biome='mountain', rarity='rare', animal='Mandrill', traits=['costaud', 'à quatre pattes', 'bleu', 'rouge'], speed=46, food='food_berry',
   text='Avec une figure pareille, il n’a jamais eu besoin de se présenter. Il s’assoit et on lui fait de la place.',
   pal=dict(poil='#7a7450', poil2='#5a5640', creme='#e8dcb4', or2='#f0b23c', peau='#5a4654', bleu='#6aa4ec', bleu2='#3f70c8', rouge='#f0443c', dent='#fffdf4', iris='#c8782a', line='#26221e', **{'or': '#ffd46a'}),
   chroma=dict(poil='#5a5f8a', poil2='#40446a', creme='#d4daf4', or2='#e8e8f8', peau='#3a3450', bleu='#5ad8b8', bleu2='#2f9c8a', rouge='#ff9a2c', dent='#fffdf4', iris='#e85a4a', line='#1c1c34', **{'or': '#ffffff'})),
 C(id='igloo', name='Igloo', fn=igloo, biome='snow', rarity='uncommon', animal='Chiot husky', traits=['mignon', 'à quatre pattes', 'bleu', 'blanc'], speed=64, food='food_berry_blue',
   text='Il a creusé un trou dans la neige pour dormir au chaud. Il a surtout creusé, en fait.',
   pal=dict(fur='#6f84a8', blanc='#fbfdff', rose='#f4b4bc', nez='#2e3248', langue='#f4848c', iris='#2f86d0', cheek='#ffaab0', line='#2c3650'),
   chroma=dict(fur='#c87a5a', blanc='#fff8ee', rose='#ffc0b4', nez='#4a2a2c', langue='#f4848c', iris='#2a9c94', cheek='#ffa090', line='#4c2a28')),
 C(id='vapeur', name='Vapeur', fn=vapeur, biome='snow', rarity='uncommon', animal='Macaque des neiges', traits=['costaud', 'à quatre pattes', 'rose'], speed=36, food='food_berry',
   text='Il a trouvé une source chaude en plein hiver. Depuis, il a tout son temps, et le bout du nez tout rouge.',
   pal=dict(poil='#d0bfae', poil2='#b4a08e', givre='#ffffff', peau='#f69a8c', nez='#b8505a', iris='#a85a2a', line='#4c3a3a'),
   chroma=dict(poil='#a8b8dc', poil2='#8a9ac4', givre='#ffffff', peau='#f4a0b8', nez='#a8406a', iris='#4a6ad0', line='#2e3660')),
 C(id='ronron', name='Ronron', fn=ronron, biome='volcano', rarity='common', animal='Lionceau', traits=['mignon', 'petit', 'à quatre pattes'], speed=52, food='food_berry_gold',
   text='Il s’entraîne à rugir derrière un rocher. Pour l’instant, le rocher trouve ça très mignon.',
   pal=dict(fur='#f4bc68', creme='#fff3d4', tache='#dc9a4c', touffe='#a8603c', nez='#c86468', langue='#f4868c', iris='#a8642c', cheek='#ff9a84', line='#5a3224'),
   chroma=dict(fur='#f4eee8', creme='#ffffff', tache='#d4c8d0', touffe='#8a7ac0', nez='#d8849c', langue='#f4869c', iris='#5a7ae0', cheek='#ffb0bc', line='#4c4466')),
 C(id='pagaille', name='Pagaille', fn=pagaille, biome='volcano', rarity='uncommon', animal='Phacochère', traits=['costaud', 'à quatre pattes', 'rouge'], speed=70, food='food_berry',
   text='Il est entré, il a fait demi-tour, il est ressorti. Plus rien n’est à sa place, mais il avait l’air content.',
   pal=dict(peau='#a87a6c', peau2='#8a5e58', crin='#e8683c', crin2='#a83c30', groin='#e0a094', defense='#fff6dc', iris='#e89a2c', line='#3c2224'),
   chroma=dict(peau='#6a7488', peau2='#525a70', crin='#5ad0c0', crin2='#2f8a94', groin='#a0a8c0', defense='#fff6dc', iris='#f0c84a', line='#1e2436')),
 C(id='bille', name='Bille', fn=bille, biome='cave', rarity='common', animal='Cloporte', traits=['mignon', 'petit'], speed=26, food='food_berry_blue',
   text='Au moindre bruit, il se met en boule. Comme le sol est en pente, il découvre souvent de nouveaux endroits.',
   pal=dict(dos='#5a5878', dos2='#6e6c90', bord='#ffb04c', jaune='#ffdf7c', jaune2='#f4a848', bouche='#d85a5a', iris='#5a3a6a', cheek='#ff9470', line='#26243a'),
   chroma=dict(dos='#e88aa4', dos2='#f4a4b8', bord='#8ad8f0', jaune='#f4fbff', jaune2='#7ac0e8', bouche='#d85a7a', iris='#3a6ab0', cheek='#ffa4bc', line='#5a2a44')),
 C(id='hantise', name='Hantise', fn=hantise, biome='cave', rarity='rare', animal='Chouette effraie', traits=['blanc'], speed=58, food='food_berry_gold',
   text='Une forme blanche, au fond, qui penche la tête. On regarde ailleurs une seconde. Elle est plus près.',
   pal=dict(plume='#eab066', plume2='#d89a54', reflet='#fff0d0', blanc='#fffdfa', fume='#a88468', fume2='#8a6a58', bord='#b8763c', bec='#f4b8ac', bec2='#d8a498', iris='#6a5a9a', line='#4a3230'),
   chroma=dict(plume='#7a74a8', plume2='#686294', reflet='#d8d4f4', blanc='#f8f8ff', fume='#4a4674', fume2='#3a3660', bord='#4a3f7a', bec='#e8b0d0', bec2='#b89ac8', iris='#c84a7a', line='#241f42')),
 C(id='rouquin', name='Rouquin', fn=rouquin, biome='forest', rarity='common', animal='Renardeau roux', traits=['mignon', 'petit', 'à quatre pattes', 'rouge'], speed=68, food='food_berry',
   text='S’il manque une chaussette, c’est lui. S’il en manque deux, c’est encore lui, il aime les paires.',
   pal=dict(roux='#f0823e', blanc='#fffaf0', noir='#4a3040', nez='#33222e', iris='#a0502a', cheek='#ff8f80', line='#4c2426'),
   chroma=dict(roux='#8a94b0', blanc='#fbfcff', noir='#343a5a', nez='#232740', iris='#e8a030', cheek='#ffa4b0', line='#2a3050')),
 C(id='ramure', name='Ramure', fn=ramure, biome='forest', rarity='rare', animal='Lucane', traits=['costaud', 'petit', 'brun', 'rouge'], speed=34, food='food_berry_gold',
   text='À l’automne, il brame. On n’entend rien du tout, mais les cerfs lui font de la place, par respect.',
   pal=dict(elytre='#a8443c', noir='#33242e', thorax='#64343e', face='#9a5050', clair='#e8b890', bois='#dc8a54', aile='#f4e0c8', iris='#c8502a', line='#24141e'),
   chroma=dict(elytre='#2f9a8a', noir='#1c2c3a', thorax='#2a5a6a', face='#3f8494', clair='#c8f0dc', bois='#f0c850', aile='#e4f8f4', iris='#c87a1a', line='#10202c')),
 C(id='pantoufle', name='Pantoufle', fn=pantoufle, biome='beach', rarity='uncommon', animal='Lapin de mer', traits=['mignon', 'petit', 'blanc'], speed=16, food='food_berry_blue',
   text='Ce n’est pas un lapin, c’est une limace. Personne n’a eu le cœur de lui annoncer.',
   pal=dict(laine='#fffaf2', ourlet='#ffe4d8', pois='#5a4a62', rosee='#ffb8c0', nez='#e87a8c', iris='#7a4a7a', cheek='#ff9fae', line='#7a5f72'),
   chroma=dict(laine='#ffe89a', ourlet='#fff6d0', pois='#a85a3a', rosee='#ffb060', nez='#d8604a', iris='#8a4a2a', cheek='#ff9a80', line='#7a5030')),
 C(id='rapine', name='Rapine', fn=rapine, biome='beach', rarity='common', animal='Goéland', traits=['blanc'], speed=62, food='food_berry',
   text='Il te regarde manger. Il ne regarde pas toi : il regarde manger. Tiens bien ton goûter.',
   pal=dict(blanc='#ffffff', plume='#a4b2c8', plume2='#92a2ba', reflet='#c4d0e0', fume='#4a5068', fume2='#33384e', bec='#ffc838', rouge='#f0503c', patte='#f4a49c', iris='#f0b020', line='#333a54'),
   chroma=dict(blanc='#fff4e4', plume='#c8806a', plume2='#b46e5c', reflet='#e8b09a', fume='#6a3440', fume2='#4c2430', bec='#5ac8d0', rouge='#f0703c', patte='#f4c47c', iris='#3aa8b8', line='#4a2830')),
 C(id='frange', name='Frange', fn=frange, biome='mountain', rarity='common', animal='Poney shetland', traits=['mignon', 'petit', 'à quatre pattes', 'brun'], speed=54, food='food_berry_gold',
   text='Il n’a jamais vu où il allait. Il y va d’un bon pas, et il est toujours très content d’arriver.',
   pal=dict(robe='#b8744e', creme='#fff0d8', crin='#ffe2a4', crin2='#f0c67c', nez='#5c3a3a', iris='#6a3a28', cheek='#ff9480', line='#46261f'),
   chroma=dict(robe='#5a5a78', creme='#f0f0ff', crin='#e8b8e0', crin2='#cc94c8', nez='#2c2a42', iris='#8a4ab0', cheek='#ffa4c0', line='#1f1d34')),
 C(id='orage', name='Orage', fn=orage, biome='mountain', rarity='uncommon', animal='Salamandre tachetée', traits=['petit', 'à quatre pattes'], speed=30, food='food_berry_blue',
   text='Dès la première goutte, elle sort se promener. Au premier éclair, elle dit merci.',
   pal=dict(noir='#4a4664', jaune='#ffd43c', gris='#7a7698', langue='#f08a94', iris='#5a3a7a', line='#1c1a2c'),
   chroma=dict(noir='#f4f0fa', jaune='#f0604a', gris='#d0c8dc', langue='#f08a94', iris='#a83a3a', line='#5a4a6a')),
 C(id='duvet', name='Duvet', fn=duvet, biome='snow', rarity='common', animal='Poussin manchot', traits=['mignon', 'petit', 'blanc'], speed=24, food='food_berry_blue',
   text='Il attend le retour de ses parents, bien droit sur la banquise. Il salue tout ce qui passe, au cas où.',
   pal=dict(gris='#b4bccc', gris2='#98a2b8', clair='#e4e8f0', noir='#3c3e54', blanc='#ffffff', pied='#5a5c74', iris='#4a4a7a', cheek='#ffa8b0', line='#34384e'),
   chroma=dict(gris='#e8c4a0', gris2='#d4a884', clair='#fff0dc', noir='#6a4048', blanc='#fffaf2', pied='#a8685a', iris='#8a4a3a', cheek='#ff9c94', line='#4c2c30')),
 C(id='paillasson', name='Paillasson', fn=paillasson, biome='snow', rarity='uncommon', animal='Bœuf musqué', traits=['grand', 'costaud', 'à quatre pattes', 'brun'], speed=26, food='food_berry',
   text='Il s’installe devant la porte et n’en bouge plus. Les gens s’essuient les pieds. Il laisse faire, ça chatouille.',
   pal=dict(poil='#7a5648', poil2='#6a483e', poil3='#8e6854', selle='#c8a884', face='#a07c68', mufle='#d8c0a4', corne='#f0e0c0', nez='#3e2c30', iris='#c8782a', line='#2c1c20'),
   chroma=dict(poil='#e4e0ec', poil2='#ccc8dc', poil3='#f4f2fa', selle='#a8b4d8', face='#b4acc8', mufle='#f4ecf4', corne='#8a94b8', nez='#4a4a68', iris='#4a7ad0', line='#4a4a68')),
 C(id='pioupiou', name='Pioupiou', fn=pioupiou, biome='volcano', rarity='common', animal='Poussin', traits=['mignon', 'petit'], speed=36, food='food_berry_gold',
   text='Il a une question. Puis une autre. Puis une remarque sur ta réponse. Il est six heures du matin.',
   pal=dict(jaune='#ffe37c', peche='#ffb768', bec='#f4843c', bec2='#d8603a', iris='#8a4a2a', cheek='#ff8a74', line='#7a4a2a'),
   chroma=dict(jaune='#ffd0dc', peche='#f49ab8', bec='#e8a03c', bec2='#c87a34', iris='#a83a6a', cheek='#ff7a9a', line='#7a3a54')),
 C(id='patchwork', name='Patchwork', fn=patchwork, biome='volcano', rarity='uncommon', animal='Lycaon', traits=['à quatre pattes', 'brun'], speed=78, food='food_berry',
   text='On dirait qu’il a été cousu avec trois autres chiens. Il a gardé l’énergie des trois.',
   pal=dict(fauve='#dc9a54', noir='#483a44', blanc='#fff4e0', rose='#b0808a', nez='#28202c', langue='#f4848c', iris='#8a4a2a', cheek='#ff9078', line='#2a1e28'),
   chroma=dict(fauve='#7aa0c8', noir='#3a3a68', blanc='#f0f6ff', rose='#a898d0', nez='#1e1e38', langue='#f484a8', iris='#e8a83a', cheek='#ffa0b8', line='#1e2044')),
 C(id='berceuse', name='Berceuse', fn=berceuse, biome='cave', rarity='common', animal='Grillon', traits=['mignon', 'petit', 'violet'], speed=48, food='food_berry_blue',
   text='Il ne connaît qu’une chanson, avec une seule note. Mais il la joue si bien que tout le monde s’endort.',
   pal=dict(corps='#8a6aa4', ombre='#5c4478', clair='#f0d8e4', aile='#f4d49a', nervure='#d8a868', nez='#a84a6a', iris='#5a3a8a', cheek='#ff9cb0', line='#2e2040'),
   chroma=dict(corps='#6ab07a', ombre='#3f7a5a', clair='#ecf8d4', aile='#d4f0f4', nervure='#8ac8d4', nez='#a8584a', iris='#2f6a4a', cheek='#ffb094', line='#1e3c30')),
 C(id='relique', name='Relique', fn=relique, biome='cave', rarity='rare', animal='Tigre à dents de sabre', traits=['grand', 'costaud', 'à quatre pattes'], speed=60, food='food_berry_gold',
   text='Son portrait est peint au fond de la grotte depuis douze mille ans. Il trouve qu’il n’a pas changé.',
   pal=dict(fur='#e4b480', ocre='#b4643e', creme='#fff0d8', sabre='#fffdf0', nez='#7a3c3c', gueule='#c84a54', iris='#ffb82c', line='#3e221e'),
   chroma=dict(fur='#8a9aa8', ocre='#4a5a78', creme='#f0f4f8', sabre='#fff8dc', nez='#3a4058', gueule='#c84a6a', iris='#5af0d0', line='#1e2838')),
]

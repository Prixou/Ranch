"""Petit moteur de sprites : un animal est un assemblage de volumes 3D simples,
photographie dans 8 directions puis converti en pixel art (tons limites, contour)."""
import numpy as np, colorsys, math

PITCH = math.radians(32)
CP, SP = math.cos(PITCH), math.sin(PITCH)
LIGHT = np.array([-0.42, 0.74, 0.52]); LIGHT /= np.linalg.norm(LIGHT)
SS = 4


def hx(h):
    h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))


def ramp(h):
    """highlight, base, ombre, ombre profonde, contour ; les ombres glissent vers le violet."""
    r, g, b = [v/255 for v in hx(h)]
    H, L, S = colorsys.rgb_to_hls(r, g, b)
    def mk(dl, ds, toward, amt):
        d = ((toward - H + .5) % 1) - .5
        hh = (H + d*amt) % 1
        rr = colorsys.hls_to_rgb(hh, min(.985, max(.03, L*dl if dl < 1 else L+(1-L)*(dl-1))), min(1, S*ds))
        return tuple(int(round(v*255)) for v in rr)
    pale = L > .78
    warm = H < .2 or H > .9
    light = mk(1.42, 1.05, .14, .10)
    sh = mk(.84 if pale else .82, .42 if pale else .82, .74, .04 if warm else .09)
    dp = mk(.70 if pale else .64, .34 if pale else .74, .74, .07 if warm else .16)
    line = mk(.30 if pale else .27 if L > .35 else .40, .30 if pale else .70, .74, .12 if warm else .25)
    return [light, hx(h), sh, dp, line]


def rot(axis, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    if axis == 'f': m = [[1,0,0],[0,c,-s],[0,s,c]]          # roulis
    elif axis == 's': m = [[c,0,-s],[0,1,0],[s,0,c]]        # tangage (positif : vers le haut)
    else: m = [[c,-s,0],[s,c,0],[0,0,1]]                    # lacet
    return np.array(m, float)


class Model:
    """Repere animal : f (avant), s (cote), u (haut)."""
    detail = 1
    soft = False
    def __init__(self): self.pr = []; self.st = [np.eye(4)]; self.decals = []; self.n = 0; self.name = None
    @property
    def T(self): return self.st[-1]
    def push(self, pos=(0,0,0), *rots, scale=None):
        M = np.eye(4); R = np.eye(3)
        for ax, d in rots: R = R @ rot(ax, d)
        if scale is not None: R = R @ np.diag(scale)
        M[:3,:3] = R; M[:3,3] = pos; self.st.append(self.T @ M); return self
    def __enter__(self): return self
    def __exit__(self, *a): self.st.pop()
    def _add(self, kind, M, mat, part, pat, extra=None):
        self.pr.append((kind, M, mat, part, pat, extra))
    def ell(self, c, r, mat, part, *rots, pat=None):
        if np.isscalar(r): r = (r, r, r)
        R = np.eye(3)
        for ax, d in rots: R = R @ rot(ax, d)
        M = np.eye(4); M[:3,:3] = R @ np.diag(r); M[:3,3] = c
        W = self.T @ M; self._add('e', W, mat, part, pat); return W
    def taper(self, p0, p1, r0, r1, mat, part, n=7, bend=(0,0,0), mats=None, pat=None):
        p0, p1, bend = map(lambda v: np.array(v, float), (p0, p1, bend))
        n = n*self.detail
        for i in range(n):
            t = i/(n-1); p = p0 + (p1-p0)*t + bend*(4*t*(1-t))
            m = mats(t) if mats else mat
            self.ell(p, max(.35, r0+(r1-r0)*t), m, part, pat=pat)
    def convex(self, c, size, planes, mat, part, *rots, pat=None):
        """polyedre : liste (normale, h) dans le repere centre, coordonnees divisees par size."""
        R = np.eye(3)
        for ax, d in rots: R = R @ rot(ax, d)
        M = np.eye(4); M[:3,:3] = R @ np.diag(size); M[:3,3] = c
        self._add('c', self.T @ M, mat, part, pat, planes)
    def tri(self, p0, p1, p2, th, mat, part, pat=None):
        """plaque triangulaire mince : ailes membraneuses, palmes, lames."""
        p0, p1, p2 = (np.array(v, float) for v in (p0, p1, p2)); a, b = p1-p0, p2-p0; n = np.cross(a, b); n /= np.linalg.norm(n)+1e-9
        M = np.eye(4); M[:3,:3] = np.stack([a, b, n*th], 1); M[:3,3] = p0
        self._add('c', self.T @ M, mat, part, pat, [((-1,0,0),.02), ((0,-1,0),.02), ((1,1,0),1.02), ((0,0,1),1), ((0,0,-1),1)])
    def decal(self, W, d, kind, col=None, part='head', min_face=.12):
        """petit motif colle sur l'ellipsoide W, dans la direction locale d."""
        self.decals.append((W, np.array(d, float)/np.linalg.norm(d), kind, col, part, min_face))


BOX = [((1,0,0),1),((-1,0,0),1),((0,1,0),1),((0,-1,0),1),((0,0,1),1),((0,0,-1),1)]


def view_matrix(direction):
    a = direction*math.pi/4
    f = np.array([math.sin(a), -math.cos(a), 0]); s = np.array([math.cos(a), math.sin(a), 0]); u = np.array([0,0,1.])
    W = np.stack([f, s, u], 1)                       # animal -> monde (X droite, Y fond, Z haut)
    V = np.array([[1,0,0],[0,SP,CP],[0,-CP,SP]])     # monde -> vue (x droite, y haut, z vers la camera)
    return V @ W


def render(model, direction, pal, size=(96, 96), origin=(48, 72), k=1.0, zoff=0):
    """-> image RGBA. origin : pixel du point au sol. k : zoom. zoff : hauteur du saut."""
    w, h = size; W, H = w*SS, h*SS
    xs = ((np.arange(W)+.5)/SS - origin[0])/k; ys = (origin[1] - (np.arange(H)+.5)/SS)/k - zoff*CP
    X, Y = np.meshgrid(xs, ys)
    Vm = np.eye(4); Vm[:3,:3] = view_matrix(direction)
    depth = np.full((H, W), -1e9); mat = np.full((H, W), -1, int); prt = np.full((H, W), -1, int); lum = np.zeros((H, W))
    mats = list(pal); mi = {m: i for i, m in enumerate(mats)}; parts = {}
    for kind, M, m, part, pat, extra in model.pr:
        pi = parts.setdefault(part, len(parts))
        A = Vm @ M; C = A[:3,3]; B = A[:3,:3]
        ext = np.sqrt((B**2).sum(1)) if kind == 'e' else np.abs(B).sum(1)*1.75
        x0 = np.searchsorted(xs, C[0]-ext[0]-.3); x1 = np.searchsorted(xs, C[0]+ext[0]+.3)
        y0 = np.searchsorted(-ys, -(C[1]+ext[1]+.3)); y1 = np.searchsorted(-ys, -(C[1]-ext[1]-.3))
        if x0 >= x1 or y0 >= y1: continue
        sl = (slice(y0, y1), slice(x0, x1))
        try: Bi = np.linalg.inv(B)
        except np.linalg.LinAlgError: continue
        dx = X[sl]-C[0]; dy = Y[sl]-C[1]
        q0 = np.stack([Bi[i,0]*dx+Bi[i,1]*dy for i in range(3)], -1); d = Bi[:,2]
        if kind == 'e':
            a = d@d; b = q0@d; c = (q0**2).sum(-1)-1; D = b*b-a*c
            hit = D >= 0; t = np.where(hit, (-b+np.sqrt(np.maximum(D, 0)))/a, -1e9)
            q = q0 + t[...,None]*d; nl = q
        else:
            tn = np.full(dx.shape, -1e9); tf = np.full(dx.shape, 1e9); nl = np.zeros(q0.shape)
            for nrm, hh in extra:
                nrm = np.array(nrm, float); dn = nrm@d; e = hh - q0@nrm
                if abs(dn) < 1e-9: tf = np.where(e < 0, -1e9, tf); continue
                tt = e/dn
                if dn > 0:
                    up = tt < tf; tf = np.where(up, tt, tf); nl = np.where(up[...,None], nrm, nl)
                else: tn = np.maximum(tn, tt)
            hit = tf > tn; t = np.where(hit, tf, -1e9); q = q0 + np.where(hit, t, 0)[...,None]*d
        N = nl @ Bi; N /= np.linalg.norm(N, axis=-1, keepdims=True)+1e-9
        t = np.where(hit, t + C[2], -1e9); win = hit & (t > depth[sl])
        if not win.any(): continue
        mm = np.full(dx.shape, mi[m])
        if pat is not None:
            for cond, name in pat(q[...,0], q[...,1], q[...,2]): mm = np.where(cond, mi[name], mm)
        depth[sl] = np.where(win, t, depth[sl]); mat[sl] = np.where(win, mm, mat[sl])
        prt[sl] = np.where(win, pi, prt[sl]); lum[sl] = np.where(win, N@LIGHT, lum[sl])
    # reduction : couleur majoritaire par pixel
    def blk(a): return a.reshape(h, SS, w, SS).transpose(0, 2, 1, 3).reshape(h, w, SS*SS)
    bm, bp, bl, bd = blk(mat), blk(prt), blk(lum), blk(depth)
    cov = (bm >= 0).sum(-1); solid = cov >= SS*SS*.45
    key = bm*64 + bp; ks = np.unique(key[bm >= 0]); best = np.zeros((h, w), int)-1; bc = np.zeros((h, w), int)
    for kk in ks:
        cnt = ((key == kk) & (bm >= 0)).sum(-1); up = cnt > bc; best = np.where(up, kk, best); bc = np.where(up, cnt, bc)
    same = (key == best[...,None]) & (bm >= 0); cn = np.maximum(same.sum(-1), 1)
    L = (bl*same).sum(-1)/cn; Dp = np.where(solid, (np.where(same, bd, 0)).sum(-1)/cn, -1e9)
    M = np.where(solid, best//64, -1); P = np.where(solid, best % 64, -1)
    soft = getattr(model, 'soft', False)
    tone = np.where(L > (.93 if soft else .90), 0, np.where(L > (-.02 if soft else .22), 1, np.where(L > (-.55 if soft else -.22), 2, 3)))
    # traits interieurs : la piece qui passe derriere fonce le long du bord
    thr = 1.5
    for dy, dx in ((0,1),(0,-1),(1,0),(-1,0)):
        nP = np.roll(P, (dy,dx), (0,1)); nD = np.roll(Dp, (dy,dx), (0,1))
        e = solid & (nP >= 0) & (nP != P) & (nD > Dp+thr)
        tone = np.where(e, np.maximum(tone, np.where((nD > Dp+3.2) & (not soft), 3, 2)), tone)
    ramps = np.array([ramp(pal[m]) for m in mats])
    out = np.zeros((h, w, 4), np.uint8)
    out[solid, :3] = ramps[M[solid], tone[solid]]; out[solid, 3] = 255
    # contour exterieur
    ol = np.zeros((h, w), bool); om = np.zeros((h, w), int)
    for dy, dx in ((-1,0),(0,1),(0,-1),(1,0)):
        nM = np.roll(M, (dy,dx), (0,1)); e = (~solid) & (nM >= 0)
        om = np.where(e, nM, om); ol |= e
    out[ol, :3] = (ramps[om[ol], 4]*.72+ramps[om[ol], 3]*.28).astype(int) if soft else ramps[om[ol], 4]; out[ol, 3] = 255
    # details poses au pixel : yeux, museau, joues
    pv = {v: kk for kk, v in parts.items()}
    for Wm, dv, kind, col, part, mf in model.decals:
        A = Vm @ Wm; p = A[:3,:3]@dv + A[:3,3]; n = np.linalg.inv(A[:3,:3]).T@dv; n /= np.linalg.norm(n)
        if n[2] < mf: continue
        px = origin[0]+p[0]*k; py = origin[1]-(p[1]+zoff*CP)*k
        stamp(out, px, py, n, kind, col, k, pal, p[2], Dp, parts.get(part, -1), P, 1 if p[0] >= A[0,3] else -1)
    return out


DARK = (30, 24, 40); WHITE = (255, 255, 255)


def stamp(out, px, py, n, kind, col, k, pal, z, Dp, pi, P, outer=1):
    h, w = out.shape[:2]
    def put(x, y, c, a=1.0):
        x, y = int(x), int(y)
        if 0 <= x < w and 0 <= y < h and out[y, x, 3] and P[y, x] >= 0 and Dp[y, x] < z+1.6:
            out[y, x, :3] = c
    face = n[2]; side = 1 if n[0] > 0 else -1
    c = hx(pal[col]) if col in pal else (hx(col) if col else DARK)
    if k < 1.5:
        ix, iy = math.floor(px), math.floor(py)
        if kind in ('eye', 'eyeS', 'eyeB'):
            tall = 2 if kind == 'eyeS' else 3
            wide = 2 if face > .5 and kind != 'eyeS' else 1
            x0 = math.floor(px-(wide-1)/2+1e-6) if wide == 2 else ix
            y0 = math.floor(py-tall/2+.5)
            for yy in range(tall):
                for xx in range(wide): put(x0+xx, y0+yy, DARK)
            put(x0, y0, WHITE)
            if col and wide == 2 and tall == 3: put(x0+1, y0+2, c)
        elif kind == 'eyeK':                          # grand oeil rond et doux : 3 x 4, reflet en haut, couleur en bas
            wide = 3 if face > .50 else 2; x0 = math.floor(px-wide/2+.5); y0 = math.floor(py-2+.5)
            for yy in range(4):
                for xx in range(wide):
                    if wide == 3 and yy == 3 and xx in (0, 2): continue
                    if wide == 3 and yy == 0 and xx == (2 if outer > 0 else 0): continue
                    if wide == 2 and yy in (0, 3) and xx == (1 if outer > 0 else 0): continue
                    put(x0+xx, y0+yy, DARK)
            put(x0+(0 if wide == 3 else (0 if outer > 0 else 1)), y0+1, WHITE); put(x0+1 if wide == 3 else x0+(0 if outer > 0 else 1), y0+3, c)
            if wide == 3: put(x0+1, y0+2, tuple(int(p*.45+q*.55) for p, q in zip(c, DARK)))
        elif kind == 'dodo':                          # paupiere fermee, en sourire
            wide = 3 if face > .45 else 2; x0 = math.floor(px-wide/2+.5)
            for xx in range(wide): put(x0+xx, iy+(1 if (xx == 1 if wide == 3 else xx == (0 if outer > 0 else 1)) else 0), DARK)
        elif kind == 'blush':
            wide = 3 if face > .55 else 2; x0 = math.floor(px-wide/2+.5)
            for yy in range(2):
                for xx in range(wide):
                    X, Y = int(x0+xx), int(iy+yy)
                    if 0 <= X < w and 0 <= Y < h and out[Y, X, 3] and (yy == 0 or wide == 2 or xx == 1): q = out[Y, X, :3].astype(float); put(X, Y, tuple(int(a*.35+b*.65) for a, b in zip(q, c)))
        elif kind == 'eyeG':                          # tres grand oeil brillant
            wide = 3 if face > .55 else 2; x0 = math.floor(px-wide/2+.5); y0 = iy-1
            for yy in range(4):
                for xx in range(wide):
                    if not (wide == 3 and yy in (0, 3) and xx == (2 if outer > 0 else 0)): put(x0+xx, y0+yy, DARK)
            put(x0+(0 if outer > 0 or wide == 2 else 1), y0+(1 if wide == 2 else 0), WHITE); put(x0+1, y0+3 if wide == 3 else y0+2, c)
        elif kind == 'fierce':                       # sourcil incline, iris vif
            y0 = iy
            if face > .42:
                put(ix+outer, y0-1, DARK); put(ix, y0-1, DARK); put(ix+outer, y0, c); put(ix, y0, DARK); put(ix-outer, y0, DARK)
            else: put(ix, y0-1, DARK); put(ix, y0, c)
        elif kind == 'milk':                          # oeil aveugle, voile clair et bord sombre
            wide = 2 if face > .45 else 1; x0 = math.floor(px-(wide-1)/2+1e-6) if wide == 2 else ix
            for xx in range(wide): put(x0+xx, iy-1, DARK); put(x0+xx, iy, c); put(x0+xx, iy+1, c)
            put(x0+wide if outer > 0 else x0-1, iy, DARK); put(x0, iy, WHITE)
        elif kind == 'glow':
            put(ix, iy, WHITE); put(ix, iy-1, c); put(ix+outer, iy, c)
            if face > .5: put(ix+outer, iy-1, DARK); put(ix-outer, iy, DARK)
        elif kind == 'closed':
            wide = 3 if face > .5 else 2; x0 = math.floor(px-wide/2+.5)
            for xx in range(wide): put(x0+xx, iy+1, DARK)
        elif kind == 'happy':
            wide = 3 if face > .45 else 2; x0 = math.floor(px-wide/2+.5)
            for xx in range(wide): put(x0+xx, iy + (0 if (wide == 3 and xx == 1) or (wide == 2 and xx == (0 if side < 0 else 1)) else 1), DARK)
        elif kind == 'dot': put(ix, iy, c)
        elif kind == 'dot2':
            x0 = math.floor(px-.5)
            for xx in range(2 if face > .45 else 1): put(x0+xx, iy, c)
        elif kind == 'nose':
            x0 = math.floor(px-.5)
            for xx in range(2 if face > .55 else 1): put(x0+xx, iy, c)
        return
    # grand portrait : memes details, dessines en forme
    def oval(cx, cy, rx, ry, colr, cond=None):
        for y in range(int(cy-ry-1), int(cy+ry+2)):
            for x in range(int(cx-rx-1), int(cx+rx+2)):
                if ((x+.5-cx)/rx)**2+((y+.5-cy)/ry)**2 <= 1 and (cond is None or cond(x, y)): put(x, y, colr)
    sq = max(.5, min(1, face*1.15))
    if kind == 'eyeK':
        oval(px, py, 1.75*k*sq, 2.05*k, DARK); oval(px, py+.95*k, 1.2*k*sq, .85*k, c); oval(px-.55*k*sq, py-.75*k, .72*k, .78*k, WHITE); oval(px+.6*k*sq, py+.55*k, .34*k, .34*k, WHITE)
    elif kind == 'dodo':
        oval(px, py, 1.6*k*sq, 1.1*k, DARK, lambda x, y: ((x+.5-px)/(1.6*k*sq))**2+((y+.5-py+1.1)/(1.1*k))**2 > .75 and y > py-.2)
    elif kind == 'blush':
        oval(px, py, 1.7*k*sq, 1.0*k, c)
    elif kind == 'eyeG':
        oval(px, py, 1.95*k*sq, 2.1*k, DARK); oval(px, py+.95*k, 1.35*k*sq, .75*k, c); oval(px-.6*k*sq, py-.7*k, .75*k, .75*k, WHITE); oval(px+.7*k*sq, py+.5*k, .3*k, .3*k, WHITE)
    if kind in ('eye', 'eyeS', 'eyeB'):
        rx, ry = (1.22*k*sq, 1.72*k) if kind != 'eyeS' else (.8*k*sq, 1.15*k)
        oval(px, py, rx, ry, DARK)
        if col: oval(px, py+ry*.45, rx*.66, ry*.42, c)
        oval(px-rx*.22, py-ry*.42, max(.9, rx*.42), max(1, ry*.32), WHITE)
    elif kind == 'fierce':
        rx, ry = 1.5*k*sq, 1.25*k
        cut = lambda x, y: (y+.5-py) > -.42*k + (px-(x+.5))*outer*.55
        oval(px, py, rx*1.25, ry*1.3, DARK, lambda x, y: (y+.5-py) > -.95*k + (px-(x+.5))*outer*.55)
        oval(px, py, rx, ry, c, cut); oval(px-outer*.2*k, py+.1*k, .5*k*sq, .8*k, DARK, cut); oval(px+outer*.35*k*sq, py-.05*k, .28*k, .28*k, WHITE)
    elif kind == 'milk':
        oval(px, py, 1.5*k*sq, 1.6*k, DARK); oval(px, py+.12*k, 1.15*k*sq, 1.25*k, c); oval(px-.35*k*sq, py-.35*k, .4*k, .4*k, WHITE)
    elif kind == 'glow':
        oval(px, py, 1.55*k*sq, 1.15*k, DARK); oval(px, py, 1.2*k*sq, .8*k, c); oval(px, py, .6*k*sq, .42*k, WHITE)
    elif kind == 'closed': oval(px, py, 1.4*k*sq, .45*k, DARK)
    elif kind == 'happy':
        oval(px, py, 1.4*k*sq, 1.0*k, DARK, lambda x, y: ((x+.5-px)/(1.4*k*sq))**2+((y+.5-py-1.1)/(1.0*k))**2 > .75 and y < py+.4)
    elif kind == 'dot': oval(px, py, .62*k*sq, .55*k, c)
    elif kind == 'dot2': oval(px, py, 1.15*k*sq, .62*k, c)
    elif kind == 'nose': oval(px, py, .95*k*sq, .62*k, c)

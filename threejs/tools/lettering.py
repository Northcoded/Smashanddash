"""Bakes the outlines of just the letters the signs use into lettering.js.
Fonts are the latin 400/700 .woff2 files from the @fontsource npm packages, all SIL Open Font Licence.
  python3 lettering.py FOLDER_OF_UNPACKED_PACKAGES ../block/lettering.js"""
import glob, json, sys
from fontTools.ttLib import TTFont
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.basePen import BasePen

USE = {
    # Whole alphabets for the three that do the big signs over the robbery shops
    'lobster': ('lobster-latin-400', "Sal’s PizzaTaqueriaBarber"), 'bungee': ('bungee-latin-400', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789'),
    'monoton': ('monoton-latin-400', 'ARCADE'), 'limelight': ('limelight-latin-400', 'ABCDEFGHIJKLMNOPQRSTUVWXYZarbou Savings'), 'yellowtail': ('yellowtail-latin-400', 'Diner'),
    'slab': ('alfa-slab-one-latin-400', 'PAWNGROCERY'), 'bevan': ('bevan-latin-400', 'Koval Hardware'), 'anton': ('anton-latin-400', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ '),
    'oswald': ('oswald-latin-700', 'Tyres & ExhaustsABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789&.'),
}

class Pen(BasePen):
    def __init__(self, gs): super().__init__(gs); self.o = []
    def _moveTo(self, p): self.o += ['m', *map(round, p)]
    def _lineTo(self, p): self.o += ['l', *map(round, p)]
    def _qCurveToOne(self, c, p): self.o += ['q', *map(round, p), *map(round, c)]
    def _closePath(self): pass

out = {}
for name, (file, text) in USE.items():
    f = TTFont(glob.glob(f'{sys.argv[1]}/**/{file}-normal.woff2', recursive=True)[0]); gs, cmap = f.getGlyphSet(), f.getBestCmap(); glyphs = {}
    for ch in sorted(set(text)):
        pen = Pen(gs); gs[cmap[ord(ch)]].draw(Cu2QuPen(pen, 1.0, reverse_direction=False)); glyphs[ch] = {'ha': round(gs[cmap[ord(ch)]].width), 'o': ' '.join(map(str, pen.o))}
    em = f['head'].unitsPerEm; out[name] = {'resolution': em, 'familyName': name, 'boundingBox': {'yMin': 0, 'yMax': em}, 'underlineThickness': 0, 'glyphs': glyphs}
open(sys.argv[2], 'w').write('// Made by tools/lettering.py. Outlines of the letters on the signs, from open fonts (see CREDITS.md)\nexport default ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')

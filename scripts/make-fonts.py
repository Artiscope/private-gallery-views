"""Makes the site's fonts from Google Fonts' open-source files.

    git clone --depth 1 --filter=blob:none --sparse https://github.com/google/fonts /tmp/gf
    (cd /tmp/gf && git sparse-checkout set ofl/newsreader ofl/hankengrotesk)
    python3 scripts/make-fonts.py /tmp/gf/ofl

Trims each variable font to Latin and Latin Extended characters and the
weights the site uses, and writes woff files to public/fonts, with their
licences (SIL Open Font Licence). Needs Python 3 with fontTools.
"""
import os
import shutil
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/gf/ofl'
OUT = 'public/fonts'
UNICODES = list(range(0x20, 0x250)) + list(range(0x2000, 0x2070)) + [0x20AC, 0x2122, 0x2212, 0x2215, 0xFB01, 0xFB02]
JOBS = [
    ('newsreader/Newsreader[opsz,wght].ttf', 'newsreader.woff', {'wght': (400, 500)}),
    ('newsreader/Newsreader-Italic[opsz,wght].ttf', 'newsreader-italic.woff', {'wght': (400, 500)}),
    ('hankengrotesk/HankenGrotesk[wght].ttf', 'hanken-grotesk.woff', {'wght': (400, 600)}),
]

for path, out, limits in JOBS:
    font = TTFont(os.path.join(SRC, path), lazy=False)
    options = subset.Options()
    options.flavor = 'woff'
    options.layout_features = ['*']
    options.name_IDs = ['*']
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=UNICODES)
    subsetter.subset(font)
    font = instancer.instantiateVariableFont(font, limits)
    font.flavor = 'woff'
    font.save(os.path.join(OUT, out))
    print(out, os.path.getsize(os.path.join(OUT, out)))

shutil.copy(os.path.join(SRC, 'newsreader/OFL.txt'), os.path.join(OUT, 'newsreader-LICENSE.txt'))
shutil.copy(os.path.join(SRC, 'hankengrotesk/OFL.txt'), os.path.join(OUT, 'hanken-grotesk-LICENSE.txt'))

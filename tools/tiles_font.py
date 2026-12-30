#!/usr/bin/env python3
"""Original monochrome 2x4 tile font; generated, not a third-party font."""
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from pathlib import Path
names=['.notdef']+[f'tile{i:03}' for i in range(256)]
fb=FontBuilder(1024,isTTF=True)
fb.setupGlyphOrder(names)
fb.setupCharacterMap({0xE100+i:names[i+1] for i in range(256)})
glyphs={}
for i,name in enumerate(names):
    pen=TTGlyphPen(None)
    bits=max(0,i-1)
    for y in range(4):
        for x in range(2):
            if bits & (1<<(y*2+x)):
                l=x*256; b=(3-y)*256
                pen.moveTo((l,b)); pen.lineTo((l,b+256))
                pen.lineTo((l+256,b+256)); pen.lineTo((l+256,b))
                pen.closePath()
    glyphs[name]=pen.glyph()
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({n:(512,0 if not glyphs[n].numberOfContours else glyphs[n].xMin) for n in names})
fb.setupHorizontalHeader(ascent=1024,descent=0,lineGap=0)
fb.setupNameTable({'familyName':'Watchcraft Tiles','styleName':'Regular','uniqueFontIdentifier':'WatchcraftTiles1','fullName':'Watchcraft Tiles','psName':'WatchcraftTiles'})
fb.setupOS2(sTypoAscender=1024,sTypoDescender=0,sTypoLineGap=0,usWinAscent=1024,usWinDescent=0,fsSelection=128)
fb.setupPost()
out=Path('watch/src/common/tiles.ttf');out.parent.mkdir(parents=True,exist_ok=True)
fb.save(out)

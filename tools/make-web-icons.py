#!/usr/bin/env python3
"""표지 뮤즈(icon.svg/maskable.svg/cover.svg 내장 JPG) → PNG 아이콘·mipmap·커버 JPG 통일.
사용: python3 tools/make-web-icons.py && python3 tools/make-android-icons.py"""
import base64, os, re
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def embedded(rel):
    s = open(os.path.join(ROOT, rel), encoding='utf-8').read()
    m = re.search(r'data:image/jpeg;base64,([^"]+)', s)
    assert m, rel
    import io
    return Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert('RGB')
icon = embedded('assets/icons/icon.svg')
mask = embedded('assets/icons/maskable.svg')
cover = embedded('assets/cover/pot-game-cover.svg')
for name, size in [('icon-512.png',512),('icon-192.png',192),('apple-180.png',180)]:
    icon.resize((size,size), Image.LANCZOS).save(os.path.join(ROOT,'assets/icons',name),'PNG',optimize=True)
mask.resize((512,512), Image.LANCZOS).save(os.path.join(ROOT,'assets/icons/maskable-512.png'),'PNG',optimize=True)
cover.resize((864,1152), Image.LANCZOS).save(os.path.join(ROOT,'assets/cover/pot-game-cover.jpg'),'JPEG',quality=88)
cover.save(os.path.join(ROOT,'assets/cover/cover.png'),'PNG',optimize=True)
print('ok icons+cover')

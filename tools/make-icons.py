#!/usr/bin/env python3
"""Regenerate the iOS icon sizes from assets/icon-1024.png.

    python3 tools/make-icons.py [path/to/source.png]
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
src_path = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'assets' / 'icon-1024.png'
src = Image.open(src_path).convert('RGB')
if src.size != (1024, 1024):
    src = src.resize((1024, 1024), Image.LANCZOS)
src.save(ROOT / 'assets' / 'icon-1024.png', optimize=True)
src.save(ROOT / 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', optimize=True)
(ROOT / 'assets' / 'icons').mkdir(parents=True, exist_ok=True)
for size in [20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024]:
    src.resize((size, size), Image.LANCZOS).save(ROOT / 'assets' / 'icons' / f'icon-{size}.png', optimize=True)
# Web / PWA icons (manifest.webmanifest, <header> brand mark)
(ROOT / 'assets' / 'brand').mkdir(parents=True, exist_ok=True)
for size in [512, 256]:
    src.resize((size, size), Image.LANCZOS).save(ROOT / 'assets' / 'brand' / f'icon-{size}.png', optimize=True)
print('icons regenerated from', src_path)

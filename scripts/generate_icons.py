#!/usr/bin/env python3
"""Generate launcher icons from the supplied Travex icon (requires ImageMagick)."""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'public/img/brand/app-icon-source.jpg'
BACKGROUND = '#001149'


def render(output, size, maskable=False):
    inner = round(size * .70) if maskable else size
    args = ['convert', str(SOURCE), '-resize', f'{inner}x{inner}']
    if maskable:
        args += ['-gravity', 'center', '-background', BACKGROUND, '-extent', f'{size}x{size}']
    args += ['-background', BACKGROUND, '-alpha', 'remove', '-alpha', 'off', str(output)]
    subprocess.run(args, check=True)


def main():
    for density, size in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
        folder = ROOT / 'android/app/src/main/res' / f'mipmap-{density}'
        for name in ('ic_launcher.png', 'ic_launcher_round.png'):
            render(folder / name, size)
        render(folder / 'ic_launcher_foreground.png', size * 9 // 4, maskable=True)
    for size in (192, 512):
        render(ROOT / f'public/img/icon-{size}.png', size)
        render(ROOT / f'public/img/icon-maskable-{size}.png', size, maskable=True)
    render(ROOT / 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 1024)


if __name__ == '__main__':
    main()

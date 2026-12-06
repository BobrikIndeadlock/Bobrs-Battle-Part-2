"""Package the offline game with exportable, byte-identical roster art."""

import base64
import json
import re
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1] / 'src'
CATALOG = 'code/js/balanced-draft.js'
FINALE = 'code/js/ultimate-vs.js'
FINAL_FRAME = 'media/ultimate-vs/finale.webp'


def build(output):
    catalog = (ROOT / CATALOG).read_text(encoding='utf-8')
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    paths = set()
    for table in ('captains', 'players'):
        roster = re.search(rf'const {table} = (\[[^\n]+\]);', catalog)
        cards = json.loads(roster[1])
        for card in cards:
            image = card['image']
            paths.add(image)
            media_type = 'image/png' if image.endswith('.png') else 'image/jpeg'
            payload = base64.b64encode((ROOT / image).read_bytes()).decode('ascii')
            card['image'] = f'data:{media_type};base64,{payload}'
            html = html.replace(f'src="{image}"', f'data-roster-card="{card["id"]}"')
        catalog = catalog[:roster.start(1)] + json.dumps(cards, ensure_ascii=False) + catalog[roster.end(1):]

    catalog += """
document.addEventListener('DOMContentLoaded', () => {
  const roster = [...BobrsBalance.originalCaptains, ...BobrsBalance.players];
  for (const image of document.querySelectorAll('img[data-roster-card]')) {
    image.src = roster.find(card => card.id === image.dataset.rosterCard).image;
  }
}, {once: true});
"""

    finale = (ROOT / FINALE).read_text(encoding='utf-8')
    for art, media_type in ((FINAL_FRAME, 'image/webp'), ('media/city-lobby/lobby-draft.png', 'image/png')):
        payload = base64.b64encode((ROOT / art).read_bytes()).decode('ascii')
        finale = finale.replace(f"'{art}'", f"'data:{media_type};base64,{payload}'")
    paths.add(FINAL_FRAME)

    for movie in ('battle-finale.mp4', 'part-4-captain-clash.mp4'):
        with (ROOT / 'media/video' / movie).open('rb') as film:
            if film.read(8)[4:] != b'ftyp':
                raise ValueError(f'Hydrate {movie} with Git LFS before building.')

    with ZipFile(output, 'w', compression=ZIP_DEFLATED) as archive:
        archive.writestr('index.html', html)
        archive.writestr(CATALOG, catalog)
        archive.writestr(FINALE, finale)
        for area in ('code', 'media'):
            for path in sorted((ROOT / area).rglob('*')):
                name = path.relative_to(ROOT).as_posix()
                if path.is_file() and name not in {CATALOG, FINALE} and name not in paths:
                    archive.write(path, name)


if __name__ == '__main__':
    build(Path(sys.argv[1]))

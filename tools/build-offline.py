"""Package the offline game with exportable, byte-identical roster art."""

import base64
import json
import re
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
CATALOG = 'code/js/balanced-draft.js'


def build(output):
    catalog = (ROOT / CATALOG).read_text(encoding='utf-8')
    roster = re.search(r'const players = (\[[^\n]+\]);', catalog)
    players = json.loads(roster[1])
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    paths = set()
    for player in players:
        image = player['image']
        paths.add(image)
        media_type = 'image/png' if image.endswith('.png') else 'image/jpeg'
        original = (ROOT / image).read_bytes()
        player['image'] = f'data:{media_type};base64,' + base64.b64encode(original).decode('ascii')
        html = html.replace(f'src="{image}"', f'data-roster-card="{player["id"]}"')

    # Keep one copy of each card. Data URLs can be drawn into the PNG even on file://.
    catalog = catalog[:roster.start(1)] + json.dumps(players, ensure_ascii=False) + catalog[roster.end(1):]
    catalog += """
document.addEventListener('DOMContentLoaded', () => {
  for (const image of document.querySelectorAll('img[data-roster-card]')) {
    image.src = BobrsBalance.players.find(card => card.id === image.dataset.rosterCard).image;
  }
}, {once: true});
"""

    movie = ROOT / 'media/video/battle-finale.mp4'
    with movie.open('rb') as film:
        if film.read(8)[4:] != b'ftyp':
            raise ValueError('Hydrate the final film with Git LFS before building.')

    with ZipFile(output, 'w', compression=ZIP_DEFLATED) as archive:
        archive.writestr('index.html', html)
        archive.writestr(CATALOG, catalog)
        for area in ('code', 'media'):
            for path in sorted((ROOT / area).rglob('*')):
                name = path.relative_to(ROOT).as_posix()
                if path.is_file() and name != CATALOG and name not in paths:
                    archive.write(path, name)


if __name__ == '__main__':
    build(Path(sys.argv[1]))

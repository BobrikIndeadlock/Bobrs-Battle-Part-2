"""Publish the full browser game and keep invitations from the original ZIP working."""

import json
import hashlib
import os
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ONLINE = ROOT / 'web'
STYLES = (
    'deadlock-altar.css', 'deadlock-finale.css', 'deadlock.css',
    'audio-settings.css', 'altar-details.css', 'palette.css', 'coin.css', 'balanced-draft.css', 'hospital.css',
    'chronos-rebirth.css', 'bananchik-judgment.css', 'deadlock-evolution.css',
    'captain-selection.css', 'city-lobby.css',
)
ASSETS = (
    'media/deadlock/portraits.js',
    'media/images/altar-header.jpg',
    'code/js/balanced-draft.js',
    'code/js/captain-selection.js',
    'media/images/deadlock-draft-background.jpg',
    'media/images/deadlock-finale-background.jpg',
    'media/cards/serezha.png',
    'media/cards/danechek.png',
    'media/throne/fog-haze.webp',
    'media/throne/fog-floor.webp',
    'code/js/hospital.js',
    'media/deadlock/coin-heads.webp',
    'media/deadlock/coin-tails.webp',
    'media/chronos/bananchik.png',
    'code/js/chronos-secret.js',
    'code/js/chronos-rebirth.js',
    'code/js/scene-voice.js',
    'media/voice/cues.js',
    'code/js/rebirth-light.js',
    'code/js/bananchik-judgment.js',
    'code/js/deadlock-lineup.js',
    'code/js/deadlock-poster.js',
    'code/js/deadlock-results.js',
    'code/js/audio-score.js',
    'code/js/audio-director.js',
    'code/js/audio-settings.js',
    'media/audio/bank.js',
)

def replace_once(source, original, replacement):
    if source.count(original) != 1:
        raise ValueError(f'Deadlock source changed at {original[:90]!r}')
    return source.replace(original, replacement, 1)

def link_or_copy(source, target):
    try:
        os.link(source, target)
    except OSError:
        shutil.copyfile(source, target)

def build(output):
    original_html = (ROOT / 'index.html').read_text(encoding='utf-8')
    begin = original_html.index('<div aria-label="Вторая фаза: драфт героев Deadlock" id="dlPhase">')
    end = original_html.index('<script src="media/deadlock/portraits.js">', begin)
    markup = original_html[begin:end]
    balance = (ROOT / 'code/js/balanced-draft.js').read_text(encoding='utf-8')
    captains = json.loads(re.search(r'const captains = (\[[^\n]+\]);', balance)[1])
    for index, captain in enumerate(captains):
        markup = replace_once(markup, f'id="dlCap{index}"/>',
                              f'id="dlCap{index}" src="{captain["image"]}" alt="{captain["name"]}">')
    template = (ONLINE / 'index.html').read_text(encoding='utf-8')
    styles = {f'code/css/{style}' for style in STYLES}
    links = '\n  '.join(f'<link rel="stylesheet" href="code/css/{style}">' for style in STYLES)
    template = replace_once(template, '<!-- DEADLOCK_STYLES -->', links)
    template = replace_once(template, '<!-- DEADLOCK_VIEW -->', markup)

    controller = (ROOT / 'code/js/deadlock-draft.js').read_text(encoding='utf-8')
    order, heroes = [re.search(r'const ' + name + r'=(\[[^\n]+\]);', controller)[1]
                     for name in ('order', 'names')]
    players = json.loads(re.search(r'const players = (\[[^\n]+\]);', balance)[1])
    if len(players) != 10 or any(
        not re.fullmatch(r'preset-\d+', p['id']) or
        not re.fullmatch(r'media/cards/(?:[a-z]+\.png|IMG_\d+\.jpeg)', p['image'])
        for p in players
    ):
        raise ValueError('The offline roster must contain ten approved cards')

    close = controller.rindex('})();')
    controller = controller[:close] + (ONLINE / 'view.js').read_text(encoding='utf-8') + controller[close:]

    files = styles | set(ASSETS) | {p['image'] for p in players}
    for css in styles:
        style = (ROOT / css).read_text(encoding='utf-8')
        for url in re.findall(r'url\(["\']?\.\./\.\./(media/[^\s"\')]+)', style):
            files.add(url)
    files.update(str(path.relative_to(ROOT)) for path in (ROOT / 'media/draft').glob('*.webp'))
    files.update('online-deadlock/' + file for file in (
        'room.css', 'room.mjs', 'rules.mjs', 'manual-link.mjs',
    ))
    output.mkdir(parents=True, exist_ok=False)
    for file in sorted(files):
        target = output / file
        target.parent.mkdir(parents=True, exist_ok=True)
        source = ONLINE / file.removeprefix('online-deadlock/') if file.startswith('online-deadlock/') else ROOT / file
        link_or_copy(source, target)
    (output / 'deadlock.html').write_text(template, encoding='utf-8')
    (output / 'code/js/deadlock-draft.js').write_text(controller, encoding='utf-8')
    data = 'export const order = ' + order + ';\nexport const heroNames = ' + heroes + ';\n'
    roster = players + [dict(captain, id=f'captain-{index}') for index, captain in enumerate(captains)]
    data += 'export const players = ' + json.dumps(roster, ensure_ascii=False) + ';\n'
    (output / 'online-deadlock/draft-data.mjs').write_text(data, encoding='utf-8')
    add_campaign(output, original_html)
    version_online_scripts(output)
    (output / '.nojekyll').touch()

def add_campaign(output, html):
    movie = ROOT / 'media/video/battle-finale.mp4'
    if hashlib.sha256(movie.read_bytes()).hexdigest() != 'cb0a1ae1d17038c13444bf216a4c684fadc7807687533df5f7cf7c07a8a9930f':
        raise ValueError('The original final film must be hydrated by Git LFS')

    clash = ROOT / 'media/video/part-4-captain-clash.mp4'
    if hashlib.sha256(clash.read_bytes()).hexdigest() != '6ccf885384b2da36a59df327153b85ec5077bcf90de25ac9823b5c32a2fe032b':
        raise ValueError('Hydrate the original Captain Clash film with Git LFS.')

    bar = re.search(r'<aside id="roomBar"[^>]*>.*?</aside>', (ONLINE / 'index.html').read_text(), re.S)[0]
    html = replace_once(html, '<head>', """<head><meta name="referrer" content="no-referrer">
    <script>if (new URLSearchParams(location.hash.slice(1)).has('teams') ||
      new URLSearchParams(location.hash.slice(1)).has('room')) {
      location.replace('deadlock.html' + location.hash);
    }</script>""")
    html = replace_once(html, '</body>', bar + """
    <aside id="campaignMenu">
      <button type="button" id="campaignCreate">Играть по сети</button>
      <p id="campaignNotice" role="status"></p>
    </aside>
    <link rel="stylesheet" href="online-deadlock/room.css">
    <link rel="stylesheet" href="online-deadlock/campaign.css">
    <script type="module" src="online-deadlock/campaign.mjs"></script>
    </body>""")
    (output / 'index.html').write_text(html, encoding='utf-8')

    first = (ROOT / 'code/js/first-draft.js').read_text(encoding='utf-8')
    first = replace_once(first, 'const submitPlayerCard = id=>pickCard(id);',
                        "const submitPlayerCard = id=>campaignDispatch('choose',id);")
    first = replace_once(first, "$('book').onclick=summon;$('restart').onclick=reset;",
                        "$('book').onclick=()=>campaignDispatch('summon');$('restart').onclick=()=>campaignDispatch('restart');")
    close = first.rindex('})();')
    first = first[:close] + (ONLINE / 'campaign-view.js').read_text(encoding='utf-8') + first[close:]
    (output / 'code/js/first-draft.js').write_text(first, encoding='utf-8')
    for area in ('code', 'media'):
        for source in (ROOT / area).rglob('*'):
            # HTTP canvases can read the original same-origin artwork directly.
            if source.is_file() and source.name != 'poster-assets.js':
                target = output / source.relative_to(ROOT)
                if not target.exists():
                    target.parent.mkdir(parents=True, exist_ok=True)
                    link_or_copy(source, target)
    for name in ('campaign.css', 'campaign.mjs'):
        link_or_copy(ONLINE / name, output / 'online-deadlock' / name)

def version_online_scripts(output):
    # Pages caches individual files. Keep the controllers and the wire protocol in one build.
    modules = ('campaign.mjs', 'room.mjs', 'manual-link.mjs', 'rules.mjs', 'draft-data.mjs')
    controllers = ('code/js/balanced-draft.js', 'code/js/captain-selection.js',
                   'code/js/balance-forecast.js', 'code/js/balance-interface.js',
                   'code/js/first-draft.js', 'code/js/deadlock-draft.js', 'code/js/deadlock-lineup.js',
                   'code/js/deadlock-poster.js', 'code/js/deadlock-results.js',
                   'code/js/audio-score.js', 'code/js/audio-director.js',
                   'code/js/lobby-music.js', 'code/js/intro-gate.js',
                   'code/js/audio-settings.js', 'media/audio/bank.js',
                   'code/js/rebirth-light.js', 'code/js/chronos-rebirth.js',
                   'code/js/scene-voice.js', 'media/voice/cues.js',
                   'code/js/bananchik-judgment.js', 'code/js/character-connections.js',
                   'code/js/connections-materials.js', 'code/js/connections-geometry.js',
                   'code/js/connections-renderer.js', 'code/js/ultimate-vs.js')
    scripts = tuple(f'online-deadlock/{name}' for name in modules) + controllers
    digest = hashlib.sha256()
    for file in scripts:
        digest.update((output / file).read_bytes())
    revision = digest.hexdigest()[:16]
    for name in modules:
        module = output / 'online-deadlock' / name
        source = module.read_text(encoding='utf-8')
        for dependency in modules:
            source = source.replace(f"from './{dependency}'", f"from './{dependency}?v={revision}'")
        module.unlink()  # The original source can be hard-linked into the build directory.
        module.write_text(source, encoding='utf-8')
    for file in ('index.html', 'deadlock.html'):
        page = output / file
        html = page.read_text(encoding='utf-8')
        for script in scripts:
            html = html.replace(f'src="{script}"', f'src="{script}?v={revision}"')
        page.write_text(html, encoding='utf-8')

if __name__ == '__main__':
    build(Path(sys.argv[1]))

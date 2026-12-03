(() => {
  'use strict';

  const arena = document.getElementById('scene');
  const selection = document.getElementById('compare');
  if (selection) document.body.append(selection);
  const finale = document.getElementById('finish');
  if (finale) document.body.append(finale);
  const phase = document.getElementById('dlPhase');
  const impact = document.getElementById('dlFx');
  const ward = document.getElementById('dlCathedral');
  const intro = document.getElementById('intro-stage');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 850px), (max-height: 500px)');
  const width = 1536;
  const height = 864;

  function layer(parent) {
    if (!parent) return null;
    const canvas = document.createElement('canvas');
    canvas.className = 'ward-atmosphere';
    canvas.setAttribute('aria-hidden', 'true');
    parent.prepend(canvas);
    const context = canvas.getContext('2d', { alpha: true });
    return context ? { canvas, context } : null;
  }

  const hallLayer = layer(arena);
  const wardLayer = layer(ward);
  const fog = new Image();
  fog.src = 'media/throne/fog-haze.webp';
  const ember = arena ? new Image() : null;
  if (ember) ember.src = 'media/throne/ember.webp';

  let frame = 0;
  let last = 0;
  let elapsed = 0;
  let tickAt = 0;
  let pulseAt = -10;
  let pulseSide = 0;
  let pulseStrength = 1;
  let active;
  const lightPlates = new Map();
  const n = seed => (Math.sin(seed * 16.72) * 43758.54 % 1 + 1) % 1;

  function fit(surface) {
    if (!surface) return;
    const { canvas, context } = surface;
    const size = compact.matches ? 640 : 896;
    canvas.width = size;
    canvas.height = Math.round(size * height / width);
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  }

  function glow(context, x, y, radius, shape, color, alpha) {
    if (alpha < .003) return;
    const key = radius+'|'+color;
    let plate = lightPlates.get(key);
    if (!plate) {
      plate = document.createElement('canvas');
      const size = Math.ceil(radius);
      plate.width = plate.height = size;
      const paint = plate.getContext('2d');
      const center = size/2;
      const gradient = paint.createRadialGradient(center,center,0,center,center,center);
      gradient.addColorStop(0,color);
      gradient.addColorStop(.43,color);
      gradient.addColorStop(1,'#0000');
      paint.fillStyle=gradient;
      paint.fillRect(0,0,size,size);
      lightPlates.set(key,plate);
    }
    context.globalAlpha = alpha;
    context.drawImage(plate,x-radius,y-radius*shape,radius*2,2*radius*shape);
    context.globalAlpha = 1;
  }

  function film(surface, time, still) {
    const { context } = surface;
    const isWard = surface === wardLayer;
    const side = isWard ? document.getElementById('dlDraftScreen').dataset.paletteSide : arena.dataset.paletteSide;
    const power = still ? 1 : .85+.10*Math.sin(time*1.7)+.05*Math.sin(time*3.9+.85);
    const beat = still ? 0 : Math.max(0, 1-(time-pulseAt)/1.35) ** 2 * pulseStrength;
    const ritual = !isWard && arena.dataset.draftPhase === 'summoning';
    context.clearRect(0,0,width,height);

    // The real ceiling lamp and distant window determine where the film receives light.
    glow(context, isWard ? 351 : 774, isWard ? 186 : 146, 226, .58, '#e6dfb5', .11*power);
    glow(context, 780+(still ? 0 : 19*Math.sin(time*.43)), 591, 305, .54, '#0e1510', .095);
    glow(context, isWard ? 1399 : 770, isWard ? 740 : 718, 270, .26, '#c6d7d2', .06*power);
    if (!isWard) {
      const gate = Math.max(0,1-Math.abs(time%19.3-10.2)*7.7);
      glow(context, 1270, 250, 198, .72, '#d2ac7a', .12*power*(1-.55*gate));
      glow(context, 768, 477, 196, 1.16, '#aabda8', (ritual ? .20 : .055)*power);
    }
    if (side === '0' || side === '1') {
      const left = side === '0';
      glow(context, left ? 270 : 1266, 547, 239, .52, left ? '#abb478' : '#d1ab88', .15*power);
    }
    glow(context, pulseSide ? 1266 : 270, 598, 285, .66, pulseSide ? '#dbb592' : '#c9d6a0', .28*beat);

    if (fog.naturalWidth) {
      const drift = still ? 0 : 55*Math.sin(time*.14);
      context.globalAlpha = isWard ? .065 : .084;
      context.drawImage(fog,251+drift,419,1025,211);
      context.globalAlpha = .108;
      context.drawImage(fog,88-drift*.71,633,1370,196);
    }

    if (!still) {
      // Only dust within the lamp cone is drawn. Short streams under the pipes use one clock.
      const amount = compact.matches ? 14 : 29;
      context.fillStyle = '#d4d7bd';
      for (let index=0; index<amount; index++) {
        const air = (time*(.026+n(index)*.059)+n(index+4))%1;
        const y = 156+air*362;
        const beam = isWard ? 334 : 770;
        const x = beam+(n(index+11)-.50)*y*.77+9*Math.sin(time*.92+index);
        context.globalAlpha = Math.sin(air*Math.PI)*(.40+n(index+23)*.19)*power;
        const size = .72+n(index+38)*1.55;
        context.fillRect(x,y,size,size);
      }
      for (let index=0; index<3; index++) {
        const age = (time+index*2.14)%(5.5+index*1.37);
        if (age>.75) continue;
        const x = (isWard ? 101 : 1016)+index*8;
        const y = 156+age*age*660;
        context.globalAlpha = .35*Math.sin(Math.PI*age/.75);
        context.fillRect(x,y,1.3,1.5+age*8);
      }
    }
    context.globalAlpha = 1;
    if (!isWard && !document.body.classList.contains('city-lobby')) {
      context.save();
      // The city lobby uses its central table as the draft trigger.
      context.translate(768*(1-.43),674-816*.43);
      context.scale(.43,.43);
      window.grimoireVisual?.paint(context,ember?.naturalWidth ? ember : null,time,still,compact.matches);
      context.restore();
    }
  }

  function rhythm(now) {
    frame = 0;
    if (!active || document.hidden || reduced.matches) return;
    if (last) elapsed += Math.min((now-last)/1000,.10);
    last = now;
    const limited = document.documentElement.dataset.effectBudget === 'limited';
    const intensive = arena?.dataset.draftPhase === 'summoning' || phase?.classList.contains('active');
    if (now-tickAt >= (limited && intensive ? 66 : compact.matches ? 52 : 41)) {
      film(active,elapsed,false);
      tickAt = now;
    }
    frame = requestAnimationFrame(rhythm);
  }

  function sync() {
    const draft = phase?.classList.contains('active') && !phase.inert && !impact?.classList.contains('draft-impact');
    const court = arena && !intro?.isConnected && !document.body.classList.contains('bobrs-pause-atmosphere');
    active = document.hidden ? null : draft ? wardLayer : court ? hallLayer : null;
    if (!active || reduced.matches) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (active) film(active,0,true);
    } else if (!frame) {
      last = 0;
      frame = requestAnimationFrame(rhythm);
    }
  }

  function resize() {
    fit(hallLayer);
    fit(wardLayer);
    if (hallLayer) film(hallLayer,0,true);
    sync();
  }

  arena?.addEventListener('hospital:pick',({detail}) => {
    pulseSide = detail;
    pulseStrength = 1;
    pulseAt = elapsed;
  });
  if (impact) new MutationObserver(() => {
    if (impact.classList.contains('draft-impact')) {
      pulseSide = Number(impact.dataset.paletteSide);
      pulseStrength = impact.classList.contains('is-ban') ? .42 : .89;
      pulseAt = elapsed;
    }
    sync();
  }).observe(impact,{attributes:true,attributeFilter:['class']});
  if (phase) new MutationObserver(sync).observe(phase,{attributes:true,attributeFilter:['class','inert']});
  document.addEventListener('bobrs-visibility-sync',sync);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  compact.addEventListener('change',resize);
  Promise.all([fog.decode().catch(()=>{}),window.grimoireVisual?.ready]).then(resize);
})();

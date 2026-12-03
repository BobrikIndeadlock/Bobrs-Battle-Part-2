(() => {
  'use strict';

  const url = 'media/deadlock/poster-assets.js';
  const ward = 'media/hospital/observation.webp';

  async function localAssets() {
    if (location.protocol !== 'file:') return {};
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.onload = () => {
        const assets = window.BobrsDeadlockPosterAssets;
        delete window.BobrsDeadlockPosterAssets;
        script.remove();
        if (assets) resolve(assets);
        else reject(new Error('Ресурсы постера отсутствуют.'));
      };
      script.onerror = () => {
        script.remove();
        reject(new Error('Откройте index.html из полной распакованной сборки.'));
      };
      document.head.append(script);
    });
  }

  async function render({teams, assigned, bans, scores}, width) {
    const assets = await localAssets();
    const cache = new Map();
    function load(src) {
      if (!cache.has(src)) {
        const art = new Image();
        art.src = assets[src] ?? src;
        cache.set(src, art.decode().then(() => art));
      }
      return cache.get(src);
    }
    await Promise.all([load(ward), ...[...teams,...assigned,...bans].flat().map(x => load(x.image))]);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = width * 9 / 16;
    try {
      const ctx = canvas.getContext('2d');
      ctx.scale(width / 1920, width / 1920);

      function fit(art, x, y, w, h, cover = false) {
        const scale = (cover ? Math.max : Math.min)(w/art.naturalWidth,h/art.naturalHeight);
        const imageWidth = art.naturalWidth*scale, imageHeight = art.naturalHeight*scale;
        ctx.drawImage(art,x+(w-imageWidth)/2,y+(h-imageHeight)/2,imageWidth,imageHeight);
      }
      function text(label, x, y, font, color, max) {
        ctx.textAlign = 'center';
        ctx.font = font;
        ctx.fillStyle = color;
        ctx.fillText(label,x,y,max);
      }
      fit(await load(ward),0,0,1920,1080,true);
      const veil = ctx.createLinearGradient(0,0,0,1080);
      veil.addColorStop(0,'#0e1a16d9');
      veil.addColorStop(.38,'#0c1612b3');
      veil.addColorStop(1,'#0b1412f2');
      ctx.fillStyle = veil;
      ctx.fillRect(0,0,1920,1080);
      text('BOBRS BATTLE',960,83,'bold 60px Georgia','#e5e3d1',1000);
      text('P A R T   4',960,112,'bold 21px Georgia','#bdb597',430);
      text('VS',960,511,'bold 80px Georgia','#d0ccb5',130);
      const colors = ['#c3cb90','#d4ad7e'];
      for (let side=0; side<2; side++) {
        const origin = side ? 1054 : 58;
        const center = origin+402;
        const metal = colors[side];
        text(teams[side][0].name,center,179,'bold 42px Georgia',metal,690);
        text(scores[side]+' очков в первом драфте',center,215,'23px sans-serif','#d2d5c6',650);
        ctx.fillStyle = metal;
        ctx.fillRect(origin,241,804,1);
        for (const [slot, person] of teams[side].entries()) {
          const hero = assigned[side][slot];
          const x = origin+(slot%3)*273;
          const y = 266+Math.floor(slot/3)*331;
          ctx.fillStyle = '#101a16ea';
          ctx.fillRect(x,y,254,307);
          ctx.strokeStyle = metal+'75';
          ctx.strokeRect(x+.5,y+.5,253,306);
          if (slot === 0) {
            ctx.fillStyle = metal;
            ctx.fillRect(x,y,254,3);
          }
          fit(await load(person.image),x+6,y+12,141,220);
          fit(await load(hero.image),x+147,y+17,102,210);
          text(person.name,x+127,y+261,'bold 25px Georgia','#eeeddf',233);
          text(hero.name,x+127,y+291,'20px sans-serif',metal,233);
        }
        text('Баны',center-255,995,'bold 23px Georgia',metal,120);
        for (const [index, hero] of bans[side].entries()) {
          const x = center-167+index*159;
          fit(await load(hero.image),x,941,53,78);
          text(hero.name,x+102,986,'18px sans-serif','#dbdbc9',96);
        }
      }
      return await new Promise((resolve,reject) =>
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG недоступен.')), 'image/png'));
    } finally {
      canvas.width = canvas.height = 0;
    }
  }

  window.BobrsDeadlockPoster = {render};
})();

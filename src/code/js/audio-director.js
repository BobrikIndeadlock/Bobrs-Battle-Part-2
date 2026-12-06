(() => {
  'use strict';

  const defaults = Object.freeze({master: 1, music: .66, ambience: .50, sfx: .76, video: 1, muted: false});
  const storageKey = 'bobrs-part4-audio';
  const bank = window.BobrsAudioBank ?? {};
  const score = window.BobrsAudioScore;
  const settings = {...defaults};
  const known = id => Object.hasOwn(bank,id);
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey)) ?? {};
    for (const [key, value] of Object.entries(defaults)) {
      if (typeof saved[key] === typeof value && (typeof value === 'boolean' || saved[key] >= 0 && saved[key] <= 1))
        settings[key] = saved[key];
    }
  } catch {
    // Opaque local-file origins and private browsing can disable storage.
  }

  let ctx, gains, pageHidden = document.hidden;
  let scene = document.getElementById('intro-stage') ? 'intake' : 'hall';
  let progress = 0, generation = 0, winner, revision = 0;
  let closing = false, wake;
  const sources = new Map(), effects = new Set(), retiring = new Set(), holds = new Set();
  const anchors = new Map(), cache = new Map(), inFlight = new Map(), failures = new Set();
  const videos = new Map(), envelope = new WeakMap();
  const listeners = new Set();
  let activeLoads = 0;
  const tasks = [];
  let output;
  const speechDucks = new Set();
  const mediaAbort = new AbortController();

  function ramp(param, target, time = .16) {
    const now = ctx.currentTime;
    const previous = envelope.get(param);
    const p = previous ? Math.min(1, Math.max(0,(now-previous.at)/previous.time)) : 1;
    const from = previous ? previous.start+(previous.target-previous.start)*p : param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(from, now);
    param.linearRampToValueAtTime(target, now+time);
    envelope.set(param,{start:from,target,at:now,time});
  }

  function applyVideo(media) {
    const value = settings.muted ? 0 : settings.master * settings.video;
    media.muted = value === 0;
    try {
      // iOS may retain hardware volume. Muting still works with the native player.
      media.volume = value;
    } catch {}
  }

  function levels() {
    if (ctx && gains) {
      ramp(gains.master.gain, pageHidden || settings.muted ? 0 : settings.master);
      mixBeds();
      ramp(gains.sfx.gain, settings.sfx);
    }
    for (const media of videos.keys()) applyVideo(media);
    for (const listener of listeners) listener({...settings});
  }

  function mixBeds() {
    if (!gains) return;
    const speech = speechDucks.size > 0;
    for (const key of ['music', 'ambience']) {
      ramp(gains[key].gain, settings[key] * (speech ? .23 : 1), speech ? .14 : .38);
    }
  }

  function duckForSpeech() {
    const token = {};
    speechDucks.add(token);
    mixBeds();
    return () => {
      if (speechDucks.delete(token)) mixBeds();
    };
  }

  function change(key, value) {
    if (!(key in defaults) || typeof value !== typeof defaults[key]) return;
    if (typeof value === 'number' && (!Number.isFinite(value) || value < 0 || value > 1)) return;
    settings[key] = value;
    levels();
    try { localStorage.setItem(storageKey,JSON.stringify(settings)); } catch {}
  }

  function settleState() {
    if (!ctx || closing) return;
    if (pageHidden) {
      if (ctx.state === 'running') void ctx.suspend().catch(()=>{});
      return;
    }
    if (ctx.state === 'running') {
      levels();
      sync();
    }
  }

  function unlock() {
    if (closing || pageHidden || ctx?.state === 'running' || wake || !Object.keys(bank).length) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!ctx) {
      try { ctx = new Audio(); } catch { return; }
      gains = {};
      output = ctx.createDynamicsCompressor();
      output.threshold.value = -6;
      output.ratio.value = 6;
      output.attack.value = .009;
      output.release.value = .22;
      output.connect(ctx.destination);
      for (const key of ['master','music','ambience','sfx']) {
        const node = gains[key] = ctx.createGain();
        node.gain.value = key === 'master' && settings.muted ? 0 : settings[key];
        node.connect(key === 'master' ? output : gains.master);
      }
      ctx.addEventListener('statechange',settleState);
    }
    wake = ctx.resume().then(settleState).catch(()=>{}).finally(()=>{wake=undefined;});
  }

  function loadFile(id, signal) {
    if (['http:','https:'].includes(location.protocol))
      return fetch(bank[id],{signal}).then(response => {
        if (!response.ok) throw new Error('Audio HTTP '+response.status);
        return response.arrayBuffer();
      });
    return new Promise((resolve,reject) => {
      const node = document.createElement('script');
      const done = fn => {
        node.remove();
        signal.removeEventListener('abort',abort);
        fn();
      };
      const abort = () => done(()=>reject(signal.reason));
      const error = () => done(()=>reject(new Error('Audio cue unavailable: '+id)));
      node.src = 'media/audio/compiled/'+id+'.js';
      node.onerror = error;
      node.onload = () => done(() => {
        const payload = window.BobrsAudioPayload?.[id];
        if (window.BobrsAudioPayload) delete window.BobrsAudioPayload[id];
        if (!payload) { reject(new Error('Audio cue unavailable: '+id)); return; }
        const bytes = atob(payload), encoded = new Uint8Array(bytes.length);
        for (let index=0; index<bytes.length; index++) encoded[index]=bytes.charCodeAt(index);
        resolve(encoded.buffer);
      });
      if (signal.aborted) { abort(); return; }
      signal.addEventListener('abort',abort,{once:true});
      document.head.append(node);
    });
  }

  function flush() {
    while (activeLoads < 2 && tasks.length) {
      const job = tasks.shift();
      if (job.signal.aborted) { job.resolve(null); continue; }
      activeLoads++;
      loadFile(job.id, job.signal).then(data=>ctx.decodeAudioData(data)).then(buffer=>{
        if (job.signal.aborted) { job.resolve(null); return; }
        cache.set(job.id,buffer);
        let bytes = 0;
        for (const asset of cache.values()) bytes += asset.length*asset.numberOfChannels*4;
        for (const [id, asset] of cache) {
          if (cache.size <= 10 && bytes <= 64*1024*1024) break;
          if (sources.has(id)) continue;
          cache.delete(id);
          bytes -= asset.length*asset.numberOfChannels*4;
        }
        job.resolve(buffer);
      }).catch(() => {
        if (!job.signal.aborted) failures.add(job.id);
        job.resolve(null);
      }).finally(()=>{
        activeLoads--;
        flush();
      });
    }
  }

  function get(id) {
    if (!ctx || !known(id) || failures.has(id)) return Promise.resolve(null);
    if (cache.has(id)) {
      const buffer = cache.get(id);
      cache.delete(id);
      cache.set(id,buffer);
      return Promise.resolve(buffer);
    }
    if (inFlight.has(id)) return inFlight.get(id);
    const promise = new Promise(resolve=>tasks.push({id,resolve,signal:mediaAbort.signal}));
    inFlight.set(id,promise);
    void promise.then(()=>{if(inFlight.get(id)===promise)inFlight.delete(id);});
    flush();
    return promise;
  }

  function prime(ids) {
    if (ctx && !pageHidden) ids.forEach(id=>{ if (known(id)) void get(id); });
  }

  function retire(entry, seconds = .18) {
    if (retiring.has(entry)) return;
    retiring.add(entry);
    ramp(entry.gain.gain,0,seconds);
    entry.source.stop(ctx.currentTime+seconds+.015);
  }

  function pruneEffects(priority) {
    for (const entry of effects)
      if (entry.priority < priority) retire(entry,.11);
  }

  function start(id, buffer, bus, loop, level, when, offset, priority = 0) {
    const gain = ctx.createGain(), source = ctx.createBufferSource();
    gain.gain.value = 0;
    gain.connect(gains[bus]);
    source.connect(gain);
    source.buffer = buffer;
    source.loop = loop;
    const entry = {id, source, gain, priority};
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      effects.delete(entry);
      retiring.delete(entry);
    };
    source.start(when,offset);
    ramp(gain.gain,level,loop ? .43 : .016);
    return entry;
  }

  function sync() {
    const active = [...holds.values()].sort((a,b)=>a.priority-b.priority).at(-1);
    if (winner !== active) {
      winner = active;
      if (ctx) pruneEffects(active?.priority ?? 0);
    }
    const version = ++revision;
    if (!ctx || ctx.state !== 'running' || pageHidden) return;
    const {group, stems} = score.mix(scene,progress,active);
    const desired = new Map(stems.filter(stem=>known(stem.id)).map(stem=>[stem.id,stem]));
    for (const [id, entry] of sources) {
      if (desired.has(id)) ramp(entry.gain.gain,desired.get(id).level,.46);
      else {
        retire(entry,active?.kind==='film' ? .035 : active?.scene==='quiet' ? .14 : .48);
        sources.delete(id);
      }
    }
    if (!desired.size) return;
    if (!anchors.has(group)) anchors.set(group,ctx.currentTime+.035);
    const anchor = anchors.get(group);
    for (const [id, stem] of desired) {
      if (sources.has(id)) continue;
      void get(id).then(buffer=>{
        if (!buffer || version !== revision || pageHidden || ctx.state !== 'running') return;
        const when = Math.max(anchor,ctx.currentTime+.012);
        sources.set(id,start(id,buffer,stem.bus,true,stem.level,when,(when-anchor)%buffer.duration));
      });
    }
  }

  function locationScore(next, picks = progress) {
    if (scene===next && picks===progress) return;
    scene=next;
    progress=picks;
    sync();
  }

  function hold(kind, override, signal) {
    if (signal?.aborted || !score.priorities[kind]) return {set(){},release(){}};
    const entry = {kind,scene:override,priority:score.priorities[kind]};
    holds.add(entry);
    sync();
    function release() {
      signal?.removeEventListener('abort',release);
      if (holds.delete(entry)) sync();
    }
    signal?.addEventListener('abort',release,{once:true});
    return {
      release,
      set(key) {
        if (entry.scene===key || !holds.has(entry)) return;
        entry.scene=key;
        sync();
      },
    };
  }

  function cue(id, kind, signal, level = 1) {
    if (!known(id) || !ctx || pageHidden || signal?.aborted) return;
    if (ctx.state !== 'running') {
      const first = performance.now(), current = generation;
      if (wake) void wake.then(()=>{
        if (ctx.state === 'running' && current === generation && performance.now()-first <= 280)
          cue(id,kind,signal,level);
      });
      return;
    }
    const priority = score.priorities[kind] ?? 0;
    const current = generation;
    const time = ctx.currentTime;
    if ((winner?.priority ?? 0) > priority) return;
    void get(id).then(buffer=>{
      if (!buffer || current!==generation || pageHidden || signal?.aborted ||
          ctx.state!=='running' || ctx.currentTime-time>.28 || (winner?.priority??0)>priority) return;
      if (effects.size >= 7) return;
      const entry = start(id,buffer,'sfx',false,level,ctx.currentTime+.01,0,priority);
      effects.add(entry);
      if (signal) {
        const cancel = ()=>retire(entry,.08);
        signal.addEventListener('abort',cancel,{once:true});
        const end = entry.source.onended;
        entry.source.onended = ()=>{
          signal.removeEventListener('abort',cancel);
          end();
        };
      }
    });
  }

  function registerVideo(media) {
    if (!media || videos.has(media)) return;
    const state = {lock:null};
    videos.set(media,state);
    media.addEventListener('play',()=>{
      applyVideo(media);
      state.lock ??= hold('film');
    });
    function clear() {
      state.lock?.release();
      state.lock=null;
    }
    for (const event of ['pause','ended','error','emptied']) media.addEventListener(event,clear);
    applyVideo(media);
  }

  function reset() {
    generation++;
    anchors.clear();
    if (ctx) {
      for (const entry of effects) retire(entry,.04);
      for (const entry of sources.values()) retire(entry,.08);
      sources.clear();
    }
    sync();
  }

  function visibility() {
    pageHidden = document.hidden;
    if (!ctx) return;
    levels();
    if (pageHidden) void ctx.suspend().catch(()=>{});
    else if (!closing) void ctx.resume().then(settleState).catch(()=>{});
  }

  document.addEventListener('pointerdown',unlock,{capture:true,passive:true});
  document.addEventListener('keydown',unlock,{capture:true});
  document.addEventListener('click',unlock,{capture:true,passive:true});
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',event=>{
    if (event.persisted) {
      pageHidden=true;
      settleState();
      return;
    }
    closing=true;
    mediaAbort.abort();
    if (ctx) {
      ctx.removeEventListener('statechange',settleState);
      void ctx.close().catch(()=>{});
    }
    cache.clear();
  });
  window.addEventListener('pageshow',visibility);

  window.BobrsAudio = Object.freeze({
    score:locationScore, hold, cue, prime, reset, registerVideo, change, duckForSpeech,
    settings:()=>({...settings}), monitor(listener){listeners.add(listener);return ()=>listeners.delete(listener);},
  });
})();

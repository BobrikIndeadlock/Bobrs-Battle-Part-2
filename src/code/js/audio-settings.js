(() => {
  'use strict';
  const audio = window.BobrsAudio;
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'ward-audio-button';
  trigger.id = 'wardAudioButton';
  trigger.textContent = 'Звук';
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.setAttribute('aria-label','Настройки звука');

  const panel = document.createElement('dialog');
  panel.className = 'ward-audio-panel';
  panel.id = 'wardAudioPanel';
  panel.setAttribute('aria-labelledby','wardAudioTitle');
  panel.innerHTML = '<header><h2 id="wardAudioTitle">Звук</h2><form method="dialog"><button>Готово</button></form></header>';
  const labels = {master:'Общая громкость',music:'Музыка',ambience:'Окружение',sfx:'Эффекты',video:'Видеоролики'};
  const sliders = {};
  for (const [channel, name] of Object.entries(labels)) {
    const label = document.createElement('label');
    const caption = document.createElement('span');
    const input = document.createElement('input');
    const output = document.createElement('output');
    input.type='range';
    input.min=0;
    input.max=100;
    input.name=channel;
    input.id='ward-audio-'+channel;
    input.setAttribute('aria-label',name);
    output.htmlFor=input.id;
    input.addEventListener('input',()=>audio.change(channel,Number(input.value)/100));
    caption.textContent=name;
    label.append(caption,input,output);
    panel.append(label);
    sliders[channel]={input,output};
  }
  const muteLabel = document.createElement('label');
  muteLabel.className='ward-audio-mute';
  const mute = document.createElement('input');
  mute.type='checkbox';
  mute.id='wardAudioMute';
  mute.addEventListener('change',()=>audio.change('muted',mute.checked));
  muteLabel.append(mute,'Отключить звук');
  panel.append(muteLabel);

  function render(settings) {
    for (const [channel, controls] of Object.entries(sliders)) {
      const percent = Math.round(settings[channel]*100);
      controls.input.value=percent;
      controls.output.value=percent+'%';
    }
    mute.checked=settings.muted;
    trigger.classList.toggle('is-muted',settings.muted);
    trigger.setAttribute('aria-label',settings.muted?'Настройки звука, звук выключен':'Настройки звука');
  }
  audio.monitor(render);
  render(audio.settings());
  for (const film of document.querySelectorAll('video')) audio.registerVideo(film);
  trigger.addEventListener('click',()=>{
    window.BobrsLobbyMusic?.startTitle();
    if(!panel.open)panel.showModal();
  });
  document.body.append(trigger,panel);
})();

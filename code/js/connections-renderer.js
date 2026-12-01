(() => {
  'use strict';

  const fieldVertex = `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv=position*vec2(.5,-.5)+.5;
      gl_Position=vec4(position,0.,1.);
    }`;

  const fieldFragment = `
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D material;
    uniform vec4 view;
    uniform vec2 sourceA, sourceB, meeting, floorAt;
    uniform vec3 colorA, colorB;
    uniform float t, progress, style, rivals, quiet;

    float hash(float x) { return fract(sin(x*13.39)*418.31); }
    float grain(vec2 q,float layer) {
      vec3 plates=texture2D(material,fract(q)).rgb;
      return mix(clamp((plates.r-.10)*2.65,0.,1.),
                 clamp((plates.g-.505)*13.,0.,1.),layer);
    }

    // Integrate three moving depth slices across the air displaced by a front.
    float volume(vec2 p,vec2 origin,vec2 target,float seed) {
      vec2 axis=target-origin;
      float lengthAxis=max(length(axis),.003);
      vec2 tangent=axis/lengthAxis;
      vec2 delta=p-origin;
      float s=dot(delta,tangent)/lengthAxis;
      float y=dot(delta,vec2(-tangent.y,tangent.x));
      float travel=smoothstep(.08,.58,progress);
      float tail=smoothstep(-.19,.10,s)*(1.-smoothstep(travel+.08,travel+.33,s));
      float curl=sin(s*5.-3.2*t+seed)*.022+sin(s*11.+2.8*t+seed)*.016;
      float arc=sin(clamp(s,0.,1.)*3.1416);
      curl*=arc+.28;
      curl+=arc*(seed<4.?-.061:.044)*(1.-rivals*.28);
      float width=(.032+.040*sqrt(max(0.,arc)))*(1.+.45*smoothstep(.60,1.,progress));
      if(abs(y-curl)>width*2.7 || tail<.002) return 0.;
      float transmission=1.;
      for(int i=0;i<3;i++){
        float z=float(i)*.67-.67;
        float px=y-curl+z*.014;
        vec2 drift=vec2(s*.64-t*.21+z*.18+seed,y*6.4+t*.085+z*.23);
        float turbulence=grain(drift,.32)*.65+grain(drift*2.27+vec2(z,.17*t),.78)*.35;
        float fine=grain(drift*4.4+vec2(0.,z+.08*t),.28);
        float core=(px/width)-.70*(turbulence-.43);
        float body=exp(-2.6*core*core);
        float pockets=smoothstep(.19,.75,turbulence+fine*.38);
        transmission*=1.-min(.46,body*pockets*(.42+.20*z)*tail);
      }
      return 1.-transmission;
    }

    float arcOffset(float s,float seed) {
      float stepAt=s*17.;
      float coarse=mix(hash(floor(stepAt)+seed),hash(floor(stepAt)+seed+1.),fract(stepAt));
      float fine=mix(hash(floor(stepAt*2.7)+seed),hash(floor(stepAt*2.7)+seed+1.),fract(stepAt*2.7));
      return (.029*(coarse-.5)+.014*(fine-.5))*sin(clamp(s,0.,1.)*3.1416);
    }

    vec2 filament(vec2 p,vec2 origin,vec2 target,float seed,float branch) {
      vec2 d=target-origin;
      float lengthAxis=max(length(d),.003);
      vec2 unit=d/lengthAxis;
      vec2 rel=p-origin;
      float s=dot(rel,unit)/lengthAxis;
      if(s<0. || s>1.) return vec2(0.);
      float offset=arcOffset(s,seed);
      float dissolve=1.;
      if(branch>0.) {
        float fork=.28+branch*.12;
        offset+=branch*.024*max(0.,s-fork)*5.;
        dissolve=smoothstep(fork,fork+.03,s)*(1.-smoothstep(.72,.97,s))*.55;
      }
      float dist=abs(dot(rel,vec2(-unit.y,unit.x))-offset);
      return vec2(exp(-dist*(branch>0.?770.:930.)),exp(-dist*117.))*dissolve;
    }

    void main() {
      vec2 p=view.xy+uv*view.zw;
      float gain=smoothstep(0.,.20,progress)*(1.-smoothstep(.71,1.,progress));
      float beat=exp(-pow((progress-.58)*10.,2.));
      vec2 waist=p-meeting;
      float distanceToMeeting=length(waist*vec2(.76,1.49));
      float bloom=exp(-distanceToMeeting*14.);
      float bound=1.-smoothstep(.50,.66,length((uv-.5)*vec2(.87,1.02)));
      float v1=volume(p,sourceA,meeting,2.1);
      float v2=volume(p,sourceB,meeting,6.6);
      float fine1=0.,fine2=0.;
      if(quiet<.5){
        fine1=volume(p+vec2(0.,.021),sourceA,meeting,8.05);
        fine2=volume(p-vec2(0.,.014),sourceB,meeting,4.2);
      }
      float pause=quiet>.5?.54:1.;
      float alpha=min(.92,(v1+v2)*.74+(fine1+fine2)*.28)*gain;
      vec3 energy=(colorA*v1+colorB*v2)*.99+vec3(1.,.75,.50)*(v1*v1+v2*v2)*.48;
      energy+=(colorA*fine1+colorB*fine2)*.22;
      vec3 joined=mix(colorA,colorB,.43);
      float billow=grain(p*vec2(7.5,8.6)+vec2(-.21*t,.14*t),.30);
      float hot=bloom*beat*(.34+.23*rivals)*pause;
      hot*=.40+billow*.78;
      float texture=grain(p*vec2(5.,9.)+vec2(t*.06,-t*.11),.56);
      hot*=mix(.48,1.,texture);
      energy=energy*gain+mix(joined,vec3(1.,.83,.56),.43)*hot;
      alpha+=hot*.78;

      if(style>1.5 && style<2.5) {
        float load=smoothstep(.19,.44,progress)*(1.-smoothstep(.67,.89,progress));
        float event=fract(t*5.2);
        float pulse=(.28+.72*(1.-smoothstep(.18,.83,event)))*load*pause;
        float seed=floor(t*5.2)*12.;
        vec2 strike=filament(p,sourceB,meeting,seed,0.);
        strike+=filament(p,sourceB,meeting,seed,1.);
        strike+=filament(p,sourceB,meeting,seed+14.,2.)*.52;
        energy+=pulse*(strike.x*vec3(1.,.91,.64)+strike.y*.47*colorB);
        alpha+=pulse*(strike.x*.91+strike.y*.43);
      }

      if(style>2.5) {
        float veil=smoothstep(.51,.80,progress)*(1.-smoothstep(.85,1.,progress));
        float shadow=exp(-distanceToMeeting*10.)*veil*texture*.68;
        energy=mix(energy,vec3(.10,.066,.073)*shadow,min(.76,shadow));
        alpha+=shadow;
      }

      vec2 floorUV=(p-floorAt)*vec2(2.4,8.1);
      float stone=texture2D(material,fract(vec2(p.x*3.7,p.y*16.))).b;
      float sheen=exp(-dot(floorUV,floorUV)*5.5)*gain*(.24+.32*beat)*(.28+stone*.72);
      energy+=joined*sheen*.54;
      alpha+=sheen*.40;

      if(quiet<.5 && distanceToMeeting<.49){
        vec2 lattice=p*vec2(82.,71.)+vec2(-t*1.35,t*3.1);
        vec2 bucket=floor(lattice);
        float token=dot(bucket,vec2(2.1,13.43));
        vec2 offset=vec2(hash(token+3.),hash(token+7.))*.61+.2;
        vec2 trail=(fract(lattice)-offset)*vec2(1.35,.67);
        float spark=smoothstep(.91,1.,hash(token))*(1.-smoothstep(.024,.18,length(trail)));
        spark*=gain*exp(-distanceToMeeting*8.)*(.25+.75*beat);
        energy+=spark*mix(joined,vec3(1.,.86,.55),.66);
        alpha+=spark*.85;
      }
      alpha=min(.95,max(alpha,max(energy.r,max(energy.g,energy.b))*.86));
      gl_FragColor=vec4(min(energy,vec3(alpha)),alpha)*bound;
    }`;

  const meshVertex = `
    attribute vec3 position, normal;
    attribute vec2 mapping;
    attribute float medium;
    uniform vec4 view, pose;
    uniform vec2 anchor;
    uniform float size, bend;
    varying vec3 vNormal, vPosition;
    varying vec2 vMap;
    varying float vMedium;
    mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    void main(){
      vec3 p=position, n=normal;
      float span=max(0.,p.x);
      float fold=bend*(.59+span*.43);
      p.xz=rotate(fold)*p.xz; n.xz=rotate(fold)*n.xz;
      p.y+=sin(bend)*span*.15;
      p.x*=pose.x; n.x*=pose.x;
      p.xz=rotate(pose.y)*p.xz; n.xz=rotate(pose.y)*n.xz;
      p.yz=rotate(pose.z)*p.yz; n.yz=rotate(pose.z)*n.yz;
      p.xy=rotate(pose.w)*p.xy; n.xy=rotate(pose.w)*n.xy;
      vec2 screen=anchor+p.xy*vec2(1.,-1.)*size/(1.+p.z*.36);
      vec2 point=(screen-view.xy)/view.zw;
      gl_Position=vec4(point*vec2(2.,-2.)+vec2(-1.,1.),p.z*.21,1.);
      vNormal=n; vPosition=p; vMap=mapping; vMedium=medium;
    }`;

  const meshFragment = `
    precision mediump float;
    uniform sampler2D material;
    uniform vec3 tint;
    uniform float opacity, illumination;
    varying vec3 vNormal,vPosition;
    varying vec2 vMap;
    varying float vMedium;
    void main(){
      vec3 n=normalize(vNormal);
      if(!gl_FrontFacing)n=-n;
      vec3 beam=normalize(vec3(-.48,.65,-.67));
      vec3 gold=normalize(vec3(.74,-.08,-.66));
      vec3 eye=vec3(0.,0.,-1.);
      float diff=max(0.,dot(n,beam));
      float fill=max(0.,dot(n,gold));
      float edge=pow(1.-abs(n.z),2.1);
      vec2 textureUV=fract(vMap*vec2(2.,3.)+vPosition.xz*.19);
      vec3 surface=texture2D(material,textureUV).rgb;
      float creases=pow(abs(sin((vMap.x+surface.r*.12)*33.)),12.);
      float glint=pow(max(0.,dot(n,normalize(beam+eye))),19.);
      vec3 rgb;
      if(vMedium>2.5){
        rgb=mix(tint,vec3(.95,.50,.26),.64)*(.55+.35*illumination);
      }else if(vMedium>1.5){
        float pits=surface.b*.6+surface.g*.4;
        float grooves=pow(abs(sin((vMap.x+surface.r*.026)*122.)),15.)*.12;
        vec3 steel=mix(vec3(.12,.10,.097),vec3(.43,.48,.51),pits);
        rgb=steel*(.40+.68*diff+.36*fill+grooves)+
          glint*vec3(.64,.65,.60)*(.35+illumination*.46)+
          fill*edge*tint*(.20+illumination*.35)+vec3(.10)*edge;
      }else{
        float bone=step(.5,vMedium);
        float pores=surface.r*.49+surface.g*.51;
        float capillary=pow(abs(sin((vMap.x+.024*sin(vMap.y*35.)+surface.r*.13)*55.)),22.);
        float wrinkles=pow(abs(sin((vMap.y+surface.g*.08)*131.)),16.)*.13;
        float thinness=smoothstep(.18,.84,vMap.y);
        vec3 leather=mix(vec3(.071,.030,.025),tint*.54,pores*.57);
        leather+=tint*((1.-bone)*thinness*(.09+.19*fill)+
                       (1.-bone)*(capillary*.085+wrinkles*.20));
        leather=mix(leather,vec3(.16,.095,.075)+tint*.23,bone*.86);
        rgb=leather*(.53+.66*diff+.20*fill)+
          tint*(fill*(.19+illumination*.31)+edge*.18+
            (1.-bone)*creases*.13+bone*.16*diff)+
          vec3(1.,.58,.40)*glint*(.055+.16*bone);
      }
      gl_FragColor=vec4(min(rgb,vec3(.98))*opacity,opacity);
    }`;

  const clamp = (value,min,max) => Math.min(max,Math.max(min,value));
  const mix = (a,b,f) => a+(b-a)*f;
  const point = (a,b,f) => [mix(a[0],b[0],f),mix(a[1],b[1],f)];
  const ease = (start,end,value) => {
    const f=clamp((value-start)/(end-start),0,1);
    return f*f*(3-2*f);
  };

  function program(gl, vertex, fragment) {
    const target=gl.createProgram();
    try {
      for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const shader=gl.createShader(type);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
          const reason=gl.getShaderInfoLog(shader);
          gl.deleteShader(shader);
          throw new Error(reason);
        }
        gl.attachShader(target,shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(target);
      if(!gl.getProgramParameter(target,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(target));
      return target;
    } catch (error) {
      gl.deleteProgram(target);
      throw error;
    }
  }

  function uniformLocations(gl,shader,names) {
    return Object.fromEntries(names.map(name=>[name,gl.getUniformLocation(shader,name)]));
  }

  function screenGeometry(scene, badges, rivals) {
    const area=scene.getBoundingClientRect();
    const badgesOnScreen=badges.map(badge=>badge.getBoundingClientRect());
    if(!area.height || badgesOnScreen.some(box=>!box.width))return null;
    const aspect=area.width/area.height;
    const portrait=aspect>1.3 && area.height<innerHeight*.55;
    const anchors=badgesOnScreen.map(box=>[
      (box.left-area.left+box.width*.50)/area.height,
      (box.top-area.top+box.height*.59)/area.height,
    ]);
    const [a,b]=anchors;
    const focus=point(a,b,.5);
    const inward=focus[0]<aspect*.5?1:-1;
    const spread=portrait?.145:.242;
    focus[0]=rivals?aspect*.50:clamp(focus[0]+inward*spread,.13,aspect-.13);
    focus[1]+=rivals?(portrait?-.03:.007):(portrait?.049:.044);
    const floor=[focus[0],portrait?.964:Math.min(.944,focus[1]+.077)];
    const top=Math.max(0,Math.min(a[1],b[1],focus[1],floor[1])-.24);
    const bottom=Math.min(portrait?(document.getElementById('grid').getBoundingClientRect().top-area.top)/area.height-.018:1,
      Math.max(a[1],b[1],focus[1],floor[1])+.19);
    const left=Math.max(0,Math.min(a[0],b[0],focus[0])-.27);
    const right=Math.min(aspect,Math.max(a[0],b[0],focus[0])+.27);
    const bounds=[left,top,right-left,Math.max(.05,bottom-top)];
    return {anchors, focus, floor, bounds, height:area.height, portrait};
  }

  function renderer(scene) {
    const canvas=document.createElement('canvas');
    canvas.className='connections-layer';
    canvas.setAttribute('aria-hidden','true');
    const gl=canvas.getContext('webgl',{
      alpha:true,depth:true,antialias:false,premultipliedAlpha:true,powerPreference:'low-power',
    });
    if(!gl)return null;

    let field,mesh,material,screen,observer;
    const buffers=new Map();
    const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dispose=()=>{
      observer?.disconnect();
      for(const {buffer,indices} of buffers.values()){
        gl.deleteBuffer(buffer);
        gl.deleteBuffer(indices);
      }
      if(screen)gl.deleteBuffer(screen);
      if(material)gl.deleteTexture(material);
      if(mesh)gl.deleteProgram(mesh);
      if(field)gl.deleteProgram(field);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    };
    try{
      field=program(gl,fieldVertex,fieldFragment);
      mesh=program(gl,meshVertex,meshFragment);
      material=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,material);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,48,48,0,gl.RGB,gl.UNSIGNED_BYTE,window.connectionMaterials());
      for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
      for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,filter,gl.LINEAR);
      screen=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,screen);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    }catch(error){
      dispose();
      throw error;
    }

    const fog=uniformLocations(gl,field,['material','view','sourceA','sourceB','meeting','floorAt',
      'colorA','colorB','t','progress','style','rivals','quiet']);
    const object=uniformLocations(gl,mesh,['material','view','anchor','size','bend','pose','tint','opacity','illumination']);
    const position=gl.getAttribLocation(field,'position');
    const meshAttributes=[['position',3,0],['normal',3,3],['mapping',2,6],['medium',1,8]]
      .map(([name,size,start])=>[gl.getAttribLocation(mesh,name),size,start]);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    scene.append(canvas);

    let layout, badges, link, style, rivals, longFrames=0, limited=quiet, prior;
    function fit(){
      if(!badges)return;
      layout=screenGeometry(scene,badges,rivals);
      if(!layout)return;
      const [x,y,width,height]=layout.bounds.map(value=>value*layout.height);
      canvas.style.left=x+'px';
      canvas.style.top=y+'px';
      canvas.style.width=width+'px';
      canvas.style.height=height+'px';
      const ratio=Math.min(limited?.77:1.28,Math.max(.72,devicePixelRatio),
        Math.sqrt((limited?73500:180000)/(width*height)),(limited?680:1020)/width);
      canvas.width=Math.max(1,Math.round(width*ratio));
      canvas.height=Math.max(1,Math.round(height*ratio));
      gl.viewport(0,0,canvas.width,canvas.height);
    }
    observer=new ResizeObserver(fit);
    observer.observe(scene);

    function prepare(next){
      link=next;
      rivals=link.mode==='rivalry';
      badges=link.pair.cards.map(id=>scene.querySelector('.roster-slot[data-hero="'+id+'"] .team-badge'));
      if(badges.some(badge=>!badge))return false;
      style=link.animation.startsWith('wing')?1:link.animation.startsWith('storm')?2:link.pair.id==='right-hand'?3:0;
      if(style===1||style===3){
        const geometry=window.connectionGeometry();
        const names=style===1?['wing','bat']:['link','cuffLeft','cuffRight'];
        for(const name of names){
          if(buffers.has(name))continue;
          const {vertices,indices:elements}=geometry[name];
          const buffer=gl.createBuffer(),indices=gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
          gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,elements,gl.STATIC_DRAW);
          buffers.set(name,{buffer,indices,count:elements.length});
        }
      }
      canvas.dataset.connection=link.pair.id;
      canvas.dataset.mode=link.mode;
      prior=undefined;
      fit();
      return true;
    }

    function model(name,where,size,tint,opacity,pose,fold=0){
      const shape=buffers.get(name);
      gl.bindBuffer(gl.ARRAY_BUFFER,shape.buffer);
      for(const [attribute,length,offset] of meshAttributes){
        gl.enableVertexAttribArray(attribute);
        gl.vertexAttribPointer(attribute,length,gl.FLOAT,false,36,offset*4);
      }
      gl.uniform2fv(object.anchor,where);
      gl.uniform1f(object.size,size);
      gl.uniform1f(object.opacity,opacity);
      gl.uniform4fv(object.pose,pose);
      gl.uniform1f(object.bend,fold);
      gl.uniform3fv(object.tint,tint);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,shape.indices);
      gl.drawElements(gl.TRIANGLES,shape.count,gl.UNSIGNED_SHORT,0);
    }

    function wings(a,b,focus,t,progress,gain){
      const [first,second]=link.pair.colors;
      const open=ease(.03,.46,progress);
      const retreat=ease(.72,1,progress);
      const core=point(a,focus,(rivals?.32:.67)*open);
      core[1]-=.024+.053*open;
      const spread=layout.portrait?.175:.168;
      const sweep=Math.sin(t*2.9)*.17*open;
      for(const side of [-1,1]){
        model('wing',core,spread,first,gain,[side,.14*side,.10,-.04*side],
          1.14*(1-open)+.75*retreat+sweep);
      }
      const count=quiet?3:limited?4:7;
      for(let index=0;index<count;index++){
        const stagger=index*.024;
        const travel=ease(.09+stagger,.83,progress);
        const appear=ease(.08+stagger,.23+stagger,progress)*(1-ease(.73+stagger,.97,progress));
        if(appear<.01)continue;
        const bank=(index%2?1:-1)*(.039+index*.014);
        const origin=[b[0]+Math.cos(index*2.05)*.055,b[1]+Math.sin(index*1.77)*.043];
        const rise=Math.sin(travel*Math.PI);
        const destination=rivals?point(focus,a,.24):point(focus,a,.7);
        const flight=point(origin,destination,travel);
        flight[0]+=bank*Math.sin(travel*5.3+index)*rise;
        flight[1]-=(.08+.012*index)*rise+bank*Math.sin(t*2.1+index)*.35;
        const size=(layout.portrait?.057:.049)*(1-.045*index)*(1+.22*rise);
        const tilt=Math.sin(t*3+index)*.22;
        const beat=Math.sin(t*(9.9+index*.43)+index*1.2)*.94;
        model('bat',flight,size,second,appear,[1,tilt,.20,tilt]);
        for(const side of [-1,1])
          model('wing',flight,size,second,appear,[side,tilt,.20,tilt],beat+.13);
      }
    }

    function irons(a,b,focus,t,progress,gain){
      const [warm,cold]=link.pair.colors;
      const taut=ease(.11,.59,progress);
      const collapse=ease(.60,.95,progress);
      const fall=Math.max(0,(progress-.61)/.39);
      const span=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const count=clamp(Math.round(span/.039),3,layout.portrait?14:23);
      const length=span/(count-1);
      const dilation=Math.min(layout.portrait?.081:.080,length*1.39);
      const heading=Math.atan2(a[1]-b[1],b[0]-a[0]);
      const direction=Math.sign(b[0]-a[0])||1;
      for(let index=0;index<count;index++){
        const along=index/(count-1);
        const side=along<.5?-1:1;
        const p=point(a,b,along);
        const slack=(.039-.032*taut)*Math.sin(along*Math.PI);
        const torque=(1+Math.sin(index*3.1))*.58*collapse;
        p[0]+=direction*side*collapse*(.028+Math.sin(along*Math.PI)*.091);
        p[1]+=slack+fall*fall*(.070+torque*.103);
        const bank=index%2?1.26:-.43;
        model('link',p,dilation,warm,gain*(1-collapse*.88),[1,torque*.57,bank+torque,heading+side*torque]);
      }
      if(!rivals){
        const width=layout.portrait?.104:.094;
        for(const [index,name] of ['cuffLeft','cuffRight'].entries()){
          const side=index?1:-1;
          const p=[b[0]+side*(.018+collapse*.096),b[1]-.028+side*.013+fall*fall*.122];
          model(name,p,width,cold,gain*(1-collapse*.93),
            [1,.62+side*collapse,.18+side*collapse*.48,side*(.55+fall*.94)]);
        }
        if(!limited&&collapse>.03&&collapse<.98){
          for(let index=0;index<4;index++){
            const slide=(index%2?-1:1)*fall*(.046+index*.016);
            const where=[mix(b[0],focus[0],.20)+slide,b[1]-.025+fall*fall*(.050+index*.018)];
            model('link',where,.016+index*.003,cold,gain*(1-collapse),[1,t*1.9,index,slide*16]);
          }
        }
      }
    }

    function draw(ms,progress){
      if(!layout||gl.isContextLost())return;
      if(prior!==undefined&&ms-prior<110&&ms>200&&!limited){
        longFrames=ms-prior>28?longFrames+1:Math.max(0,longFrames-1);
        if(longFrames>6){limited=true;fit();}
      }
      prior=ms;
      const t=ms/1000;
      const {anchors:[a,b],focus,floor,bounds}=layout;
      const [first,second]=link.pair.colors;
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(field);
      gl.uniform4fv(fog.view,bounds);
      gl.uniform2fv(fog.sourceA,a);
      gl.uniform2fv(fog.sourceB,b);
      gl.uniform2fv(fog.meeting,focus);
      gl.uniform2fv(fog.floorAt,floor);
      gl.uniform3fv(fog.colorA,first);
      gl.uniform3fv(fog.colorB,second);
      gl.uniform1f(fog.t,t);
      gl.uniform1f(fog.progress,progress);
      gl.uniform1f(fog.style,style);
      gl.uniform1f(fog.rivals,Number(rivals));
      gl.uniform1f(fog.quiet,Number(quiet||limited));
      gl.bindBuffer(gl.ARRAY_BUFFER,screen);
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
      gl.drawArrays(gl.TRIANGLES,0,3);
      if(style!==1&&style!==3)return;
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(mesh);
      gl.uniform4fv(object.view,bounds);
      gl.uniform1f(object.illumination,.44+.56*Math.exp(-Math.pow((progress-.58)*7,2)));
      const gain=ease(.06,.27,progress)*(1-ease(.76,1,progress));
      if(style===1)wings(a,b,focus,t,progress,gain);
      else irons(a,b,focus,t,progress,gain);
      for(const [attribute] of meshAttributes)gl.disableVertexAttribArray(attribute);
    }

    return {prepare,draw,dispose};
  }

  window.createConnectionRenderer=renderer;
})();

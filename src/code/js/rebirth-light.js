(() => {
  'use strict';
  const w = 1672;
  const h = 941;
  // Shared contours of the two pose-matched illustrations, including the gaps inside the elbows.
  const contour = 'M763 85Q752 52 782 31Q867-20 898 26Q906 55 896 95L897 148Q882 193 867 214L869 258Q890 288 963 311Q1007 314 1020 358L1022 440 1057 554Q1070 601 1044 623Q1006 655 946 685L971 786 970 941H681L687 777 714 684Q666 670 607 630Q572 615 591 556L620 455Q623 435 630 416L636 362Q646 319 696 309Q761 286 785 253L793 214Q763 188 764 147Z M687 486Q681 513 660 566L715 618 741 626 742 545Q732 515 717 485L698 458Z M966 483L987 563 945 608 920 622 921 541 935 502 954 454Z';
  const smooth = (a,b,t) => Math.min(1,Math.max(0,(t-a)/(b-a)));

  const vertex = 'attribute vec2 p;varying vec2 viewUV;void main(){viewUV=p*vec2(.5,-.5)+.5;gl_Position=vec4(p,0.,1.);}';
  const fragment = `
    precision mediump float;
    varying vec2 viewUV;
    uniform sampler2D contour;
    uniform float t, charge, flare, dust;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*4375.1453);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec2 uv=vec2(.20+viewUV.x*.60,viewUV.y);
      vec2 q=vec2((uv.x-.493)*1.78,uv.y-.44);
      float body=texture2D(contour,uv).a;
      float inner=texture2D(contour,uv+vec2(.003,.004)).a*texture2D(contour,uv-vec2(.003,.004)).a;
      float edge=clamp(body-inner,0.,1.);
      float soft=texture2D(contour,uv+vec2(.008,0.)).a+texture2D(contour,uv-vec2(.008,0.)).a+
        texture2D(contour,uv+vec2(0.,.016)).a+texture2D(contour,uv-vec2(0.,.016)).a;
      float rim=max(0.,soft*.25-body*.52);
      float drift=noise(vec2(q.x*20.+t*.42,uv.y*8.-t*.62));
      float silk=noise(q*vec2(36.,12.)+vec2(drift*2.,t*-.57));
      float heat=smoothstep(.15,.80,charge*.94+.33-abs(q.y+drift*.14)*1.2+silk*.24);
      float seam=pow(max(0.,1.-abs(sin(drift*7.4+silk*8.6+uv.y*15.-t*3.1))),5.);
      float tissue=body*charge*(heat*.69+seam*.33*heat+edge*.17);
      float mantle=pow(max(0.,1.-length(q*vec2(2.45,.95))),3.)*(charge*.25+flare*.27);
      float scatter=(rim*.27+.20*edge)*charge;
      vec2 field=q*vec2(94.,58.)+vec2(t*.15,-t*.77);
      vec2 cell=floor(field);
      float seed=hash(cell);
      vec2 offset=vec2(hash(cell+7.),hash(cell+11.))*.65+.175;
      float motes=smoothstep(.91,1.,seed)*(1.-smoothstep(.028,.095,length(fract(field)-offset)))*
        pow(.5+.5*sin(t*(1.+seed)+seed*31.),2.)*(1.-smoothstep(.2,.68,length(q*vec2(1.05,.75))));
      float dustLight=motes*max(dust*.48,charge*.76)*smoothstep(0.,.11,min(viewUV.x,1.-viewUV.x));
      float wipe=(max(body,smoothstep(.55,.89,rim))*flare);
      float alpha=min(.99,tissue*.90+scatter+mantle+wipe*.92+dustLight+dust*(rim*.12+edge*.045));
      vec3 gold=mix(vec3(.64,.23,.036),vec3(1.,.79,.36),min(1.,heat*.68+seam*.32+flare*.28));
      gold=mix(gold,vec3(1.,.90,.73),flare*.56);
      gl_FragColor=vec4(gold*(.82+dustLight*.18),alpha);
    }
  `;

  function webgl(canvas) {
    const gl = canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,depth:false});
    if (!gl) return null;
    const geometry = new Path2D(contour);
    const mask = document.createElement('canvas');
    mask.width=420;
    mask.height=236;
    const ctx = mask.getContext('2d');
    ctx.scale(mask.width/w,mask.height/h);
    ctx.fill(geometry,'evenodd');
    const program = gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    const buffer=gl.createBuffer();
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const xy=gl.getAttribLocation(program,'p');
    gl.enableVertexAttribArray(xy);
    gl.vertexAttribPointer(xy,2,gl.FLOAT,false,0,0);
    const map=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,map);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mask);
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
    for(const mode of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,mode,gl.LINEAR);
    const uniforms=['t','charge','flare','dust'].map(name=>gl.getUniformLocation(program,name));
    const fit=()=>gl.viewport(0,0,canvas.width,canvas.height);
    fit();
    let lastDraw=0;
    let slow=0;

    return {
      draw(...values){
        const now=performance.now();
        const interval=now-lastDraw;
        lastDraw=now;
        if(canvas.width>300 && values[1]>.10 && interval<100) {
          slow = interval>25 ? slow+1 : Math.max(0,slow-1);
          if(slow>=10) {
            canvas.width=280;
            canvas.height=Math.round(canvas.width*h/(w*.60));
            fit();
          }
        }
        values.forEach((value,index)=>gl.uniform1f(uniforms[index],value));
        gl.drawArrays(gl.TRIANGLES,0,3);
      },
      dispose(){
        gl.deleteTexture(map);
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      },
    };
  }

  function flat(canvas,quiet) {
    const ctx=canvas.getContext('2d');
    if(!ctx)return {draw(){},dispose(){}};
    const silhouette=new Path2D(contour);
    ctx.scale(canvas.width/(w*.60),canvas.height/h);
    ctx.translate(-w*.20,0);
    return {
      draw(time,charge,flare,dust) {
        ctx.clearRect(0,0,w,h);
        if(charge || flare) {
          ctx.save();
          ctx.clip(silhouette,'evenodd');
          const spread=ctx.createRadialGradient(826,420,48,826,420,610);
          spread.addColorStop(0,'#ffecbc');
          spread.addColorStop(.58,'#ed9a36');
          spread.addColorStop(1,'#763b0a');
          ctx.globalAlpha=Math.min(.99,charge*.60+flare*.78);
          ctx.fillStyle=spread;
          ctx.fillRect(0,0,w,h);
          const height=140+510*smooth(0,5,time);
          const wave=ctx.createLinearGradient(0,height-175,0,height+175);
          wave.addColorStop(0,'#fff6cf00');
          wave.addColorStop(.46,'#fff6cfb0');
          wave.addColorStop(1,'#fff6cf00');
          ctx.globalAlpha=charge*.72;
          ctx.fillStyle=wave;
          ctx.fillRect(0,0,w,h);
          ctx.restore();
        }
        ctx.fillStyle='#ffdd8f';
        for(let i=0;i<22&&!quiet;i++){
          const step=(i*.333+time*.13)%1;
          ctx.globalAlpha=Math.sin(step*Math.PI)*Math.max(dust*.46,charge*.6);
          ctx.fillRect(490+(i*137)%676,785-step*(500+i*8),1.7+i%3,1.3+i%2);
        }
        ctx.globalAlpha=1;
      },
      dispose(){},
    };
  }

  window.createRebirthLight=(canvas,quiet)=>{
    const compact=matchMedia('(max-width: 700px)').matches;
    canvas.width=compact || quiet ? 292 : 384;
    canvas.height=Math.round(canvas.width*h/(w*.60));
    if(!quiet){
      const effect=webgl(canvas);
      if(effect)return effect;
      const replacement=canvas.cloneNode();
      canvas.replaceWith(replacement);
      canvas=replacement;
    }
    return flat(canvas,quiet);
  };
})();

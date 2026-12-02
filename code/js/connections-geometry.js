(() => {
  'use strict';

  const tau = 2 * Math.PI;
  const mix = (a,b,t) => a.map((v,i) => v+(b[i]-v)*t);
  const delta = (a,b) => a.map((v,i) => v-b[i]);
  const unit = vector => {
    const length = Math.hypot(...vector);
    return length < .00001 ? [0,0,1] : vector.map(v=>v/length);
  };
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

  function surface(mesh, columns, rows, point, material) {
    const vertices = Array.from({length:rows+1},(_,y) =>
      Array.from({length:columns+1},(_,x) => {
        const u=x/columns,v=y/rows;
        const position=point(u,v);
        const horizontal=delta(point(u+.0001,v),point(u-.0001,v));
        const vertical=delta(point(u,v+.0001),point(u,v-.0001));
        return [...position,...unit(cross(horizontal,vertical)),u,v,material];
      }));
    const start=mesh.vertices.length/9;
    for(const row of vertices) for(const vertex of row) mesh.vertices.push(...vertex);
    for(let y=0;y<rows;y++){
      for(let x=0;x<columns;x++){
        const a=start+y*(columns+1)+x, d=a+columns+1;
        mesh.indices.push(a,a+1,d+1,a,d+1,d);
      }
    }
  }

  function tendon(mesh,start,end,radius) {
    const direction=unit(delta(end,start));
    const a=unit(cross(direction,[0,0,1]));
    const b=cross(direction,a);
    surface(mesh,8,3,(u,v)=>{
      const center=mix(start,end,v);
      const taper=radius*(1-.82*v);
      return center.map((coord,i)=>coord+taper*(a[i]*Math.cos(tau*u)+b[i]*Math.sin(tau*u)));
    },1);
  }

  function wing() {
    // Radial bones tension the leather between each digit. The rim bows inwards
    // under load, and the membrane bulges between the fingers in depth.
    const wrist=[.23,.10,.018];
    const rim=[
      [.07,.02,.038],[.25,.35,.028],[.60,.53,-.075],[1,.55,-.14],
      [.88,.075,-.21],[.64,-.20,-.11],[.37,-.31,-.025],[.09,-.18,.038],
    ];
    const mesh={vertices:[],indices:[]};
    for (let i=0;i<rim.length-1;i++){
      surface(mesh,9,7,(u,v)=>{
        const edge=mix(rim[i],rim[i+1],u);
        const bow=Math.sin(Math.PI*Math.max(0,Math.min(1,u)));
        const inset=(i<3?.08:.35)*bow;
        const membrane=mix(wrist,mix(edge,wrist,inset),.006+.994*v);
        membrane[2]+=.147*bow*Math.sin(Math.PI*v);
        membrane[1]+=bow*Math.sin(Math.PI*v)*.038*Math.sin(i+v*3.1);
        return membrane;
      },0);
    }
    const shoulder=[0,0,0],elbow=[.115,-.025,-.03];
    tendon(mesh,shoulder,elbow,.048);
    tendon(mesh,elbow,wrist,.035);
    for(const [index,tip] of rim.entries()){
      const joint=mix(wrist,tip,.58);
      joint[2]+=.027;
      tendon(mesh,wrist,joint,.021-index*.0009);
      tendon(mesh,joint,tip,.010);
    }
    tendon(mesh,wrist,[.19,.25,.10],.026);
    return mesh;
  }

  function oval(mesh,center,radii,material) {
    surface(mesh,14,9,(u,v)=>{
      const lon=u*tau,lat=Math.PI*v;
      return [
        center[0]+radii[0]*Math.cos(lon)*Math.sin(lat),
        center[1]+radii[1]*Math.cos(lat),
        center[2]+radii[2]*Math.sin(lon)*Math.sin(lat),
      ];
    },material);
  }

  function bat() {
    const mesh={vertices:[],indices:[]};
    oval(mesh,[0,-.06,0],[.15,.33,.13],1);
    oval(mesh,[0,.20,.02],[.13,.15,.125],1);
    tendon(mesh,[-.09,.24,.055],[-.14,.47,.008],.046);
    tendon(mesh,[.09,.24,.055],[.14,.47,.008],.046);
    oval(mesh,[-.049,.229,-.093],[.023,.018,.026],3);
    oval(mesh,[.049,.229,-.093],[.023,.018,.026],3);
    return mesh;
  }

  function link() {
    const mesh={vertices:[],indices:[]};
    surface(mesh,38,10,(u,v)=>{
      const angle=tau*u,theta=tau*v;
      const cosine=Math.cos(angle),sine=Math.sin(angle);
      const straight=.245*Math.tanh(cosine*8);
      const radius=.250+.081*Math.cos(theta);
      return [straight+radius*cosine,radius*sine,.086*Math.sin(theta)];
    },2);
    return mesh;
  }

  function cuff(start,end) {
    const mesh={vertices:[],indices:[]};
    surface(mesh,25,14,(u,v)=>{
      const angle=start+(end-start)*u,theta=tau*v;
      const beveled=coord=>Math.sign(coord)*Math.abs(coord)**.53;
      const radius=.66+.149*beveled(Math.cos(theta));
      return [radius*Math.cos(angle),radius*Math.sin(angle),.254*beveled(Math.sin(theta))];
    },2);
    for(const [index,phase] of [start,start+.24,end-.20,end].entries()){
      const center=[.67*Math.cos(phase),.67*Math.sin(phase),index===0||index===3?-.205:-.24];
      oval(mesh,center,index===0||index===3?[.159,.163,.15]:[.075,.075,.061],2);
    }
    return mesh;
  }

  let meshes;
  window.connectionGeometry = () => {
    meshes ??= Object.fromEntries(Object.entries({
      wing:wing(),bat:bat(),link:link(),cuffLeft:cuff(.16,Math.PI-.085),
      cuffRight:cuff(Math.PI+.085,tau-.16),
    }).map(([name,{vertices,indices}])=>[name,{vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}]));
    return meshes;
  };
})();

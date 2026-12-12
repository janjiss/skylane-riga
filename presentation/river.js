import {
  Mesh,
  ShaderMaterial,
  PlaneGeometry,
  Vector3,
  clock,
  paintTexture,
  waterDistance,
} from './engine.js'

// A low-resolution map gives us the actual banks and lamp positions without
// a second scene render. R is the shore distance, G/B are warm and cool light.
function reflections(lamps) {
  const map = paintTexture(1024, 1536, (ctx, w, h) => {
    const pixels = ctx.createImageData(w, h)
    const rgba = pixels.data
    for (let z = 0; z < h; z++) {
      for (let x = 0; x < w; x++) {
        const i = (z * w + x) * 4
        rgba[i] = 128 + waterDistance((x - w / 2 + 0.5) * 10, (z - h / 2 + 0.5) * 10) * 2
        rgba[i + 3] = 255
      }
    }
    for (const { x, y, z, color } of lamps) {
      if (y < 150 || y > 490 || waterDistance(x, z) > 160) continue
      const u = Math.floor(x / 10 + w / 2),
        v = Math.floor(z / 10 + h / 2)
      if (u < 0 || u >= w || v < 0 || v >= h) continue
      rgba[(v * w + u) * 4 + (color[0] > color[2] ? 1 : 2)] += 104
    }
    ctx.putImageData(pixels, 0, 0)
  })
  map.flipY = false
  map.colorSpace = ''
  map.anisotropy = 1
  return map
}

export function river(game) {
  const boat = new Vector3(0, 0, 0),
    heading = new Vector3()
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: reflections(game.world.city.lamps) },
      uTime: clock.uTime,
      uPilot: { value: game.player.pos },
      uBoat: { value: boat },
      uHeading: { value: heading },
    },
    vertexShader: `
      varying vec3 vW;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        vW=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 vW;
      uniform sampler2D uMap;
      uniform float uTime;
      uniform vec3 uPilot,uBoat,uHeading;
      vec3 field(vec2 p){return texture2D(uMap,p/vec2(10240.,15360.)+.5).rgb;}
      float hash(vec2 p){
        vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float wave(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 p=vW.xz;
        vec3 here=field(p);
        if(here.r>.88)discard;
        float range=length(cameraPosition-vW);
        vec3 view=normalize(vW-cameraPosition);
        float t=uTime;
        float n=wave(p*vec2(.042,.23)+vec2(.17*t,.68*t));
        float n2=wave(p*vec2(.1,.6)+vec2(-.29*t,.9*t));
        float chop=n*.65+n2*.35;
        float fr=pow(1.-abs(view.y),3.);
        vec3 dark=vec3(.009,.044,.069);
        vec3 col=mix(dark,vec3(.086,.145,.25),fr)*(.57+.84*chop);
        // Trace the view direction back up to lights on two levels of the city.
        vec2 slope=view.xz/max(.14,abs(view.y));
        vec2 jitter=vec2(n-.5,n2-.5)*vec2(14.,21.);
        vec3 low=field(p+slope*68.+jitter);
        vec3 high=field(p+slope*146.+1.7*jitter);
        vec2 shine=low.gb+.46*high.gb;
        col*=1.-.4*smoothstep(.45,.7,low.r);
        col+=(vec3(1.,.51,.19)*shine.x+vec3(.19,.62,1.)*shine.y)*(.24+1.6*smoothstep(.52,.81,chop));
        col+=vec3(.16,.33,.41)*smoothstep(.72,.95,chop)*(.3+fr);
        col+=vec3(.04,.12,.12)*smoothstep(.415,.51,here.r)*n;
        vec2 offset=p-uPilot.xz;
        float height=max(0.,uPilot.y-vW.y);
        float radius=2.+.13*height;
        col*=1.-.54*exp(-dot(offset,offset)/(radius*radius)-height*.03);
        // Pressure ripples under Bruno's fixed hover-barge and a widening
        // wake in the direction opposite the moving barge's velocity.
        float d=length((p-vec2(466.,2150.))*vec2(1.7,.67));
        col*=1.-.37*(1.-smoothstep(14.,30.,d));
        col+=vec3(.028,.095,.102)*exp(-abs(d-28.)*.14)*(.5+.5*sin(d*1.6-t*2.+n*5.));
        if(uBoat.y>0.){
          vec2 b=p-uBoat.xz;
          float aft=-dot(b,uHeading.xz);
          float side=abs(dot(b,uHeading.zx*vec2(-1,1)));
          float foam=exp(-abs(side-9.-.20*aft+n*4.)*.24)*smoothstep(-25.,10.,aft)*(1.-smoothstep(25.,136.,aft));
          col+=vec3(.31,.58,.64)*foam*n2;
        }
        col=mix(col,vec3(.065,.127,.21),smoothstep(240.,1830.,range));
        float bank = smoothstep(.49,.84,here.r + .09*(n-.5));
        gl_FragColor=vec4(col,1.-bank);
      }`,
  })
  const mesh = new Mesh(new PlaneGeometry(10240, 15360).rotateX(-Math.PI / 2), material)
  mesh.name = 'Daugava'
  mesh.renderOrder = -1
  mesh.position.y = game.world.groundHeight(0, 0) - 0.12
  game.world.group.add(mesh)
  return () => {
    const act = game.campaign.act2
    boat.y = 0
    if (act.barge) {
      boat.copy(act.barge.group.position)
      boat.y = 1
      heading.copy(act.bargeVel).normalize()
    }
  }
}

import { fitBoots } from './footwear.js'
import {
  shade,
  paintTexture,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
} from './engine.js'

// Work inside the existing HDR passes. The graphics presets still control
// resolution, bloom, shafts, colour grading and grain.
export function nightLighting(game) {
  const { grade, bloom } = game.post
  bloom.threshold = 0.98
  bloom.strength = 0.54
  bloom.radius = 0.39
  grade.material.fragmentShader = grade.material.fragmentShader
    .replace(
      'vec3 g = s;',
      `
      // Separate sodium lamps from the indigo sky and blue-green lower decks.
      float neutral = 1.0 - smoothstep(0.06, 0.36, abs(s.r-s.b) + abs(s.g-s.b));
      float night = smoothstep(0.015, 0.22, l) * (1.0 - smoothstep(0.37, 0.78, l));
      vec3 g = s * mix(vec3(1.), vec3(.73, 1.08, 1.33), neutral * night);
      g += vec3(.002,.011,.029) * (1.0 - smoothstep(.08,.38,l));
      g = mix(vec3(l), g, 1.16);
    `,
    )
    .replace('n * uGrain', 'n * (uGrain * 0.38)')
    .replace('uVignette * smoothstep', 'uVignette * 0.75 * smoothstep')
  game.sky.material.fragmentShader = game.sky.material.fragmentShader.replace(
    'gl_FragColor = vec4(col, 1.0);',
    `
      // Soft twilight reflected by the lower cloud layer, strongest in the west.
      float bank = exp(-abs(d.y - 0.085) * 6.5);
      float west = clamp(0.48 - dot(d.xz, vec2(0.35,0.42)), 0.0, 1.0);
      col *= mix(vec3(.44,.67,1.35), vec3(.90,.82,1.12), bank);
      col += vec3(.29,.048,.045) * bank * west * (.4 + col.r * 4.);
      gl_FragColor = vec4(col, 1.0);
    `,
  )
  const hemi = game.scene.children.find((light) => light.isHemisphereLight)
  hemi.color.set(0xa6dfff)
  hemi.groundColor.set(0x90627c)
  hemi.intensity = 0.92
  const key = game.scene.children.find((light) => light.isDirectionalLight)
  key.color.set(0xffdac0)
  key.intensity = 1.38
}

export function lightBuildings(world) {
  const seen = new Set()
  world.group.traverse(({ material }) => {
    if (!material?.fragmentShader || seen.has(material)) return
    seen.add(material)
    material.fragmentShader = material.fragmentShader
      .replace(
        'vec3 wc = windowColour(r2, quarter);',
        `
        vec3 wc = windowColour(r2, quarter);
        wc *= wc.r > wc.b ? vec3(1.42,1.06,.78) : vec3(.72,1.18,1.55);
      `,
      )
      .replace(
        'if (fromTop < 1.0) row = 3.0;',
        `// Change the bay spacing and cornice cadence from tower to tower.
        if (style == 12 && topY - baseY > 50.) {
          float variant = h21(vec2(seed,13.4));
          float repeat = variant > .66 ? 6. : variant > .33 ? 3. : 5.;
          row = mod(ci.x+floor(seed), repeat) < 1. || mod(ci.y,repeat+2.) < 1.
            ? 2. : mod(ci.x+floor(ci.y/3.)+floor(seed),3.) > 1.5 ? 1. : 0.;
          if (variant < .3 && mod(floor(fromTop), 9.) == 1.) row = 3.;
        }
        if (fromTop < 1.0) row = 3.0;`,
      )
      .replace('vNeon * (edge + rim) * 2.4', 'vNeon * (edge + rim) * 2.95')
      .replace(
        'col += skyColor(reflect(V, n)) * wet * 0.35;',
        `
        col += skyColor(reflect(V, n)) * wet * .45;
        vec2 inset = (.5 - abs(vLocal.xz)) * vSize.xz;
        float kerb = min(inset.x,inset.y);
        col *= .67 + .33*smoothstep(.4,2.,kerb);
        col += vec3(.084,.094,.1)*(1.-smoothstep(.34,.52,kerb));
        vec2 bay = abs(fract((lp.xz + seed)/vec2(12.,18.))-.5);
        float grille = (1.-smoothstep(.22,.24,bay.x))*(1.-smoothstep(.13,.14,bay.y));
        grille *= smoothstep(3.,6.,kerb)*step(.64,fract(seed*.32));
        col = mix(col, vec3(.017,.026,.037)+vec3(.062)*step(.1,cos(lp.y*11.)),grille);
      `,
      )
      .replace(
        'vec3 top = cloudTopH(skylineHere());',
        `
        vec3 top = cloudTopH(skylineHere()) * vec3(.52,1.1,1.58);
      `,
      )
  })
}

// The same skinned meshes and mocap clips carry cloth patterns in rest
// coordinates. No extra skeletons, texture fetches or per-person draw calls.
export function lightCrowd(crowd) {
  crowd.near.forEach(fitBoots)
  for (const { material } of crowd.meshes) {
    if (!material.uniforms.uZoneMean) continue
    material.vertexShader =
      'varying vec4 vWardrobe;\n' +
      material.vertexShader.replace(
        'vec3 col = aCol.rgb;',
        `
        vec3 col = aCol.rgb;
        // Give the shoe sole clearance above tiled decks. Keep seated hips
        // at the original height while lifting the feet below the knees.
        p.y += .028 * (c0 == 6 || c0 == 7 ? 1.-smoothstep(.13,.44,p.y) : 1.);
        vWardrobe = vec4(position.xy, float(zone), hash(seed * 1.73));
      `,
      )
    material.fragmentShader =
      'varying vec4 vWardrobe;\n' +
      material.fragmentShader.replace(
        'gl_FragColor = vec4(col, 1.0);',
        `
        vec3 V = normalize(cameraPosition - vW);
        float wrap = clamp(dot(n,vec3(-.63,.69,.36))*.6+.42,0.,1.);
        float edge = pow(1.0 - clamp(dot(V,n),0.,1.), 3.0);
        float zone = floor(vWardrobe.z + .5);
        float skin = float(zone == 0. || zone == 10.);
        vec3 light = vec3(.115,.12,.17) + vec3(.50,.34,.23)*wrap;
        light += vec3(.13,.04,.018) * skin * (1.-wrap);
        col = col * .77 + vColor * light;
        col *= 1.0 - .29 * skin;
        float fabric = 1.-smoothstep(.0,.8,vWardrobe.y);
        col *= 1.0 - .40*fabric;
        if (zone == 1.) {
          vec2 uv = vWardrobe.xy;
          float close = 1. - smoothstep(.005,.042,fwidth(uv.y));
          // Reflective tape, fine pinstripes or a colour-blocked jacket.
          float trim = smoothstep(.925,.99,cos(uv.y * 47.));
          if (vWardrobe.w < .28) col += vec3(.025,.22,.24)*trim*close;
          else if (vWardrobe.w < .52) col *= 1. + close*.22*cos(uv.x*143.);
          else if (vWardrobe.w < .77) col *= mix(vec3(.5,.8,1.),vec3(1.25,1.08,.96),smoothstep(1.15,1.17,uv.y));
        }
        if (zone == 3.) {
          vec3 leather = vWardrobe.w < .32 ? vec3(1.,.51,.27) :
            vWardrobe.w < .64 ? vec3(.38,.47,.66) : vec3(.6,.81,1.);
          col *= mix(vec3(1.46),leather,smoothstep(.021,.036,vWardrobe.y));
        }
        float gloss = zone == 4. ? .12 : skin * .065;
        col += gloss * pow(max(0.,dot(n,normalize(V+vec3(-.5,.75,.35)))),18.);
        col += edge * mix(vec3(.018,.074,.115),vec3(.14,.060,.024),wrap);
        gl_FragColor = vec4(col, 1.0);
      `,
      )
    material.needsUpdate = true
  }
}

// Nearby cars use one instanced material across the whole traffic pool.
export function trafficLights(traffic) {
  const { body, lights } = traffic.meshes.car
  shade(body.material, 'traffic', (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 viewDir = normalize(vViewPosition);
      float edge = pow(1.0 - max(0.,dot(normal,viewDir)), 2.0);
      float glass = 1.0 - smoothstep(.075,.20,vSurf.x);
      float bodywork = 1.0 - smoothstep(.40,.65,vSurf.x);
      vec3 R = reflect(-viewDir, normal);
      float strip = 1.0 - smoothstep(.01,.12,abs(R.y-.19));
      outgoingLight += diffuseColor.rgb * .24 * bodywork;
      outgoingLight += vec3(.09,.28,.44) * (strip*.68+edge*.6) * (glass + bodywork*.54);
      #include <opaque_fragment>
    `,
    )
  })
  lights.material.vertexShader = lights.material.vertexShader.replace(
    '3.5 : aKind < 1.5 ? 2.6 : 2.0',
    '5.0 : aKind < 1.5 ? 4.25 : 3.2',
  )
}

// One instanced quad per nearby person, drawn together. Follow the same
// curved paths and evasive offsets as the motion-captured characters.
export function footShadows(game) {
  const capacity = 384
  const map = paintTexture(64, 64, (ctx) => {
    const ramp = ctx.createRadialGradient(32, 32, 1, 32, 32, 32)
    ramp.addColorStop(0, 'rgba(0,0,0,.76)')
    ramp.addColorStop(0.42, 'rgba(0,0,0,.41)')
    ramp.addColorStop(1, 'transparent')
    ctx.fillStyle = ramp
    ctx.fillRect(0, 0, 64, 64)
  })
  const shadows = new InstancedMesh(
    new PlaneGeometry(1.05, 1.56).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }),
    capacity,
  )
  shadows.name = 'pedestrian-contact-shadows'
  shadows.frustumCulled = false
  shadows.count = 0
  game.scene.add(shadows)
  const base = new Object3D()
  const position = {}
  return (crowd) => {
    let count = 0
    for (const id of crowd.packed) {
      if (crowd.slotNear[id] < 0) continue
      game.pedestrians.positionOf(crowd.items[id], game.time, position)
      const { x, y, z } = position
      base.position.set(x + crowd.data.aReact[id * 4], y + 0.046, z + crowd.data.aReact[id * 4 + 1])
      const range = base.position.distanceTo(game.camera.position)
      if (range > 36) continue
      base.scale.setScalar(Math.min(1, (36 - range) / 9) * crowd.data.aAnim[id * 4 + 3])
      base.updateMatrix()
      shadows.setMatrixAt(count++, base.matrix)
      if (count === capacity) break
    }
    shadows.count = count
    shadows.visible = count > 0
    if (count) shadows.instanceMatrix.needsUpdate = true
  }
}

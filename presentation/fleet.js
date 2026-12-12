import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  TorusGeometry,
  clock,
  mergeGeometries,
  paintTexture,
  shade,
} from './engine.js'

// World-space reflections move with the vehicle and stay put when the
// camera orbits. The local mask follows panel seams on the actual body.
function finish(material, glass, worn) {
  shade(material, 'finish-' + glass + worn, (shader) => {
    shader.uniforms.uCityTime = clock.uTime
    shader.vertexShader =
      'varying vec3 vPanel;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vPanel = position;',
      )
    shader.fragmentShader =
      'uniform float uCityTime; varying vec3 vPanel;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 N = normalize(normal * mat3(viewMatrix));
        vec3 V = normalize(vViewPosition * mat3(viewMatrix));
        vec3 R = reflect(-V,N);
        float edge = pow(clamp(1.0-dot(N,V),0.,1.), 2.8);
        float line = R.y + .09*R.x + .028*sin(R.x*8. + R.z*3.);
        float ribbon = 1. - smoothstep(.016,.09,abs(line-.35));
        float sodium = 1. - smoothstep(.012,.065,abs(line+.075));
        vec3 world = cameraPosition - vViewPosition * mat3(viewMatrix);
        float street = R.x*8. + R.z*5. + dot(world.xz,vec2(.024,.017));
        float pane = .36 + .64*smoothstep(.04,.13,abs(fract(street)-.5));
        vec3 skyline = vec3(.06,.45,.79) * (ribbon*.37 + edge*.49);
        skyline += vec3(1.,.28,.085) * sodium * pane * .30;
        skyline += vec3(.23,.46,.74) * smoothstep(.03,.94,R.y) * .19;
        // A broad travelling reflection, broken by the ribs of the market roof.
        vec2 roof = (world.xz + R.xz * 6.) * mat2(.991,-.133,.133,.991);
        float canopy = 1.-smoothstep(42.,65.,abs(roof.y-545.));
        canopy *= 1.-smoothstep(180.,220.,abs(roof.x-650.));
        canopy *= 1.-smoothstep(226.,250.,world.y);
        float ribs = 1.-smoothstep(.025,.16,abs(fract(roof.x*.08)-.5));
        float sky = smoothstep(.1,.8,R.y);
        skyline += vec3(.91,.59,.31)*canopy*ribs*(.21+.42*sky);
        skyline += vec3(.17,.26,.45)*(1.-canopy)*sky*smoothstep(.15,.83,cos(street*.7));
        vec3 P = vPanel;
        ${
          glass
            ? `
          float border = 1.-smoothstep(.68,.76,P.y);
          outgoingLight = outgoingLight*.18 + vec3(.003,.012,.021) + skyline*(.21+.34*edge);
          outgoingLight *= 1.-.7*border;
        `
            : `
          float side = smoothstep(.75,.94,abs(P.x));
          float stripe = smoothstep(.51,.525,P.y) * (1.-smoothstep(.594,.611,P.y)) * side;
          float vent = smoothstep(.62,.67,P.y) * (1.-smoothstep(.81,.825,P.y)) * side;
          vent *= smoothstep(.98,1.,P.z) * (1.-smoothstep(1.51,1.52,P.z));
          vent *= step(.44,fract((P.z - P.y*.55)*7.5));
          float flash = pow(max(0.,dot(R,normalize(vec3(.4,.69,.34)))),8.);
          float key = .16 + .40*max(0.,dot(N,vec3(-.64,.62,.45)));
          outgoingLight = outgoingLight*.66 + diffuseColor.rgb * (key+flash*.42);
          outgoingLight *= 1. - vent*.78;
          outgoingLight = mix(outgoingLight,vec3(.92,.68,.38),stripe*.87);
          outgoingLight += skyline * ${worn ? '.39' : '.63'};
          outgoingLight += vec3(.055,.085,.12) * edge;
          outgoingLight += vec3(.04,.19,.3) * side * pow(max(0.,cos(P.z*1.25+uCityTime*1.3)),8.);
        `
        }
        #include <opaque_fragment>
      `,
      )
  })
}

// Merge the diffuser, fins, turbine shrouds and sills into one mesh per
// silhouette. Only the near LOD needs them.
const kits = new Map()
const trim = new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.54 })
shade(trim, 'machined', (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    outgoingLight += diffuseColor.rgb * (.30 + .55 * max(normal.y,0.));
    #include <opaque_fragment>
  `,
  )
})
const platePlane = new PlaneGeometry(0.44, 0.135)

function kit(type, meta) {
  if (kits.has(type)) return kits.get(type)
  const dark = 0x18202d,
    alloy = 0x8799aa,
    graphite = 0x364455,
    brass = 0xf6a039
  const parts = [],
    leds = []
  function add(geo, color, x, y, z) {
    geo.translate(x, y, z)
    if (color === null) return leds.push(geo)
    const rgb = new Color(color)
    const values = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < values.length; i += 3) rgb.toArray(values, i)
    geo.setAttribute('color', new BufferAttribute(values, 3))
    parts.push(geo)
  }
  const bar = (color, x, y, z, w, h, d, angle = 0) =>
    add(new BoxGeometry(w, h, d).rotateZ(angle), color, x, y, z)
  const rear = meta.length / 2,
    half = meta.width / 2
  const [offset, height] = meta.nozzles[0]
  bar(dark, 0, height - 0.02, rear - 0.056, 1.73, 0.315, 0.16)
  bar(graphite, 0, height + 0.152, rear - 0.044, 1.7, 0.037, 0.14)
  bar(alloy, 0, height + 0.168, rear + 0.023, 1.56, 0.012, 0.016)
  bar(dark, 0, 0.345, rear - 0.15, 1.74, 0.092, 0.29)
  bar(graphite, 0, 0.32, rear - 0.08, 1.83, 0.036, 0.2)
  for (let i = -3; i <= 3; i++) bar(graphite, i * 0.177, 0.298, rear - 0.12, 0.024, 0.125, 0.31)
  for (const sign of [-1, 1]) {
    const x = sign * offset
    add(
      new CylinderGeometry(0.145, 0.168, 0.17, 24).rotateX(Math.PI / 2),
      alloy,
      x,
      height,
      rear + 0.068,
    )
    add(
      new CylinderGeometry(0.122, 0.135, 0.105, 24).rotateX(Math.PI / 2),
      dark,
      x,
      height,
      rear + 0.112,
    )
    add(new TorusGeometry(0.106, 0.011, 5, 28), null, x, height, rear + 0.167)
    for (let j = 0; j < 4; j++)
      bar(
        j === 0 ? brass : graphite,
        sign * 0.705,
        height + 0.092 - j * 0.055,
        rear + 0.036,
        0.2,
        0.027,
        0.039,
      )
    bar(null, sign * 0.724, 0.373, rear - 0.003, 0.284, 0.024, 0.042)
    bar(dark, sign * half, 0.324, 0.02, 0.109, 0.15, 3.38)
    bar(alloy, sign * (half + 0.047), 0.393, 0.02, 0.026, 0.023, 3.15)
    bar(null, sign * (half + 0.058), 0.32, 0.02, 0.02, 0.018, 1.77)
    for (const [fanX, y, z, r] of meta.fans) {
      if (fanX * sign < 0) continue
      // Inset side intakes above the moving lift fans.
      const side = sign * (half + 0.002)
      const disc = (rad, depth, mat, x) =>
        add(new CylinderGeometry(rad, rad, depth, 24).rotateZ(Math.PI / 2), mat, x, y + 0.14, z)
      disc(0.296, 0.125, dark, side - sign * 0.042)
      disc(0.247, 0.06, graphite, side)
      disc(0.192, 0.073, dark, side)
      disc(0.085, 0.089, alloy, side)
      disc(0.058, 0.096, dark, side)
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4
        add(
          new BoxGeometry(0.021, 0.116, 0.024).rotateX(a + 0.42),
          graphite,
          side + sign * 0.043,
          y + 0.14 + 0.139 * Math.cos(a),
          z + 0.139 * Math.sin(a),
        )
      }
      add(
        new TorusGeometry(0.222, 0.012, 5, 28).rotateY(Math.PI / 2),
        null,
        side + sign * 0.032,
        y + 0.14,
        z,
      )
      add(new CylinderGeometry(0.29, 0.25, 0.115, 16), graphite, sign * (half - 0.21), y, z)
      add(
        new TorusGeometry(r * 0.87, 0.019, 5, 24).rotateX(Math.PI / 2),
        null,
        sign * (half - 0.21),
        y - 0.055,
        z,
      )
    }
  }
  if (type === 'player' || type === 'rival_gt') {
    // Split mounts with a brushed-metal trailing edge.
    for (const sign of [-1, 1]) bar(graphite, sign * 0.55, 1.01, rear - 0.235, 0.038, 0.21, 0.115)
    bar(dark, 0, 1.115, rear - 0.223, 1.78, 0.045, 0.214)
    bar(alloy, 0, 1.133, rear - 0.119, 1.78, 0.023, 0.014)
    for (const sign of [-1, 1]) bar(dark, sign * 0.884, 1.11, rear - 0.223, 0.026, 0.097, 0.241)
  }
  const plate = paintTexture(384, 112, (ctx, w, h) => {
    ctx.fillStyle = '#d7e9ef'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#184284'
    ctx.fillRect(0, 0, 57, h)
    ctx.fillStyle = 'white'
    ctx.font = 'bold 29px sans-serif'
    ctx.fillText('LV', 10, 95)
    ctx.fillStyle = '#0c1826'
    ctx.font = '900 74px monospace'
    ctx.fillText(
      { player: 'SL-2149', rival_gt: 'GT-2149', rival_hatch: 'KM-2131', police: 'VP-2149' }[type],
      65,
      83,
      304,
    )
  })
  const detail = {
    frame: mergeGeometries(parts),
    lights: mergeGeometries(leds),
    plate: new MeshBasicMaterial({ map: plate }),
    height,
    rear,
  }
  kits.set(type, detail)
  return detail
}

export function detailCar(car, meta) {
  const worn = car.paint.roughness > 0.8
  car.paint.envMapIntensity = worn ? 0.55 : 0.86
  car.paint.roughness = worn ? 0.59 : 0.265
  car.paint.clearcoat = worn ? 0.36 : 1
  car.paint.clearcoatRoughness = worn ? 0.28 : 0.12
  // Keep the lens bright at a distance but allow the bumper and the
  // central grille to remain visible up close.
  shade(car.headMat, 'split-daylights', (shader) => {
    shader.vertexShader =
      'varying float vLens;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vLens = abs(position.x);',
      )
    shader.fragmentShader =
      'varying float vLens;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float lamp = smoothstep(.45,.49,vLens);
       float seam = smoothstep(.009,.025,abs(vLens-.65));
       outgoingLight *= mix(vec3(.061,.098,.12),vec3(.48,.43,.33)*(.33+.67*seam),lamp);
       #include <opaque_fragment>`,
      )
  })
  finish(car.paint, false, worn)
  finish(car.glass, true, false)
  const { frame, lights, plate, height, rear } = kit(car.bodyType, meta)
  car.accentMat.color.multiplyScalar(0.57)
  const tag = new Mesh(platePlane, plate)
  tag.position.set(0, height, rear + 0.032)
  car.blender.add(new Mesh(frame, trim), new Mesh(lights, car.accentMat), tag)
  for (const { core, flame } of car.nozzles) {
    core.position.z = rear + 0.169
    core.scale.setScalar(0.095 / 0.19)
    flame.position.z = rear + 0.177
    flame.userData.k = 0.52
    flame.material.fragmentShader = flame.material.fragmentShader.replace(
      'col * a * 1.25',
      'col * a * (2.1 + .6 * cos(along*29. - uTime*18.))',
    )
  }
}

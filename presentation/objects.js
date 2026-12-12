import { deliveryWindows } from './windows.js'
import { BoxGeometry, Mesh, RingGeometry, mergeGeometries, paintTexture } from './engine.js'

// One reusable print per cargo type. The original emissive tint still
// identifies each courier and the collider stays the same size.
function label(crate) {
  return paintTexture(512, 320, (ctx, w, h) => {
    ctx.fillStyle = crate ? '#697886' : '#f1efde'
    ctx.fillRect(0, 0, w, h)
    ctx.lineWidth = 18
    ctx.strokeStyle = '#172431'
    ctx.strokeRect(4, 4, w - 8, h - 8)
    for (let x = 32; x < w - 32; x += 35) {
      ctx.fillStyle = '#0a132464'
      ctx.fillRect(x, 25, 11, 268)
      ctx.fillStyle = '#efffff4a'
      ctx.fillRect(x + 11, 25, 4, 268)
    }
    for (let x of [70, 400]) {
      ctx.fillStyle = '#130f14'
      ctx.fillRect(x - 4, 0, 50, h)
      ctx.fillStyle = crate ? '#ffae45' : '#5d788e'
      ctx.fillRect(x, 0, 42, h)
      ctx.fillStyle = '#212734'
      for (let y = 6; y < h; y += 46) {
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + 42, y + 16)
        ctx.lineTo(x + 42, y + 38)
        ctx.lineTo(x, y + 22)
        ctx.fill()
      }
    }
    ctx.fillStyle = '#e2e8de'
    ctx.fillRect(145, 87, 222, 140)
    ctx.fillStyle = '#141d29'
    ctx.font = 'bold 52px sans-serif'
    ctx.fillText(crate ? 'KRAVA' : '↑  ↑', 165, 154)
    for (let i = 0; i < 177; i += 7) ctx.fillRect(166 + i, 169, 2 + ((i * 17) % 5), 35)
    for (const x of [30, 482])
      for (const y of [30, 290]) {
        ctx.beginPath()
        ctx.arc(x, y, 9, 0, Math.PI * 2)
        ctx.fill()
      }
  })
}

function landingLights() {
  const segments = []
  for (let i = 0; i < 48; i++) {
    segments.push(new RingGeometry(i % 6 === 0 ? 5.83 : 6.27, 6.57, 3, 1, (i * Math.PI) / 24, 0.09))
  }
  segments.push(new RingGeometry(5.04, 5.1, 80))
  return mergeGeometries(segments).rotateX(-Math.PI / 2)
}

export function prepareObjects(game) {
  const parcel = label(false),
    crate = label(true)
  const pad = landingLights()
  const bands = mergeGeometries(
    [-0.29, 0.29].map((x) => new BoxGeometry(0.09, 0.83, 0.83).translate(x, 0, 0)),
  )
  const fit = new WeakSet()
  const windows = deliveryWindows(game)
  // Objects enter and leave the scene as missions change. Reuse geometry
  // and the live marker materials to inherit fading, colours and visibility.
  return () => {
    windows()
    const cargo = game.playerModel?.crate
    if (cargo && !fit.has(cargo)) {
      cargo.material.map = crate
      cargo.material.color.set(0xffffff)
      cargo.material.emissive.set(0x1b2532)
      cargo.material.roughness = 0.58
      cargo.material.needsUpdate = true
      fit.add(cargo)
    }
    for (const box of game.packages.list) {
      const mat = box.mesh.material
      if (fit.has(mat)) continue
      mat.map = parcel
      mat.emissiveMap = parcel
      mat.needsUpdate = true
      fit.add(mat)
    }
    for (const { ring } of game.markers.pads.values()) {
      if (fit.has(ring)) continue
      ring.add(new Mesh(pad, ring.material))
      fit.add(ring)
    }
    for (const { holo, frameMat } of game.targets.list) {
      if (fit.has(holo)) continue
      holo.material.wireframe = false
      holo.material.map = parcel
      holo.material.needsUpdate = true
      holo.add(new Mesh(bands, frameMat))
      fit.add(holo)
    }
  }
}

// Give the market its own variant of the shared street-prop shader. Keep the
// existing packed instances and destruction flags for knocked-over stalls.
export function dressMarket(world) {
  let stall
  world.group.traverse((mesh) => {
    if (mesh.name !== 'stall' || !mesh.material?.fragmentShader?.includes('striped fabric')) return
    if (!stall) {
      stall = mesh.material.clone()
      stall.uniforms = mesh.material.uniforms
      stall.vertexShader =
        'varying float vGoods;\n' +
        stall.vertexShader.replace('vMat = aMat;', 'vMat = aMat; vGoods = aOpt;')
      stall.fragmentShader =
        'varying float vGoods;\n' +
        stall.fragmentShader.replace(
          'vec3 col = base * (ambientLight',
          `
        float near = 1. - smoothstep(13.,35.,length(cameraPosition-vW));
        vec2 st = vL.xz;
        if (m == 6) {
          // Woven canopy with a scalloped shadow, piping and backlit folds.
          base *= .78 + .19*cos(st.x*14.) + .03*cos(st.y*53.);
          base += vec3(.3,.18,.07)*(1.-smoothstep(.0,.04,abs(vL.y-2.17)));
        } else if (vGoods == 4. && near > 0.) {
          // Folded textiles, with alternating cross threads and stitched edges.
          float x = mod(vL.x+1.33,.66) - .33;
          float y = fract((vL.y-.92)/.065);
          float seam = abs(abs(x)-.205);
          float weave = cos(st.x*120.) * cos((st.y+vL.y)*155.);
          base *= 1. + near*(.12*weave - .35*smoothstep(.72,1.,y));
          base += vec3(.48,.36,.25)*(1.-smoothstep(.004,.016,seam))*near;
        } else if (vGoods == 1. && near > 0.) {
          // Shaded fruit in the slanted wooden trays.
          vec2 uv = st*vec2(9.,10.);
          vec2 d = fract(uv)-.5;
          float fruit = 1.-smoothstep(.35,.52,length(d));
          if (vL.y > 1.07 + (vL.z+.36)*.25) {
            base *= mix(1.,.34 + fruit*(.9 + d.y*.9 + .55*h21(floor(uv))),near);
            base += vec3(.52,.3,.14)*near*(1.-smoothstep(.01,.13,length(d-.15)));
          }
        } else if (vL.y < .91 && m == 0) {
          base *= .87 + near * (.22*vnoise(st*vec2(3.,82.))-.36*step(.91,fract(st.y*7.)));
        }
        base *= .56 + .44*smoothstep(.0,.45,vL.y);
        vec3 col = base * (ambientLight`,
        )
    }
    mesh.material = stall
  })
}

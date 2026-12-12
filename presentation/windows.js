import {
  BoxGeometry,
  BufferGeometry,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  Vector3,
  mergeGeometries,
  paintTexture,
} from './engine.js'

function apartment() {
  return paintTexture(512, 368, (ctx, w, h) => {
    const rect = (color, ...bounds) => {
      ctx.fillStyle = color
      ctx.fillRect(...bounds)
    }
    const lamp = ctx.createRadialGradient(210, 94, 12, 210, 150, 302)
    lamp.addColorStop(0, '#fffac1')
    lamp.addColorStop(0.42, '#ffb65c')
    lamp.addColorStop(1, '#793238')
    rect(lamp, 0, 0, w, h)
    rect('#371a24', 336, 83, 125, 270)
    const spines = ['#7c3d32', '#c17842', '#28454a', '#b48e59', '#633038']
    for (let y = 137; y < 320; y += 54) {
      for (let x = 342; x < 446; x += 10) {
        const height = 22 + ((x * y) % 23)
        rect(spines[((x * 3 + y) % 7) % 5], x, y - height, 9, height)
      }
      rect('#321925', 330, y, 128, 9)
      rect('#dc9154', 330, y, 128, 2)
    }
    rect('#64303a', 208, 0, 4, 56)
    ctx.fillStyle = '#92342c'
    ctx.beginPath()
    ctx.arc(210, 92, 40, Math.PI, 2 * Math.PI)
    ctx.fill()
    rect('#fffaca', 170, 91, 80, 5)
    for (let x = 0; x < 76; x += 5) {
      const curtain = 'hsl(351,46%,' + (21 + Math.cos(x * 0.35) * 7) + '%)'
      rect(curtain, x, 0, 5, h)
      rect(curtain, w - x - 5, 0, 5, h)
    }
    rect('#692931', 0, 0, w, 20)
    rect('#502528', 0, 337, w, 31)
    rect('#ffb666', 0, 334, w, 4)
  })
}

// Share the crowd's vertex buffers, animation atlas and skeleton. This is
// one resident in window coordinates, independent of the street instance pool.
function resident(source) {
  const shape = new BufferGeometry()
  shape.index = source.geometry.index
  for (const [key, attr] of Object.entries(source.geometry.attributes)) {
    if (!attr.isInstancedBufferAttribute) shape.setAttribute(key, attr)
  }
  const pose = new Vector3()
  const material = new ShaderMaterial({
    fog: true,
    uniforms: { ...source.material.uniforms, uPose: { value: pose } },
    vertexShader: source.material.vertexShader
      .replace(
        /attribute vec3 aA;[\s\S]*?uniform float uTime;/,
        'uniform vec3 uPose; uniform float uTime;',
      )
      .replace(
        /float speed = aWalk.x[\s\S]*?float sc = aAnim.w;/,
        `
        vec3 base = modelMatrix[3].xyz;
        float seed = uPose.x, look = 1., moving = 0., dist = 0., sc = 1.12;
        float yaw = atan(modelMatrix[2].x, modelMatrix[2].z);
        vec4 aAnim = vec4(0., 8., seed * 5., sc);
        vec4 aLook = vec4(0., 0., uPose.z, 0.);
        vec4 aReact = vec4(0.), aDodge = vec4(0.);
      `,
      )
      .replace('wB = max(crouch, look);', 'wB = uPose.y;'),
    fragmentShader: source.material.fragmentShader.replace(
      'gl_FragColor = vec4(col, 1.0);',
      'gl_FragColor = vec4(col + vColor * vec3(.55,.36,.25), 1.0);',
    ),
  })
  const mesh = new Mesh(shape, material)
  mesh.name = 'window-resident'
  mesh.frustumCulled = false
  mesh.position.set(-0.61, -1.28, 0.43)
  return { mesh, pose }
}

export function deliveryWindows(game) {
  const room = apartment()
  const pool = []
  const railing = mergeGeometries([
    // Recess the room behind the rail and tie it back to the facade.
    new BoxGeometry(4.2, 3, 2.4).translate(0, 0, -1.2),
    new BoxGeometry(4.23, 0.21, 0.92).translate(0, -1.38, 0.46),
    new BoxGeometry(4.18, 0.05, 0.075).translate(0, -0.55, 0.86),
    ...Array.from({ length: 19 }, (_, i) =>
      new BoxGeometry(0.025, 0.75, 0.026).translate((i - 9) * 0.221, -0.925, 0.86),
    ),
  ])
  const steel = new MeshStandardMaterial({ color: 0x394251, roughness: 0.58, metalness: 0.54 })
  return () => {
    const crowd = game.pedestrians.crowd
    let used = 0
    for (const target of game.targets.list) {
      if (target.app === 'emp') continue
      const { root, site, glowMat, t, doneT = 0 } = target
      const seed = Math.abs(site.pos.x * 0.73 + site.pos.z * 0.37) % 1
      if (glowMat.map !== room) {
        // Clear the projecting window bays without changing the parcel
        // trajectory, delivery trigger, mission site or navigation.
        root.position.copy(site.pos).addScaledVector(site.normal, 1.66)
        glowMat.map = room
        glowMat.color.setRGB(0.78 - 0.36 * seed, 0.58 + 0.25 * seed, 0.56 + 0.4 * seed)
        root.add(new Mesh(railing, steel))
      }
      if (!crowd || site.pos.distanceToSquared(game.camera.position) > 140 ** 2) continue
      // The character leans out and waves, then nods and steps back on receipt.
      const variant = Math.floor(seed * 12)
      const slot = (pool[used++] ??= new Map())
      if (!slot.has(variant)) slot.set(variant, resident(crowd.near[variant].mesh))
      const { mesh, pose } = slot.get(variant)
      if (mesh.parent !== root) root.add(mesh)
      const bow = Math.sin(Math.min(1, doneT * 2) * Math.PI)
      const exit = Math.min(1, Math.max(0, doneT - 0.45) * 1.25)
      mesh.visible = exit < 0.83
      mesh.position.x = -0.61 + 0.08 * Math.sin(t * 2) - exit * 1.36
      mesh.rotation.y = 0.14 - exit * 1.3
      pose.set(seed, Math.min(1, doneT * 4), -0.46 * bow)
      slot.active = mesh
    }
    for (const slot of pool) {
      for (const { mesh } of slot.values()) if (mesh !== slot.active) mesh.removeFromParent()
      slot.active = null
    }
  }
}

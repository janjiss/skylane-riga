import { backups } from './saves.js'
import { missionRetries } from './retry.js'
import { river } from './river.js'
import { Vehicle, Vector3 } from './engine.js'
import { lightBuildings, lightCrowd, nightLighting, trafficLights, footShadows } from './city.js'
import { detailCar } from './fleet.js'
import { prepareObjects, dressMarket } from './objects.js'
import { flightDisplay } from './hud.js'

// Use a separate display model. It has no body in the simulation and never
// enters the garage, save or race grids.
function showroom(game) {
  const { camera } = game
  const car = new Vehicle({
    color: 0xbf160a,
    accent: 0x42ebff,
    stripe: 0xffe6be,
    env: game.env,
    body: 'player',
  })
  camera.add(car.root)
  const pose = {
    pos: new Vector3(),
    yaw: 0,
    speed: 0,
    roll: 0,
    pitch: 0,
    throttle: 0.16,
    steer: 0,
    lift: 0,
    brake: 0,
    boost: 0,
    groundY: -100,
  }
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  return (dt) => {
    car.root.visible = game.state === 'menu' && game.ui.current === 'menu' && !!game.vehicleParts
    if (!car.root.visible) return
    if (!car.blender) car.setParts(game.vehicleParts)
    const t = motion.matches ? 0 : game.menuT
    const width = Math.min(1.95, camera.aspect)
    const dist = 5.65 / (Math.tan((camera.fov * Math.PI) / 360) * width)
    pose.pos.set((1.89 * camera.aspect) / width, -1.14 - 0.07 * Math.sin(t * 0.8), -dist)
    pose.yaw = 0.43 + 0.09 * Math.sin(t * 0.31)
    pose.pitch = 0.18 + 0.025 * Math.sin(t * 0.43)
    pose.roll = 0.06
    car.update(motion.matches ? 0 : dt, pose)
  }
}

function install(game) {
  nightLighting(game)
  flightDisplay(game)
  const setParts = Vehicle.prototype.setParts
  Vehicle.prototype.setParts = function (parts) {
    const loaded = this.blender
    setParts.call(this, parts)
    if (!loaded && this.blender && parts[this.bodyType]?.meta) {
      detailCar(this, parts[this.bodyType].meta)
    }
  }

  // Set up the scene once the streaming world is built, before shader warmup.
  const menuCamera = game.menuCamera
  let show, objects, crowd, cast, water
  game.menuCamera = function (dt) {
    if (!show) {
      show = showroom(this)
      missionRetries(this)
      backups(this)
      water = river(this)
      objects = prepareObjects(this)
      lightBuildings(this.world)
      dressMarket(this.world)
      trafficLights(this.traffic)
    }
    if (this.ui.current !== 'menu') return menuCamera.call(this, dt)
    this.menuT += dt
    const frame = this.world.track.frameAt(310 + 60 * Math.sin(this.menuT * 0.07), this.frameA)
    const ahead = this.world.track.frameAt(585, this.frameB)
    this.camera.position.copy(frame.p).addScaledVector(frame.right, 14)
    this.camera.position.y += 32
    this.camera.up.set(0, 1, 0)
    this.camera.lookAt(ahead.p.x, ahead.p.y + 19, ahead.p.z)
    this.cameraRig.setFov(48)
  }

  const render = game.renderView
  game.renderView = function (dt) {
    if (this.pedestrians?.crowd && crowd !== this.pedestrians.crowd) {
      crowd = this.pedestrians.crowd
      lightCrowd(crowd)
      cast = footShadows(this)
    }
    if (crowd) cast(crowd)
    show?.(dt ?? 0)
    water?.()
    if (this.state === 'playing') objects?.()
    return render.call(this, dt)
  }
}

install(window.__game)

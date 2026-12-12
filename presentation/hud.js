function distance(metres) {
  return metres >= 1000 ? (metres / 1000).toFixed(2) + ' km' : Math.round(metres) + ' m'
}

// Keep the game's speed readout and asset-independent clip animation.
function instruments(hud) {
  const panel = hud.$.speed.parentElement
  const svg = panel.querySelector('svg')
  svg.querySelectorAll('polygon, line, g').forEach((node) => node.remove())
  const divisions = Array.from({ length: 40 }, (_, i) => {
    const x = 4 + i * 7.9
    return `<path d="M${x},138 l6,-22" />`
  }).join('')
  svg.insertAdjacentHTML(
    'beforeend',
    `
    <g class="scale">${divisions}</g>
    <g class="meter" clip-path="url(#spdclip)">${divisions}</g>`,
  )
  hud.el.querySelector('.bb-bars .icon').textContent = 'BOOST'
  const route = document.createElement('div')
  route.className = 'nav-strip'
  route.innerHTML = '<span>GPS</span><b></b><small></small><i></i>'
  route.hidden = true
  hud.$.map.parentElement.append(route)
  return route
}

function updateNavigation(strip, world, player) {
  const route = world?.route
  const hide = !route || !!(world.jam || world.aim || world.dock)
  if (strip.hidden !== hide) strip.hidden = hide
  if (strip.hidden) return
  const destination = route.pts.at(-1)
  // Tracking is monotonic. When reversing or going off course we still
  // have at least the straight-line distance left to fly.
  const remaining = Math.max(route.remaining, player.distanceTo(destination))
  strip.children[1].textContent = distance(remaining)
  strip.children[2].textContent = 'ALT ' + Math.round(destination.y) + ' m'
  strip.lastChild.style.transform =
    'scaleX(' + Math.max(0, 1 - remaining / Math.max(1, route.length)) + ')'
}

function orderRows(hud, world, orders) {
  let main = 0,
    side = 0
  for (const order of orders) {
    const card = order.mission ? hud.cards.main : hud.cards.side
    const row = card.lines.children[order.mission ? main++ : side++]
    if (!card.sig || !row?.textContent.includes(order.site.address)) continue
    if (!row.classList.contains('order')) {
      row.classList.add('order')
      const timer = row.textContent.match(/ · (\d+ s)$/)
      if (timer) {
        row.textContent = row.textContent.slice(0, -timer[0].length)
        const time = document.createElement('b')
        time.textContent = timer[1]
        row.append(time)
      }
    }
    const routed =
      !world.jam && !order.done && world.route?.pts.at(-1).distanceTo(order.site.approach) < 1
    row.classList.toggle('routed', !!routed)
    row.classList.toggle('done', !!order.done)
    row.classList.toggle('late', !order.done && (order.late || order.left <= 10))
  }
}

// Position the callsigns in screen space without forcing a layout read.
// Shift labels only while their projected positions overlap.
function spaceCallsigns(tags) {
  const placed = []
  for (const tag of tags.values()) {
    if (tag.style.display !== 'block') continue
    const coordinates = tag.style.transform.match(/translate\(([-.\d]+)px,\s*([-.\d]+)px/)
    if (!coordinates) continue
    const x = Number(coordinates[1]),
      anchor = Number(coordinates[2])
    let y = anchor
    for (const other of placed) {
      if (Math.abs(other.x - x) < 112 && Math.abs(other.y - y) < 23) y = other.y - 23
    }
    placed.push({ x, y })
    placed.sort((a, b) => b.y - a.y)
    tag.style.translate = '0 ' + (y - anchor) + 'px'
  }
}

function dockingCue(hud) {
  const cue = document.createElement('div')
  cue.className = 'dock-cue'
  cue.hidden = true
  cue.innerHTML = '<i></i><b></b>'
  hud.el.append(cue)
  return ({ dock, aim } = {}) => {
    hud.el.classList.toggle('on-target', !!(dock || aim))
    if (cue.hidden !== !dock) cue.hidden = !dock
    if (!dock) return
    cue.classList.toggle('fast', dock.fast)
    cue.firstChild.style.setProperty('--hold', Math.min(1, dock.k) + 'turn')
    if (cue.lastChild.textContent !== dock.label) cue.lastChild.textContent = dock.label
  }
}

export function flightDisplay(game) {
  const hud = game.hud
  const strip = instruments(hud)
  const dock = dockingCue(hud)
  const update = hud.update
  let next = 0
  let lastTitle, lastRows
  // Recolour the static base only. Radar marks, waypoint colours and the
  // scanner overlay are drawn separately by the original map renderer.
  const buildMap = hud.buildStaticMap
  hud.buildStaticMap = function (world) {
    buildMap.call(this, world)
    const map = this.staticMap
    const context = map.getContext('2d')
    context.save()
    context.globalCompositeOperation = 'hue'
    context.fillStyle = '#26bfd6'
    context.fillRect(0, 0, map.width, map.height)
    context.restore()
  }
  hud.update = function (dt, state) {
    // The crate job is assigned partway through Bruno's call. Until then
    // the fallback "return to dock" prompt points back at the launch pad.
    // Only filter the display snapshot, leaving the campaign and GPS intact.
    const mission = game.campaign.act2.mission
    if (state.world?.objective && mission?.id === 'm4' && mission.phase === 'brief') {
      const { objective } = state.world
      const main = { eyebrow: objective.main?.eyebrow }
      const world = {
        ...state.world,
        route: null,
        guide: null,
        dock: null,
        objective: { ...objective, main },
      }
      state = { ...state, world }
    }
    update.call(this, dt, state)
    const world = state.world
    dock(world ?? {})
    document.body.classList.toggle('aiming', !!world?.aim?.locked)
    this.el.classList.toggle('on-grid', state.race?.state === 'countdown')
    if (state.race) spaceCallsigns(this.tags)
    const title = world?.objective?.main?.title
    if (title !== lastTitle) {
      lastTitle = title
      next = 0
      const panel = this.cards.main.el
      panel.getAnimations().forEach((animation) => animation.cancel())
      if (title && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        panel.animate([{ transform: 'translateX(12px)', opacity: 0.6 }, {}], 240)
      }
    }
    const rows = this.cards.main.lines.firstChild
    if (rows !== lastRows) {
      lastRows = rows
      next = 0
    }
    next -= dt
    if (next <= 0 || (!strip.hidden && (!world?.route || world.jam || world.aim || world.dock))) {
      next = 0.1
      updateNavigation(strip, world, state.pose.pos)
      if (world && game.campaign.orders.length) orderRows(this, world, game.campaign.orders)
    }
  }
}

// The campaign owns payouts, fines, completion and dialogue. Capture only
// the launch state needed to repeat a failed attempt from its original pad.
export function missionRetries(game) {
  const { ui, campaign } = game
  ui.add(
    'retry',
    `
    <div class="panel">
      <h2>MISIJA NEIZDEVĀS</h2>
      <p class="story-lead"></p>
      <div class="items">
        <button data-act="retry-mission"><b>RETRY MISSION</b><small></small></button>
        <button data-act="resume"><b>KEEP FLYING</b><small>Return to the city</small></button>
      </div>
    </div>`,
  )
  const panel = ui.screens.retry
  let attempt
  for (const owner of [campaign, ...campaign.acts]) {
    for (let i = 1; i <= 12; i++) {
      const key = 'startM' + i
      const start = owner[key]
      if (!start) continue
      owner[key] = function (...args) {
        const { save, player } = game
        const { yaw } = player,
          pos = player.pos.clone()
        const stats = { ...save.stats }
        start.apply(this, args)
        const orders =
          i === 1
            ? campaign.orders.map(({ site, mission, app, limit, L, dish }) => ({
                site,
                mission,
                app,
                limit,
                L,
                dish,
              }))
            : null
        const stops = i === 2 ? owner.mission.sites.slice() : null
        attempt = {
          save,
          step: save.step,
          orders,
          restart() {
            if (orders) {
              // Partial deliveries are already paid. Reset those rewards
              // only on retry. Time played, damage fines and busts still count.
              const paid = save.stats.earned - stats.earned
              save.credits = Math.max(0, save.credits - paid)
              for (const stat of ['earned', 'deliveries', 'onTime', 'late']) {
                save.stats[stat] = stats[stat]
              }
            }
            game.enterWorld()
            game.placePlayer(pos, yaw)
            if (orders) owner[key](true, orders)
            else if (stops) owner[key](stops)
            else owner[key]()
          },
        }
      }
    }
  }

  game.missionFailed = (reason) => {
    const current = attempt
    if (!current || game.save !== current.save || game.save.step !== current.step) return
    // Finish handling the failure event and any recovery animation this frame.
    queueMicrotask(() => {
      if (game.state !== 'playing' || game.mode !== 'world' || attempt !== current) return
      game.pause()
      panel.querySelector('p').textContent = reason.split(' · try again')[0]
      panel.querySelector('small').textContent = current.orders
        ? 'Same stops and deadlines · reset this shift’s pay'
        : 'Restart at the mission launch point'
      ui.show('retry')
      ui.root.classList.add('dim')
    })
  }
  const action = game.onAction
  game.onAction = function (key) {
    if (key === 'retry-mission' && ui.current === 'retry') {
      game.audio.ui()
      attempt.restart()
      return
    }
    return action.call(this, key)
  }
}

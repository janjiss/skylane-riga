import { localStory, normalizeStory, stepNames } from './engine.js'

// Reject broken backups before the usual load-time repairs can turn them
// into an empty game. Only the canonical story fields reach browser storage.
function parseStory(text) {
  const raw = JSON.parse(text)
  const save = normalizeStory(raw)
  if (
    raw?.version !== 2 ||
    raw.step !== save.step ||
    raw.credits !== save.credits ||
    !Number.isFinite(raw.playTime) ||
    raw.playTime < 0 ||
    !raw.flags ||
    typeof raw.flags !== 'object' ||
    Array.isArray(raw.flags) ||
    Object.values(raw.flags).some((flag) => typeof flag !== 'boolean') ||
    Object.keys(save.stats).some((k) => raw.stats?.[k] !== save.stats[k]) ||
    raw.best?.tirgus !== save.best.tirgus ||
    raw.cars?.current !== save.cars.current ||
    !Array.isArray(raw.cars.owned) ||
    raw.cars.owned.length !== save.cars.owned.length ||
    save.cars.owned.some((id) => !raw.cars.owned.includes(id))
  )
    return null
  for (const id of save.cars.owned) {
    const upgrades = raw.cars.upgrades?.[id]
    if (
      save.cars.paint[id] !== raw.cars.paint?.[id] ||
      !Array.isArray(upgrades) ||
      upgrades.length !== save.cars.upgrades[id].length ||
      save.cars.upgrades[id].some((k) => !upgrades.includes(k))
    )
      return null
  }
  return save
}

function describe(save) {
  return save
    ? [
        stepNames[save.step],
        save.credits.toLocaleString('lv-LV') + ' CR',
        save.cars.owned.length === 1 ? '1 car' : save.cars.owned.length + ' cars',
      ].join(' · ')
    : 'No story saved yet'
}

function download(save) {
  const anchor = document.createElement('a')
  const file = new Blob([JSON.stringify(normalizeStory(save), null, 2)], {
    type: 'application/json',
  })
  anchor.href = URL.createObjectURL(file)
  anchor.download = 'skylane-' + save.step + '-' + new Date().toISOString().slice(0, 10) + '.json'
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 30000)
}

export function backups(game) {
  const { ui } = game
  ui.screens.menu.querySelector('.items').insertAdjacentHTML(
    'beforeend',
    `
    <button data-act="backups"><b>SAVE FILES</b><small>Export or import your story</small></button>`,
  )
  ui.add(
    'backups',
    `
    <div class="panel">
      <h2>SAVE FILES</h2>
      <p class="story-lead" role="status"></p>
      <input type="file" accept=".json,application/json" hidden>
      <div class="items">
        <button data-act="export"><b>EXPORT SAVE</b><small>Download a copy to this device</small></button>
        <button data-act="import"><b>IMPORT SAVE</b><small>Choose a Skylane JSON file</small></button>
        <button data-act="back"><b>BACK</b></button>
      </div>
    </div>`,
  )
  ui.add(
    'restore',
    `
    <div class="panel">
      <h2>USE THIS SAVE?</h2>
      <p class="story-lead"></p>
      <div class="items">
        <button data-act="backups"><b>CANCEL</b></button>
        <button data-act="replace"><b>USE IMPORTED SAVE</b></button>
      </div>
    </div>`,
  )

  const menu = ui.screens.backups,
    input = menu.querySelector('input')
  const message = menu.querySelector('p')
  const show = (name) => {
    ui.show(name)
    ui.root.classList.add('dim')
  }
  let pending = null
  input.addEventListener('change', async () => {
    const file = input.files[0]
    input.value = ''
    if (!file) return
    try {
      pending = file.size <= 131072 ? parseStory(await file.text()) : null
    } catch {
      pending = null
    }
    if (!pending) {
      message.textContent = 'Invalid Skylane save. Your current progress is unchanged.'
      return
    }
    if (ui.current !== 'backups') return
    ui.screens.restore.querySelector('p').textContent =
      'Import ' +
      describe(pending) +
      (game.save ? '\nThis will replace ' + describe(game.save) : '')
    show('restore')
  })

  const action = game.onAction
  game.onAction = function (key) {
    if (game.state !== 'menu') return action.call(this, key)
    if (key === 'backups' || (ui.current === 'restore' && key === 'back')) {
      pending = null
      menu.querySelector('[data-act=export]').disabled = !game.save
      message.textContent = describe(game.save)
      show('backups')
    } else if (ui.current === 'backups' && key === 'export' && game.save) {
      download(game.save)
    } else if (ui.current === 'backups' && key === 'import') {
      input.click()
    } else if (ui.current === 'restore' && key === 'replace' && pending) {
      if (localStory.write(pending, { requireStorage: true })) {
        game.save = pending
        game.toMenu()
      } else {
        message.textContent = 'Browser storage unavailable. Your original progress is unchanged.'
        show('backups')
      }
      pending = null
    } else return action.call(this, key)
  }
}

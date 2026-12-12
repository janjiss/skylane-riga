// Keep the original browser slot so returning players can continue in place.
const saveKey = 'skylane.save.v2'

export class BrowserSave {
  constructor(storage) {
    this.storage = storage
    this.available = !!storage
    this.unsaved = null
  }

  get status() {
    return this.available
      ? 'Autosaves in this browser'
      : 'Storage unavailable · progress lasts until reload'
  }

  read(key) {
    let json
    try {
      json = this.storage.getItem(key)
    } catch {
      this.available = false
      return null
    }
    try {
      return JSON.parse(json)
    } catch {
      return null
    }
  }

  load() {
    if (this.unsaved) return JSON.parse(this.unsaved)
    const saved = this.read(saveKey)
    if (saved?.version === 2) return saved

    // Older builds cached the active player's progress separately. Only
    // fall back to that copy when the ordinary browser slot is empty.
    const previous = this.read('skylane.account.last')
    if (!previous?.id) return null
    const cached = this.read(`skylane.account.${previous.id}.v2`)
    return cached?.version === 2 ? cached : null
  }

  write(save, { requireStorage = false } = {}) {
    const json = JSON.stringify(save)
    try {
      this.storage.setItem(saveKey, json)
      this.available = true
      this.unsaved = null
      return true
    } catch {
      // Keep playing if storage is blocked or full. Show the limitation in
      // the menus and retry the write at the next normal save point.
      this.available = false
      if (!requireStorage) this.unsaved = json
      return false
    }
  }
}

// Save/transfer boundaries follow broqdev's validate-before-replace pattern. Only this app's keys are used.
export const prefix = 'io.github.speccy88.tactics.v1.'
export const modes = ['expedition','classic']
const project = 'io.github.speccy88.tactics'
const cap = 56000

// Detect truncated files and accidental edits. This is not an authentication mechanism.
function checksum(text) {
  let n = 2166136261
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619)
  return (n >>> 0).toString(16).padStart(8, '0')
}

export class SaveStore {
  constructor(storage, validate) {
    this.storage = storage
    this.validate = validate
    this.failed = !storage
    this.memory = new Map()
  }
  get(key) {
    if (this.memory.has(key)) return this.memory.get(key)
    try { return this.storage.getItem(prefix + key) }
    catch { this.failed = true; return null }
  }
  set(key, value) {
    try {
      this.storage.setItem(prefix + key, value)
      this.memory.delete(key)
      return true
    } catch {
      this.memory.set(key, value)
      this.failed = true
      return false
    }
  }
  wrap(data, ms) {
    const body = JSON.stringify({project, format:1, ms:Math.max(0,Math.floor(ms)), data})
    return JSON.stringify({body, checksum:checksum(body)})
  }
  decode(raw, slot) {
    try {
      if (typeof raw !== 'string' || raw.length > cap) return null
      const file = JSON.parse(raw)
      if (!file || typeof file.body !== 'string' || file.checksum !== checksum(file.body)) return null
      const body = JSON.parse(file.body)
      if (body?.project !== project || body.format !== 1 || typeof body.data !== 'string' ||
          !Number.isSafeInteger(body.ms) || body.ms < 0 || !body.data || this.validate(body.data) !== body.data) return null
      const state = JSON.parse(body.data)
      const mode = state.classic ? 'classic' : 'expedition'
      if (slot && mode !== slot) return null
      return { raw:this.wrap(body.data, body.ms), mode, state, data:body.data, ms:body.ms }
    } catch { return null }
  }
  read(mode) {
    if (!modes.includes(mode)) return null
    const latest = this.decode(this.get(mode), mode)
    if (latest) return latest
    const last = this.decode(this.get(mode + '.good'), mode)
    return last && { ...last, recovered:true }
  }
  // Write a verified previous generation first. A failed or interrupted main write
  // leaves the last valid run available. A pagehide on an unchanged turn cannot
  // replace the backup with a duplicate of the same turn.
  commit(mode, data, ms) {
    const raw = this.wrap(data, ms)
    const next = this.decode(raw, mode)
    if (!next) throw new Error('Invalid save. Your previous save is untouched.')
    const old = this.decode(this.get(mode), mode)
    if (old?.data !== data) {
      if (old) this.set(mode + '.good', old.raw)
      else if (!this.decode(this.get(mode + '.good'),mode)) this.set(mode + '.good', raw)
    }
    this.set(mode, raw)
    this.set('recent',mode)
    return raw
  }
}

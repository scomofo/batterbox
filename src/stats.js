const STORAGE_KEY = 'batterbox.session.v1'

// Use the scored pitch, including its original count on a replay. A foul
// can add a strike to the count without getting a spoken strike call.
export function umpireCall({result,call}) {
  if (result.contact) return null
  if (call === 'Strikeout') return 'strike-three'
  if (call === 'Walk') return 'ball-four'
  return result.strike ? 'strike' : 'ball'
}

function nextCount(before, result) {
  let { balls, strikes, outs, inning } = before
  let call = ''
  if (result.fair) {
    if (!result.hit) outs++
  } else if (result.strike) {
    // A non-bunt foul can earn the first two strikes, never the third.
    if (strikes < 2) strikes++
    else if (!result.contact) {
      call = 'Strikeout'
      outs++
    }
  } else if (++balls === 4) {
    call = 'Walk'
  }
  if (call || result.fair) {
    balls = 0
    strikes = 0
  }
  if (outs === 3) {
    outs = 0
    inning++
  }
  return { call, count: { balls, strikes, outs, inning } }
}

function tally(totals, { result, call }) {
  totals.pitches++
  // Pitch totals include fouls and balls put in play in the strike column.
  if (result.strike || result.fair) totals.strikes++
  else totals.balls++
  if (result.swung) totals.swings++
  if (result.contact) totals.contact++
  if (result.hit) totals.hits++
  if (result.bases === 4) totals.hr++
  if (call === 'Walk') totals.walks++
  if (call === 'Strikeout') totals.strikeouts++
  if (result.fair || call === 'Strikeout') totals.atBats++
  totals.bestExit = Math.max(totals.bestExit, result.exitMph ?? 0)
  totals.contactPct = Math.round(100 * totals.contact / (totals.swings || 1))
  totals.avg = (totals.hits / (totals.atBats || 1)).toFixed(3).replace(/^0/, '')
}

export class Session {
  constructor() {
    this.#clear()
    this.history = []
    try {
      const saved = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? 'null')
      if (Array.isArray(saved?.history)) {
        this.history = saved.history.filter(item => item?.totals && Number.isFinite(Date.parse(item.date)))
      }
      if (saved?.rested && typeof saved.rested==='object') this.rested=saved.rested
      if (Array.isArray(saved?.records)) {
        for (const play of saved.records) {
          if (play?.pitch && typeof play.result?.outcome === 'string') this.#score(play)
        }
      }
    } catch {
      // Storage can be blocked, or contain an unreadable save.
    }
  }

  workload(key) {
    return Math.max(0,(this.thrown.get(key)??0)-(this.rested[key]??0))
  }

  rest(key) {
    this.rested[key]=this.thrown.get(key)??0
    this.#save()
  }

  #clear() {
    this.thrown=new Map()
    this.rested={}
    this.records = []
    this.count = { balls: 0, strikes: 0, outs: 0, inning: 1 }
    this.totals = {
      pitches: 0, swings: 0, hits: 0, hr: 0, contact: 0, contactPct: 0,
      atBats: 0, avg: '.000', walks: 0, strikeouts: 0, balls: 0, strikes: 0, bestExit: 0,
    }
  }

  #score({ pitch, result, swing }) {
    if(pitch.workloadKey){
      const key=pitch.workloadKey
      this.thrown.set(key,(this.thrown.get(key)??0)+1)
    }
    const { call, count } = nextCount(this.count, result)
    const record = { pitch, result, swing, call, count }
    this.records.push(record)
    this.count = count
    tally(this.totals, record)
    return record
  }

  #save() {
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify({
        records: this.records, history: this.history, rested: this.rested,
      }))
    } catch {
      // Keep the full session playable in memory even if storage is full.
    }
  }

  add(pitch, result, swing = null) {
    // Snapshot mutable inputs and discard the sampled flight closures.
    const record = this.#score(JSON.parse(JSON.stringify({ pitch, result, swing })))
    this.#save()
    return record
  }

  reset() {
    if (this.records.length) {
      this.history.unshift({ totals: this.totals, date: new Date().toISOString() })
    }
    this.#clear()
    this.#save()
  }
}

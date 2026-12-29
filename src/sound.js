// Decode locally on the first gesture. Audio never determines a gameplay deadline.
const mixer = (() => {
  let ac,
    master,
    music,
    fx,
    beat,
    pending,
    song,
    live = false,
    soft = false,
    muted = false
  let m = 36,
    f = 72
  const samples = {}
  const prefs = 'tw.audio.1'
  try {
    const data = JSON.parse(localStorage.getItem(prefs))
    if (data && [data.m, data.f].every((v) => Number.isFinite(v) && v >= 0 && v <= 100)) {
      m = data.m
      f = data.f
      muted = !!data.muted
    }
  } catch {}
  function apply(save = true) {
    if (save)
      try {
        localStorage.setItem(prefs, JSON.stringify({ m, f, muted }))
      } catch {}
    document.querySelector('#volume use').setAttribute('href', muted || !(m + f) ? '#mute' : '#vol')
    document.querySelector('#silence').textContent = muted ? 'Unmute' : 'Mute all'
    for (const [id, v] of [
      ['music', m],
      ['fx', f],
    ]) {
      document.getElementById(id).value = v
      document.getElementById(id + 'Value').value = v + '%'
    }
    if (!ac) return
    const t = ac.currentTime
    master.gain.setTargetAtTime(muted || document.hidden ? 0 : 0.81, t, 0.018)
    music.gain.setTargetAtTime(live ? (m / 100) * (soft ? 0.35 : 1) : 0, t, 0.09)
    fx.gain.setTargetAtTime(f / 100, t, 0.012)
  }
  async function init() {
    if (!window.AudioContext && !window.webkitAudioContext) return
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })
      master = ac.createGain()
      music = ac.createGain()
      fx = ac.createGain()
      const limiter = ac.createDynamicsCompressor()
      limiter.threshold.value = -5
      limiter.ratio.value = 12
      limiter.knee.value = 3
      limiter.attack.value = 0.002
      limiter.release.value = 0.12
      master.connect(limiter)
      limiter.connect(ac.destination)
      music.connect(master)
      fx.connect(master)
      music.gain.value = 0
      apply(false)
      pending = Promise.all(
        Object.entries(soundBank).map(async ([name, data]) => {
          const bin = atob(data),
            a = new Uint8Array(bin.length)
          for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i)
          samples[name] = await ac.decodeAudioData(a.buffer)
        }),
      ).catch((e) => console.warn('Local audio unavailable', e))
    }
    if (ac.state !== 'running') await ac.resume()
    await pending
  }
  function sfx(name, vol = 1, speed = 1) {
    if (!ac || !samples[name] || muted || document.hidden) return
    const source = ac.createBufferSource(),
      gain = ac.createGain()
    source.buffer = samples[name]
    source.playbackRate.value = speed
    gain.gain.value = vol
    source.connect(gain)
    gain.connect(fx)
    source.start()
  }
  function play() {
    live = true
    soft = false
    const ticket = (beat = Symbol())
    init()
      .then(() => {
        if (!ac || !samples.music || ticket !== beat) return
        if (song) song.stop()
        song = ac.createBufferSource()
        song.buffer = samples.music
        song.loop = true
        song.connect(music)
        song.start()
        apply(false)
      })
      .catch(() => {})
  }
  function dim(value) {
    soft = value
    apply(false)
  }
  function stop() {
    live = false
    beat = null
    apply(false)
    const previous = song
    song = null
    if (previous) previous.stop(ac.currentTime + 0.4)
  }
  document.querySelector('#music').oninput = (e) => {
    m = +e.target.value
    muted = false
    if (!live) play()
    apply()
  }
  document.querySelector('#fx').oninput = (e) => {
    f = +e.target.value
    muted = false
    apply()
  }
  document.querySelector('#fx').onchange = () => init().then(() => sfx('shot'))
  document.querySelector('#silence').onclick = () => {
    muted = !muted
    apply()
    if (!muted) init().then(() => sfx('shot'))
  }
  document.addEventListener('visibilitychange', () => apply(false))
  apply(false)
  return { play, sfx, stop, dim, unlock: () => init().catch(() => {}) }
})()

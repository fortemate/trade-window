;(() => {
  'use strict'
  const $ = (id) => document.getElementById(id),
    txt = (id, text) => {
      $(id).textContent = text
    }
  const hide = (id, v = true) => {
      $(id).hidden = v
    },
    now = () => performance.now()
  const grid = courseData.mode === 'grid'
  const tour = courseData.rounds
  const key = 'tw.arcade.v1.' + courseData.mode + '.' + courseData.id
  hide('gridIntro', !grid)
  hide('arcadeIntro', grid)
  if (grid) {
    txt('mode', 'GRID MATCH TIMINGS')
    txt('column', 'Match')
    txt(
      'credit',
      'Local hackathon build · GRID / Riot Games / Cloud9. No affiliation with Riot Games. Match data stays on this device.',
    )
  }
  const pad = (x) => String(x).padStart(2, '0'),
    score = (r) => r.reduce((n, x) => n + x.points, 0)
  const hits = (r) => r.filter((x) => x.status === 'hit')
  const fmt = (n) => n.toLocaleString('en-US')
  const best = (r) => (hits(r).length ? Math.min(...hits(r).map((x) => x.elapsed)) + ' ms' : '—')
  let previous = []
  // Store splits only. No account, telemetry or network access.
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (Array.isArray(saved))
      previous = saved
        .slice(-2000)
        .filter((r) => Array.isArray(r) && r.length === 10 && r.every(Number.isSafeInteger))
        .map((r) => r.map((v, i) => TradeCourse.judge(tour[i].ms, v)))
  } catch {}
  let phase = 'home',
    start = 0,
    trigger = 0,
    round = 0,
    run = [],
    cur = 0,
    seriesBest = 0,
    lastRank = 0,
    readyAt = 0,
    fireAt = 0
  let held = false,
    lastPaint = 0,
    fadeOut
  const panel = $('panel'),
    track = document.querySelector('.track')
  track.replaceChildren(...tour.map(() => document.createElement('b')))
  const active = () => ['wait', 'fire', 'feedback'].includes(phase)
  function state(next, time) {
    phase = next
    document.body.dataset.phase = phase
    start = time
    hide('hud', !active())
    hide('stop', !active())
    hide('home', phase !== 'home')
    hide('end', phase !== 'end')
    hide('boardOpen', active())
  }
  function call(flag, word, sub, style = '') {
    txt('cue', word)
    txt('flag', flag)
    txt('explain', sub)
    $('cue').className = style
  }
  const clean = (team) => team.replace(/ \(\d+\)$/, '')
  const match = (ep) => (grid ? clean(ep.team1) + ' vs ' + clean(ep.team2) : ep.sector)
  function begin() {
    clearTimeout(fadeOut)
    run = []
    cur = 0
    lastRank = 0
    seriesBest = 0
    mixer.play()
    txt('points', '0')
    txt(
      'rank',
      previous.length ? 'LOCAL BEST  ' + fmt(Math.max(...previous.map(score))) : 'FIRST FLIGHT',
    )
    for (const slot of track.children) slot.className = ''
    stage(0, now())
  }
  function stage(n, time) {
    round = n
    const ep = tour[n]
    state('wait', time)
    // Cue onset is deliberately independent of the match length and seed.
    trigger = time + 1250 + Math.random() * 1600 + (n === 0 ? 550 : 0)
    fireAt = Infinity
    track.children[n].className = 'current'
    txt('no', pad(n + 1))
    txt('opponents', match(ep))
    txt(
      'location',
      (grid ? ep.map + '  /  R' + ep.round : 'Arcade') + '  ·  ' + ep.ms + ' ms window',
    )
    call(n === 9 ? 'FINAL ROUND' : 'TARGET LOCKED', 'WAIT', 'Fire on the orange flash')
  }
  function fire() {
    state('fire', now())
    call('WINGMATE DOWN', 'FIRE!', 'Press Space or tap', 'gold')
    mixer.sfx('shot', 1.25, 1 + round * 0.018)
    fireAt = start = now()
  }
  function finish(raw, time) {
    const ep = tour[round],
      res = TradeCourse.judge(ep.ms, raw),
      hit = res.status === 'hit'
    run.push(res)
    state('feedback', time)
    readyAt = time + 1480
    track.children[round].className = hit ? 'ok' : 'x'
    cur = hit ? cur + 1 : 0
    seriesBest = Math.max(seriesBest, cur)
    const rank = TradeCourse.rank(previous, run)
    const move = lastRank > rank ? '   ↑ ' + (lastRank - rank) : ''
    lastRank = rank
    txt(
      'rank',
      previous.length
        ? 'LOCAL  #' + rank + ' OF ' + (previous.length + 1) + move
        : cur
          ? 'STREAK  ×' + cur
          : 'FIRST FLIGHT',
    )
    txt('points', fmt(score(run)))
    if (hit) {
      const record =
        previous.length &&
        previous.every((p) => p[round].status !== 'hit' || p[round].elapsed > res.elapsed)
      const tag = record
        ? 'ROUND RECORD'
        : res.elapsed <= 250
          ? 'LIGHTNING'
          : res.margin <= 100
            ? 'CLOSE CALL'
            : cur >= 3
              ? 'STREAK ×' + cur
              : 'TRADE SECURED'
      call(
        tag,
        '+' + res.points,
        res.elapsed + ' ms   ·   ' + res.margin + ' ms to spare',
        record || res.elapsed <= 250 ? 'gold' : '',
      )
      mixer.sfx('hit', 1.22, 1 + 0.035 * Math.min(cur, 6))
      if (record || res.elapsed <= 250) mixer.sfx('award', 0.41, 1.67)
    } else {
      const early = res.status === 'early'
      call(
        '0 POINTS',
        early ? 'TOO SOON' : 'TOO LATE',
        early ? 'Wait for orange, then fire' : 'Window closed at ' + ep.ms + ' ms',
        'bad',
      )
      mixer.sfx('miss', 1.18, early ? 0.91 : 1.04)
    }
  }
  function detail(i) {
    const ep = tour[i],
      r = run[i],
      body = $('details')
    const hit = r.status === 'hit'
    const line = (tag, text) => {
      const el = document.createElement(tag)
      el.textContent = text
      body.append(el)
    }
    body.replaceChildren()
    if (grid) {
      line('small', 'GRID  /  VALORANT   ·   ' + ep.start.slice(0, 10) + ' UTC')
      line('h4', match(ep))
      line(
        'small',
        'MAP ' + ep.mapNo + '   /   ' + ep.map.toUpperCase() + '   /   ROUND ' + ep.round,
      )
      line(
        'p',
        clean(ep.attacker) +
          ' took out an opponent. ' +
          clean(ep.defender) +
          ' eliminated the attacker ' +
          ep.ms +
          ' ms later.',
      )
      for (const [label, stamp] of [
        ['First elimination', ep.start],
        ['Trade', ep.finish],
      ]) {
        const el = document.createElement('div'),
          t = document.createElement('time')
        t.textContent = stamp.slice(11, -1)
        t.dateTime = stamp
        el.append(label, t)
        body.append(el)
      }
    } else {
      line('small', 'ARCADE  /  SECTOR ' + pad(i + 1))
      line('h4', ep.sector)
      line('p', 'Window · ' + ep.ms + ' ms')
    }
    line(
      'p',
      hit
        ? 'Your shot took ' + r.elapsed + ' ms. You had ' + r.margin + ' ms to spare.'
        : r.status === 'early'
          ? 'You fired before the signal.'
          : 'The window closed before you fired.',
    )
    if (grid)
      line(
        'small',
        'The interval between events includes positioning and team play. It does not measure a player’s reaction time.',
      )
    pause('details', 'Round ' + pad(i + 1))
  }
  function drawTable() {
    const rows = tour.map((ep, i) => {
      const r = run[i],
        hit = r.status === 'hit',
        row = document.createElement('button')
      row.onclick = () => detail(i)
      row.className = 'logGrid'
      row.title = grid
        ? match(ep) +
          ' · ' +
          ep.start.slice(0, 10) +
          ' UTC · ' +
          ep.map +
          ' #' +
          ep.mapNo +
          ' · Round ' +
          ep.round
        : ep.sector
      for (const value of [
        pad(i + 1),
        match(ep),
        ep.ms + ' ms',
        hit ? r.elapsed + ' ms' : r.status,
        r.points,
      ]) {
        const el = document.createElement('span')
        el.textContent = value
        row.appendChild(el)
      }
      row.children[3].className = hit ? 'yes' : 'no'
      return row
    })
    $('log').replaceChildren(...rows)
  }
  function end(time) {
    state('end', time)
    readyAt = time + 350
    const total = score(run),
      count = hits(run).length
    const newBest = previous.length && previous.every((x) => score(x) < total)
    txt(
      'verdict',
      newBest
        ? 'NEW HIGH SCORE'
        : count === 10
          ? 'PERFECT RUN'
          : count >= 7
            ? 'MISSION COMPLETE'
            : 'FLIGHT COMPLETE',
    )
    txt('finalScore', fmt(total))
    txt('hits', count + '/10')
    txt('fastest', best(run))
    txt('streak', '×' + seriesBest)
    txt(
      'placing',
      'Local rank #' +
        lastRank +
        ' of ' +
        (previous.length + 1) +
        '   ·   ' +
        (count
          ? 'Average ' + Math.round(hits(run).reduce((s, c) => s + c.elapsed, 0) / count) + ' ms'
          : 'Wait for the flash'),
    )
    drawTable()
    previous.push(run)
    if (previous.length > 2000) previous.shift()
    try {
      localStorage.setItem(key, JSON.stringify(previous.map((p) => p.map((x) => x.elapsed))))
    } catch {}
    mixer.dim(true)
    if (count) mixer.sfx('award', 0.9)
    fadeOut = setTimeout(() => {
      if (phase === 'end') mixer.stop()
    }, 10500)
  }
  function home() {
    clearTimeout(fadeOut)
    mixer.stop()
    state('home', now())
    run = []
  }
  function pause(id, title) {
    if (panel.open) return

    const labels = {
      mix: 'Sound',
      about: 'How it works',
      records: 'Local high scores',
      breakText: 'Paused',
      details: title,
    }
    for (const k of Object.keys(labels)) hide(k, k !== id)
    txt('modalName', labels[id])
    hide('quit', !active())
    $('resume').firstElementChild.firstChild.nodeValue = active() ? 'Resume ' : 'Back '
    if (id === 'records') {
      const sorted = previous
        .slice()
        .sort(
          (a, b) =>
            score(b) - score(a) ||
            hits(b).length - hits(a).length ||
            hits(a).reduce((t, r) => t + r.elapsed, 0) - hits(b).reduce((t, r) => t + r.elapsed, 0),
        )
      const rows = sorted.slice(0, 8).map((r, i) => {
        const el = document.createElement('div')
        el.className = 'record'
        for (const [tag, str] of [
          ['span', '#' + TradeCourse.rank(previous, r)],
          ['b', fmt(score(r))],
          ['small', hits(r).length + '/10 hits'],
          ['small', best(r)],
        ]) {
          const e = document.createElement(tag)
          e.textContent = str
          el.append(e)
        }
        return el
      })
      if (!rows.length) rows.push('Finish a run to set the first score.')
      $('records').replaceChildren(...rows)
    }
    if (id !== 'mix') mixer.dim(true)
    panel.showModal()
  }
  function back() {
    if (!panel.open) return
    panel.close()
    mixer.unlock()
    if (phase === 'home') mixer.stop()
    else mixer.dim(phase === 'end')
    if (phase === 'wait' || phase === 'fire') stage(round, now())
    if (phase === 'feedback') readyAt = now() + 700
    document.activeElement?.blur()
  }
  function press(time = now()) {
    if (panel.open) {
      back()
      return
    }
    if (phase === 'home' || (phase === 'end' && time >= readyAt)) {
      begin()
      return
    }
    if (phase === 'wait') {
      finish(-Math.max(1, trigger - time), time)
      return
    }
    if (phase === 'fire') finish(time - fireAt, time)
  }
  // Prefer input timestamps on the performance timeline. Never allow a queued
  // pre-flash press to count as a hit when received during a slow frame.
  function inputTime(e) {
    const t = now()
    return e.timeStamp > 0 && e.timeStamp <= t + 1 && t - e.timeStamp < 60000
      ? Math.min(e.timeStamp, t)
      : t
  }
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      if (!panel.open && active()) pause('breakText')
      return
    }
    if (e.code !== 'Space' && e.key !== ' ') return
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (
      e.target.closest?.('button:focus-visible') &&
      !['play', 'again', 'resume', 'exitPanel'].includes(e.target.id)
    )
      return
    e.preventDefault()
    if (e.repeat || held) return
    held = true
    press(inputTime(e))
  })
  document.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.key === ' ') held = false
  })
  $('stage').addEventListener('pointerdown', (e) => {
    if (
      e.button !== 0 ||
      !e.isPrimary ||
      e.target.closest('button,nav') ||
      phase === 'end' ||
      panel.open
    )
      return
    e.preventDefault()
    document.activeElement?.blur()
    press(inputTime(e))
  })
  for (const id of ['play', 'again'])
    $(id).onclick = () => {
      $(id).blur()
      press()
    }
  $('menu').onclick = () => {
    $('menu').blur()
    home()
  }
  $('info').onclick = () => pause('about')
  $('volume').onclick = () => {
    mixer.unlock()
    pause('mix')
  }
  $('boardOpen').onclick = () => pause('records')
  $('stop').onclick = () => pause('breakText')
  $('resume').onclick = $('exitPanel').onclick = back
  $('quit').onclick = () => {
    panel.close()
    home()
    document.activeElement?.blur()
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    back()
  }
  panel.onclick = (e) => {
    if (e.target === panel) {
      const b = panel.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
        back()
    }
  }
  hide('full', !document.fullscreenEnabled)
  $('full').onclick = async () => {
    $('full').blur()
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {}
  }
  window.addEventListener('blur', () => {
    held = false
    if (active()) pause('breakText')
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active()) pause('breakText')
  })
  function loop() {
    let t = now()
    if (!panel.open) {
      if (phase === 'wait' && t >= trigger) fire()
      else if (phase === 'fire' && t - fireAt >= tour[round].ms) finish(Infinity, t)
      else if (phase === 'feedback' && t >= readyAt) round === 9 ? end(t) : stage(round + 1, t)
      t = now()
      if (active() || t - lastPaint >= 30) {
        arena.paint(t, phase, t - start, tour[round], run.at(-1), false)
        lastPaint = t
      }
    }
    requestAnimationFrame(loop)
  }
  loop()
})()

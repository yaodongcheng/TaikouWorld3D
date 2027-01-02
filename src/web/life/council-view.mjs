// Approved first-volume council surfaces (F03, F08, F10), rebuilt as live
// controls. Nothing here decides eligibility, policy or mission state.

function han(value) {
  const n = Number(value)
  if (!Number.isSafeInteger(n) || n < 0 || n > 99) return String(value)
  const digits = '零一二三四五六七八九'
  if (n < 10) return digits[n]
  const tens = Math.floor(n / 10), ones = n % 10
  return (tens === 1 ? '' : digits[tens]) + '十' + (ones ? digits[ones] : '')
}

function button(tag, parent, cls, words) {
  const el = document.createElement(tag)
  el.type = 'button'
  el.className = cls
  if (words !== undefined) el.textContent = words
  parent.append(el)
  return el
}

export function councilAgenda(parent, view, make) {
  if (!view?.active) return
  const bar = make('aside', parent, 'agenda')
  bar.setAttribute('aria-label', '评定方针')
  const heading = make('div', bar, 'agenda-title')
  make('span', heading, '', '评定')
  make('b', heading, '', view.agenda.house)
  for (const [label, key] of [['大方针', 'goal'], ['战略', 'strategy'], ['方针', 'policy']]) {
    const cell = make('div', bar, 'agenda-cell')
    make('small', cell, '', label)
    make('b', cell, '', view.agenda[key])
  }
}

export function volunteerPaper(parent, view, make, send) {
  const layer = make('div', parent, 'paper-layer')
  const paper = make('section', layer, 'paper-view mission-paper')
  paper.setAttribute('role', 'dialog')
  paper.setAttribute('aria-modal', 'true')
  paper.setAttribute('aria-label', '自荐主命')

  const head = make('header', paper, 'paper-head')
  const title = make('h2', head, '', '自荐主命')
  const icon = make('i', title, 'paper-icon')
  icon.setAttribute('aria-hidden', 'true')
  title.prepend(icon)
  make('span', head, 'paper-byline', view.self.name + '　/　' + view.self.rank)

  const columns = make('div', paper, 'mission-columns')
  for (const label of ['主命', '对象', '最低身份', '相关技能'])
    make('span', columns, '', label)

  const rows = make('div', paper, 'mission-rows')
  let current
  view.missions.forEach(mission => {
    const selected = mission.id === view.focused
    if (selected) current = mission
    const row = button('button', rows, 'mission-row' + (selected ? ' current' : '') + (mission.eligible ? '' : ' unavailable'))
    row.dataset.mission = mission.id
    row.setAttribute('aria-label', mission.title + '，最低身份' + mission.minimum + '，' + (mission.eligible ? '可自荐' : '身份不足'))
    if (selected) row.setAttribute('aria-current', 'true')
    for (const [cellIndex, value] of [mission.title, mission.target, mission.minimum, mission.skills].entries()) {
      const cell = make('span', row, '', value)
      if (cellIndex === 2 && !mission.eligible) make('i', cell, 'denied', ' ×')
    }
    row.onclick = () => send('pick', mission.id)
  })

  const foot = make('footer', paper, 'mission-foot')
  make('span', foot, 'mission-count', '1 – ' + view.missions.length + ' / ' + view.missions.length)
  const selected = current || view.missions[0]
  const summary = selected
    ? selected.eligible
      ? '期限 ' + han(selected.days) + ' 日　·　公费 ' + selected.publicCost
      : '最低身份 ' + selected.minimum + '　·　尚不可自荐'
    : ''
  make('span', foot, 'mission-summary' + (view.notice ? ' notice' : ''), view.notice || summary)
  const tools = make('div', foot, 'paper-actions')
  const back = button('button', tools, 'paper-button', '返回')
  back.onclick = () => send('back')
  if (selected) {
    const ok = button('button', tools, 'paper-button primary', '自荐' + selected.title)
    ok.disabled = !selected.eligible
    ok.onclick = () => send('ok')
  }
}

export function decreeSheet(parent, view, make, send) {
  const sheet = view.decree
  if (!sheet) return
  const layer = make('div', parent, 'paper-layer decree-layer')
  const paper = make('section', layer, 'paper-view decree-paper' + (view.plain ? ' plain' : ''))
  paper.setAttribute('role', 'dialog')
  paper.setAttribute('aria-modal', 'true')
  paper.setAttribute('aria-label', '主命状')
  const mission = sheet.mission

  if (!view.plain) {
    const hand = make('div', paper, 'decree-hand')
    const addressee = make('div', hand, 'decree-col decree-addressing')
    const mon = make('span', addressee, 'decree-mon', sheet.house)
    mon.setAttribute('aria-hidden', 'true')
    make('h2', addressee, 'decree-title', '主命状')
    make('p', addressee, 'decree-names', sheet.name + '　殿')

    const command = make('div', hand, 'decree-col decree-command')
    make('h3', command, 'decree-kind', mission.title)
    make('p', command, 'decree-goal', mission.summary)
    const limit = make('p', command, 'decree-deadline')
    make('em', limit, '', '期限')
    make('span', limit, '', han(mission.days) + '日')

    const issuer = make('div', hand, 'decree-col decree-issuer')
    make('p', issuer, 'decree-public', '公费　' + mission.publicCost)
    make('p', issuer, 'decree-date', sheet.dateLabel)
    make('p', issuer, 'decree-signature', sheet.issuer)
    make('span', issuer, 'decree-seal', sheet.issuer)
  } else {
    make('h2', paper, 'decree-plain-title', '主命状')
    const plain = make('dl', paper, 'decree-plain')
    for (const [key, value] of [
      ['受命人', sheet.name + '　' + sheet.rank],
      ['主命', mission.title],
      ['目标', mission.summary],
      ['期限', han(mission.days) + '日'],
      ['公费', mission.publicCost],
      ['复命对象', sheet.issuer],
      ['日期', sheet.dateLabel]
    ]) {
      make('dt', plain, '', key)
      make('dd', plain, '', value)
    }
  }

  const foot = make('footer', layer, 'decree-foot')
  const status = make('div', foot, 'decree-status')
  make('b', status, '', '已记入手札')
  make('strong', status, '', '尚余' + han(sheet.remainDays) + '日')
  make('span', status, '', '复命对象　' + sheet.issuer)
  const tools = make('div', foot, 'paper-actions')
  const change = button('button', tools, 'paper-button plain-switch', view.plain ? '手写原件' : '横排释文')
  change.onclick = () => send('list')
  const ok = button('button', tools, 'paper-button primary', '回到席上')
  ok.onclick = () => send('ok')
}

export function amountPaper(parent, view, make, send) {
  const grant=view.kind==='award'
  const layer = make('div', parent, 'paper-layer amount-layer'+(grant?' award-layer':''))
  const paper = make('section', layer, 'paper-view amount-paper')
  paper.setAttribute('role', 'dialog')
  paper.setAttribute('aria-modal', 'true')
  paper.setAttribute('aria-label', view.title)
  const title = make('h2', paper, 'amount-title', view.title)
  const icon = make('i', title, 'paper-icon')
  icon.setAttribute('aria-hidden', 'true')
  title.prepend(icon)
  make('p', paper, 'amount-hint', view.kind==='sale'?view.hint+'　主命至少 '+view.goal+' 贯':view.hint)
  make('p', paper, 'amount-prompt', view.prompt)
  const row = make('div', paper, 'amount-row')
  const low = button('button', row, 'paper-button amount-quick', grant?'最少':'最小')
  const box = make('label', row, 'amount-box')
  const input = document.createElement('input')
  input.type = 'text'
  input.id = 'amountInput'
  input.min = String(view.min)
  input.max = String(view.max)
  input.step = '1'
  input.value = String(view.value)
  input.inputMode = 'numeric'
  input.setAttribute('aria-label', view.prompt)
  box.append(input)
  make('span', box, 'amount-unit', view.unit)
  const high = button('button', row, 'paper-button amount-quick', grant?'最多':'最大')
  const quantity = () => /^[0-9]+$/.test(input.value) ? Number(input.value) : NaN
  const total = make('p', paper, 'amount-total')
  const update = () => {
    const value = quantity()
    const invalid=!Number.isSafeInteger(value)||value<view.min||value>view.max
    if(grant){
      ok.disabled=invalid
      input.setAttribute('aria-invalid',String(invalid))
    }
    if(invalid){
      total.textContent='请输入 '+view.min+'～'+view.max+' 之间的整数'
      return
    }
    total.textContent = grant?'剩余军费 '+(view.max-value).toLocaleString('zh-CN')+' 贯':view.kind === 'sale'
      ? `${value}千石 → ${value * view.price}贯　｜　兵粮 ${view.rice} 石　｜　私财 ${view.money} 贯`
      : `缴纳 ${value} 贯　｜　私财 ${view.money} 贯 → ${Math.max(0, view.money - value)} 贯`
  }
  input.oninput = update
  low.onclick = () => { input.value = String(view.min); update(); input.focus() }
  high.onclick = () => { input.value = String(view.max); update(); input.focus() }
  if (view.error) make('p', paper, 'amount-error', view.error)
  const actions = make('footer', paper, 'amount-actions')
  const back = button('button', actions, 'paper-button', grant?'取消':'返回')
  back.onclick = () => send('back')
  const ok = button('button', actions, 'paper-button primary', grant?'确定':'决定')
  ok.onclick = () => send('amount', quantity())
  update()
  input.onkeydown = event => {
    if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); ok.click() }
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); back.click() }
  }
  input.focus()
  input.select()
}

// Versioned event definitions. Rules live in runtime/AI; these files only
// carry places, people, units, authority, initial state and source-marked
// historical opportunities. New events should be added here rather than by
// editing another branch into the runtime.
import {names, ownership, gates, troops, opening, unitHouses} from '../scenario.mjs'

function materialize(def, mapHash) {
  const sites = structuredClone(def.sites)
  const units = {}
  for (const [unitId, raw] of Object.entries(def.units)) {
    const members = []
    const add = id => { if (id && !members.includes(id)) members.push(id) }
    add(raw.leader)
    for (const [id, p] of Object.entries(def.people || {})) if (p.unit === unitId) add(id)
    for (const id of raw.members || []) add(id)
    if (raw.leader && !def.people?.[raw.leader]) {
      def.people ??= {}
      def.people[raw.leader] = {name: raw.leaderName || raw.name + '将', side: raw.side, role: 'commander',
        unit: unitId, authority: [unitId]}
    }
    const size = raw.size ?? raw.members?.length ?? members.length
    let i = 1
    while (members.length < size) add(unitId + '-' + i++)
    units[unitId] = {id: unitId, name: raw.name, side: raw.side, leader: raw.leader, home: raw.home,
      house:raw.house??raw.side,
      at: raw.at ?? raw.home, members, size: members.length, goal: raw.goal ?? null,
      boss: raw.boss ?? null, prep: raw.prep ?? 0, kind: raw.kind || 'company',
      arms: raw.arms ? structuredClone(raw.arms) : {spear:1}}
  }
  const people = {}
  for (const [unitId, unit] of Object.entries(units)) {
    // Weighted round robin assigns the same arm to the same roster ID
    // across saves, changes of command, casualties and rank rotations.
    const arms=Object.entries(unit.arms),balance=Object.fromEntries(arms.map(([arm])=>[arm,0]))
    for (const id of unit.members) {
      for (const [key,share] of arms) balance[key]+=share
      const arm=arms.reduce((a,b)=>balance[a[0]]>=balance[b[0]]?a:b)[0]
      balance[arm]--
      const spec = def.people?.[id] || {}
      const role = spec.role || (id === unit.leader ? 'commander' : 'ashigaru')
      people[id] = {
        ...spec, arm,
        name: spec.name || (id === unit.leader ? unit.name : unit.name + ' 兵'),
        side: spec.side || unit.side,
        role,
        unit: unitId,
        authority: [...new Set(spec.authority || (id === unit.leader ? [unitId] : []))],
      }
    }
  }
  for (const [id, person] of Object.entries(people)) {
    if (person.commandAll) {
      person.authority = [...new Set([...person.authority,
        ...Object.values(units).filter(u => u.side === person.side).map(u => u.id)])]
    }
    if (!people[id].authority.length && id === units[person.unit]?.leader) people[id].authority = [person.unit]
  }
  const leaders = (def.leaders || Object.keys(people).filter(id => people[id].role === 'daimyo' ||
    people[id].role === 'general' || people[id].role === 'heir' || people[id].role === 'commander'))
  return {
    id: def.id, version: def.version, title: def.title, dateLabel: def.dateLabel,
    endAt: def.endAt ?? null, endLabel: def.endLabel || '合卷',
    mapHash, sites, factions: def.factions || {}, people, units, leaders,
    autonomy: [...(def.autonomy || [])],
    objectives: structuredClone(def.objectives || {}),
    muster: def.muster, standing: def.standing || [],
    hostile: structuredClone(def.hostile || []),
    forts: structuredClone(def.forts || {}),
    weather: structuredClone(def.weather || []),
    initialFacts: structuredClone(def.initialFacts || {}),
    opportunities: structuredClone(def.opportunities || []), metadata: structuredClone(def.metadata || {}),
  }
}

export function buildOwari1560(map) {
  const sites = {}
  for (const id of Object.keys(map.sites)) {
    sites[id] = {name: id, x: map.sites[id].x, y: map.sites[id].y, owner: null}
  }
  // This adapter reads the original Owari data until the scenario migration
  // moves those literals here; it does not create a second Owari roster.
  const openingMap = opening(map.grid, map.roster, map.hash)
  for (const id of Object.keys(names)) sites[id] = {
    name: names[id], x: openingMap.sites[id].x, y: openingMap.sites[id].y,
    owner: ownership[id] ?? null, gate: gates[id] ?? null,
  }
  const units = {}, people = {}
  // Life-course identity: the same people keep stable IDs across 1560 and
  // 1582. The separate legacy world still uses its original unit/leader IDs.
  const leaderId = {oda: 'nobunaga', ima: 'yoshimoto', matsu: 'ieyasu'}
  const leaderName = {oda: '织田信长', ima: '今川义元', matsu: '松平元康'}
  const arms = {
    oda:{spear:.52,bow:.24,gun:.12,horse:.12}, ima:{spear:.52,bow:.2,gun:.08,horse:.2},
    matsu:{spear:.58,bow:.22,gun:.05,horse:.15}, rear:{spear:.56,bow:.2,gun:.12,horse:.12},
    wing:{spear:.55,bow:.15,gun:.1,horse:.2},
  }
  const named = {
    mori_shinsuke: {name: '毛利新介', side: 'oda', role: 'guard', unit: 'oda'},
    happi_koheita: {name: '服部小平太', side: 'oda', role: 'guard', unit: 'oda'},
    maeda_toshiie: {name: '前田利家', side: 'oda', role: 'ronin', unit: 'rear'},
  }
  for (const [id, name, side, home, n, boss, goal, prep] of troops) {
    const members = Array.from({length: n}, (_, i) => i ? id + '-' + i : id)
    if (leaderId[id]) members[0] = leaderId[id]
    if (id === 'oda') { members[1] = 'mori_shinsuke'; members[2] = 'happi_koheita' }
    if (id === 'rear') members[1] = 'maeda_toshiie'
    units[id] = {name, side, house:unitHouses[id], leader: members[0], home, at: home, members, size: n, goal, prep, boss, arms:arms[id]}
    for (const personId of members) {
      const isLeader = personId === members[0]
      people[personId] = isLeader
        ? {name: leaderName[id] || name, side, role: boss === null ? 'daimyo' : 'commander',
          unit: id, commandAll: boss === null && (id === 'oda' || id === 'ima')}
        : named[personId] || {name: name + '兵 ' + personId.split('-').at(-1), side, role: 'ashigaru', unit: id}
    }
  }
  // Character diction only. The same decision events work with other casts.
  people.yoshimoto.battleLines={rally:'何人喧哗？来人，护住本阵！',resist:'想取我{name}的首级？来啊！',withdraw:'收拢队伍，随本公退下！'}
  people.nobunaga.battleLines={rally:'慌什么！随我迎敌！',resist:'好胆量！上前来！',withdraw:'勿恋战！收兵！'}
  return materialize({
    id: 'owari1560', version: 'owari-1560.chronicle-1', title: '桶狭间之战', dateLabel: '永禄三年 五月十九日',
    endAt: 86400, endLabel: '尾张一日合卷',
    sites, units, people, leaders: ['nobunaga', 'yoshimoto', 'ieyasu', 'mori_shinsuke', 'happi_koheita', 'maeda_toshiie'],
    factions: {oda:{name:'织田家'}, ima:{name:'今川家'}},
    objectives:{
      nobunaga:{unit:'oda',goal:'zen',window:'owari_intercept',requires:'owari_alarm',
        lead:{sender:'maru',from:'maru',to:'kiy'},enemies:['ima'],
        legs:[['reactAlarm','kiy','zen','前线告急，先赴善照寺']]},
      ieyasu:{unit:'matsu',goal:'maru',after:units.matsu.prep,legs:[
        ['relieveMaru','odaka','maru','丸根方向，按原令进兵']]},
      yoshimoto:{unit:'ima',goal:'pass',after:units.ima.prep,legs:[
        ['advanceEast','kutsu','pass','继续西进，进逼东丘']]},
    },
    muster: true,
    standing: ['wing'],
    autonomy: ['yoshimoto', 'ieyasu', 'maru', 'washi', 'nobunaga'],
    hostile: [['oda', 'ima']],
    weather: [{from:4 * 3600 + 45 * 60, to:5 * 3600 + 35 * 60, kind:'rain', label:'骤雨'}],
    opportunities: [
      {id: 'owari_intercept', title: '尾张拦截', window: [0, 8 * 3600],
        requires: [{type: 'alive', person: 'nobunaga', label: '织田信长尚在'},
          {type: 'alive', person: 'yoshimoto', label: '今川义元尚在'},
          {type: 'personAt', person: 'nobunaga', site: 'zen', label: '织田本队抵达善照寺'}]},
      {id: 'owari_south', title: '南线接触', window: [0, 86400],
        requires: [{type: 'unitAt', unit: 'matsu', site: 'odaka', label: '松平队在大高'}]},
    ],
    metadata: {sources: ['docs/design/OWARI-OPENING.md', 'docs/design/BATTLE-EVIDENCE.md'],
      note: 'Legacy Owari adapter; exact raw literals remain in src/web/sim/scenario.mjs until W1 completes migration.'},
  }, map.hash)
}

export const HONNOJI_SITES = {
  tanba: [211.5, 177.5], takamatsu: [163.5, 176.5], sakai: [201.06, 194.95],
  honnoji: [213.25, 179.25], myokakuji: [215.75, 179.75], nijo: [213.25, 180.75],
  kyoto_streets: [213.25, 180.25], ibaraki: [209.25, 185.25], yamazaki: [208.25, 184.25],
  okazaki: [247.5, 193.5],
}

export function buildHonnoji1582(survey) {
  const sites = {
    tanba: {name: '丹波龟山', owner: 'akechi'},
    takamatsu: {name: '备中高松', owner: 'mori'},
    sakai: {name: '堺', owner: 'tokugawa'},
    honnoji: {name: '本能寺', owner: 'oda'},
    myokakuji: {name: '妙觉寺', owner: 'oda'},
    nijo: {name: '二条新御所', owner: 'oda'},
    kyoto_streets: {name: '京都街巷', owner: null},
    ibaraki: {name: '茨木', owner: 'nakagawa'},
    yamazaki: {name: '山崎', owner: null},
    okazaki: {name: '冈崎城', owner: 'tokugawa'},
  }
  for (const [id, front] of Object.entries({honnoji:22, nijo:18, myokakuji:20, kyoto_streets:16}))
    sites[id].front = front
  for (const [id, [x, y]] of Object.entries(HONNOJI_SITES)) Object.assign(sites[id], {x, y})
  for (const id of Object.keys(sites)) {
    if (!survey.grid.at(sites[id].x, sites[id].y) || survey.grid.afloat(sites[id].x, sites[id].y))
      throw Error('本能寺剧本落点不可通行 ' + id)
  }
  const people = {
    nobunaga: {name: '织田信长', side: 'oda', role: 'daimyo', unit: 'oda-retinue', commandAll: true,
      battleLines:{rally:'莫慌！近侍随我来！',resist:'竟杀到这里来了么！'}},
    mori_ran: {name: '森乱', side: 'oda', role: 'guard', unit: 'oda-retinue'},
    mitsuhide: {name: '明智光秀', side: 'akechi', role: 'general', unit: 'akechi-main', commandAll: true,
      battleLines:{rally:'收拢队伍，勿让敌兵穿过！',resist:'到此为止了！'}},
    nobutada: {name: '织田信忠', side: 'oda', role: 'heir', unit: 'oda-heir-guard', authority: ['oda-heir-guard'],
      battleLines:{rally:'近侍何在？守住这里！',resist:'随我迎敌，莫乱了阵脚！'}},
    mori_shinsuke: {name: '毛利新介', side: 'oda', role: 'guard', unit: 'oda-nijo-guard', authority: ['oda-nijo-guard']},
    hideyoshi: {name: '羽柴秀吉', side: 'oda', role: 'general', unit: 'hashiba-main', authority: ['hashiba-main', 'hashiba-vanguard']},
    ieyasu: {name: '德川家康', side: 'tokugawa', role: 'daimyo', unit: 'tokugawa-escort', commandAll: true},
    nakagawa: {name: '中川清秀', side: 'nakagawa', role: 'lord', unit: 'nakagawa-guard', authority: ['nakagawa-guard']},
    mori_terumoto: {name: '毛利辉元', side: 'mori', role: 'daimyo', unit: 'mori-clan', commandAll: true},
  }
  const units = {
    'akechi-main': {name: '明智本队', side: 'akechi', leader: 'mitsuhide', home: 'tanba', size: 140,
      arms:{spear:.5,bow:.2,gun:.15,horse:.15}},
    'akechi-vanguard': {name: '明智先锋', side: 'akechi', leader: 'akechi-vanguard-leader',
      leaderName: '明智先锋将', home: 'tanba', size: 90, arms:{spear:.55,bow:.15,gun:.1,horse:.2}},
    'akechi-reserve': {name: '明智后备', side: 'akechi', leader: 'akechi-reserve-leader',
      leaderName: '明智后备将', home: 'tanba', size: 80, arms:{spear:.6,bow:.2,gun:.1,horse:.1}},
    'oda-retinue': {name: '信长近侍', side: 'oda', leader: 'nobunaga', home: 'honnoji', size: 60,
      arms:{spear:.6,bow:.15,gun:.05,horse:.2}},
    'oda-heir-guard': {name: '信忠众', side: 'oda', leader: 'nobutada', home: 'myokakuji', size: 90,
      arms:{spear:.55,bow:.2,gun:.1,horse:.15}},
    'oda-nijo-guard': {name: '二条守军', side: 'oda', leader: 'mori_shinsuke', home: 'nijo', size: 55,
      arms:{spear:.55,bow:.25,gun:.1,horse:.1}},
    'hashiba-main': {name: '羽柴本队', side: 'oda', leader: 'hideyoshi', home: 'takamatsu', size: 130,
      arms:{spear:.5,bow:.2,gun:.2,horse:.1}},
    'hashiba-vanguard': {name: '羽柴先锋', side: 'oda', leader: 'hashiba-vanguard-leader',
      leaderName: '羽柴先锋将', home: 'takamatsu', size: 70, arms:{spear:.55,bow:.15,gun:.15,horse:.15}},
    'mori-clan': {name: '毛利军', side: 'mori', leader: 'mori_terumoto', home: 'takamatsu', size: 170,
      arms:{spear:.55,bow:.25,gun:.05,horse:.15}},
    'tokugawa-escort': {name: '家康随行', side: 'tokugawa', leader: 'ieyasu', home: 'sakai', size: 30,
      arms:{spear:.5,bow:.1,gun:.1,horse:.3}},
    'nakagawa-guard': {name: '中川众', side: 'nakagawa', leader: 'nakagawa', home: 'ibaraki', size: 60,
      arms:{spear:.55,bow:.25,gun:.1,horse:.1}},
  }
  return materialize({
    id: 'honnoji1582', version: 'honnoji-1582.chronicle-1', title: '本能寺之变',
    dateLabel: '天正十年 六月初一日夜', endAt: 2 * 86400, endLabel: '京都变局合卷', sites,
    factions: {
      oda: {name: '织田家'}, akechi: {name: '明智军'}, mori: {name: '毛利家'},
      tokugawa: {name: '德川家'}, nakagawa: {name: '中川家'},
    },
    units,
    people,
    leaders: ['mitsuhide', 'nobunaga', 'mori_ran', 'nobutada', 'mori_shinsuke', 'hideyoshi', 'ieyasu', 'nakagawa'],
    objectives:{
      mitsuhide:{unit:'akechi-main',goal:'honnoji',window:'kyoto_crisis',enemies:['oda'],
        follow:{id:'attackNijo',from:'honnoji',to:'nijo',reason:'本能寺已定，移兵二条新御所'},legs:[
        ['bypassKyoto','tanba','honnoji','避开已知的街口守备，直趋本能寺',-3600],
        ['marchKyoto','tanba','kyoto_streets','挥军入京，改变西进方向'],
        ['stormHonnoji','kyoto_streets','honnoji','事机已至，进逼本能寺']]},
      ieyasu:{unit:'tokugawa-escort',goal:'okazaki',after:6*3600,requires:'sakai_rumor',legs:[
        ['leaveSakai','sakai','okazaki','堺地听闻京都异变，取东海道归国']]},
      nobutada:{unit:'oda-heir-guard',goal:'nijo',requires:'kyoto_news',lead:{sender:'nobunaga',from:'honnoji',to:'myokakuji'},legs:[
        ['hearNews','myokakuji','nijo','闻京都变报，转入二条新御所']]},
      hideyoshi:{unit:'hashiba-vanguard',goal:'kyoto_streets',requires:'kyoto_news',lead:{sender:'nobutada',from:'myokakuji',to:'takamatsu'},legs:[
        ['eastReturn','takamatsu','kyoto_streets','京都变报，先遣东返']]},
    },
    autonomy: ['mitsuhide', 'nobunaga', 'mori_ran', 'nobutada', 'hideyoshi', 'nakagawa', 'ieyasu'],
    initialFacts: {
      ieyasu: {sakai_rumor: {claims: {kyoto: 'rumour_of_disturbance', source: 'sakai_merchants'},
        source: 'sakai_merchants', mail: null, observedAt: 0, sentAt: 0, arrivedAt: 0}},
    },
    hostile: [['akechi', 'oda']],
    forts: {nijo:{gate:60}, takamatsu:{gate:50}},
    opportunities: [
      {id: 'kyoto_crisis', title: '京都变起', window: [0, 6 * 3600], requires: [
        {type: 'alive', person: 'nobunaga', label: '织田信长尚在'},
        {type: 'alive', person: 'mitsuhide', label: '明智光秀尚在'},
        {type: 'personAt', person: 'mitsuhide', site: 'kyoto_streets', label: '光秀抵达京都街巷'}]},
      {id: 'west_siege', title: '备中围城', window: [0, 6 * 3600], requires: [
        {type: 'alive', person: 'hideyoshi', label: '羽柴秀吉尚在'},
        {type: 'unitAt', unit: 'hashiba-main', site: 'takamatsu', label: '羽柴本队在备中高松'},
        {type: 'alive', person: 'mori_terumoto', label: '毛利辉元尚在'}]},
      {id: 'nijo_alarm', title: '二条警备', window: [0, 6 * 3600], requires: [
        {type: 'alive', person: 'nobutada', label: '织田信忠尚在'},
        {type: 'unitAt', unit: 'oda-heir-guard', site: 'myokakuji', label: '信忠众在妙觉寺'}]},
    ],
    metadata: {
      sources: ['docs/design/TWO-BATTLES.md', 'docs/design/BATTLE-RULES.md', 'docs/design/BATTLE-EVIDENCE.md'],
      schedule: '六月一日夜至二日拂晓为 slice；数日后的回师与评定需后续 W3/W6 数据。',
      assumptions: '人物位置、军力数字与京都细部为可玩性初态，不是史实精确值；见 BATTLE-EVIDENCE。',
    },
  }, survey.hash)
}

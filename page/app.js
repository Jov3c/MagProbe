const copy = {
  probe: ['模型检测', 'Detection'], bank: ['指纹库', 'Bank'],
  library: ['本地指纹库', 'Local reference bank'], updated: ['更新于', 'Updated'],
  responses: ['样本数', 'Samples'], allFamilies: ['全部系列', 'All families'],
  findBank: ['搜索模型或系列', 'Search models or families'],
  bankLoading: ['正在读取指纹库…', 'Loading reference bank…'],
  bankError: ['无法读取指纹库，请检查插件安装文件。', 'Cannot read the bank. Check the plugin files.'],
  refresh: ['刷新模型', 'Refresh models'],
  provider: ['供应商', 'Provider'], model: ['模型', 'Model'],
  search: ['搜索模型', 'Search models'], noMatches: ['没有匹配的模型', 'No matching models'],
  pick: ['请选择模型', 'Select a model'], seen: ['已检测', 'Checked'],
  noProvider: ['暂无供应商', 'No providers'],
  cost: ['每次检测发送 3 次请求，可能产生费用', '3 requests per run. Charges may apply.'],
  ready: ['准备就绪', 'Ready to run'],
  intro: ['开始检测后，这里会显示采样进度和候选模型排名。', 'Start a check to see sample progress and model rankings here.'],
  route: ['路由组可能使用不同供应商。', 'Routing groups may use different providers.'],
  run: ['开始检测', 'Run detection'], retry: ['重新检测', 'Run again'], cancel: ['取消检测', 'Cancel'],
  samples: ['正在采样', 'Sampling'], sample: ['样本', 'Sample'], result: ['检测结果', 'Results'],
  queued: ['等待中', 'Queued'], waiting: ['请求中', 'Requesting'], streaming: ['接收中', 'Receiving'],
  truncated: ['回复截断', 'Truncated'], failed: ['请求失败', 'Request failed'],
  complete: ['已完成', 'Complete'], cancelled: ['已取消', 'Cancelled'],
  stopped: ['检测已取消，已发出的请求仍可能计费。', 'Check cancelled. Requests already sent may incur charges.'],
  retained: ['已取消本次检测，下方显示上次结果。', 'Check cancelled. The previous result is shown below.'],
  valid: ['有效样本', 'Valid samples'], finished: ['已处理', 'Processed'],
  target: ['检测目标', 'Target'], checked: ['检测于', 'Checked at'],
  details: ['采样明细', 'Samples'], candidate: ['候选模型', 'Candidate'], family: ['模型系列', 'Family'],
  unsaved: ['当前语言仅在本页生效。', 'The language change applies only to this page.'],
  closest: ['最接近的模型', 'Closest match'], confidence: ['置信度', 'Confidence'],
  loading: ['正在获取模型…', 'Loading models…'],
  removed: ['原模型已不可用，请重新选择模型。', 'The previous model is unavailable. Select another model.'],
  empty: ['请先在 Magpie 中配置供应商，再刷新模型。', 'Configure a provider in Magpie and refresh.'],
  gateway: ['无法获取模型，请检查网关后刷新。', 'Check the gateway connection and refresh.'],
  error: ['检测中断，请检查网关和本地指纹库。', 'Check the gateway connection and local reference bank.'],
  busy: ['已有检测正在进行，请稍后重试。', 'A detection is already running. Try again later.'],
  unavailable: ['暂时无法判断', 'Inconclusive'],
  auth: ['认证或权限不足', 'Access denied'], rateLimit: ['请求受限', 'Rate limited'],
  timeout: ['请求超时', 'Timed out'], refused: ['模型拒绝回答', 'Model refused'],
  invalid: ['回复格式或数量不符', 'Invalid sample'], network: ['无法连接网关', 'Gateway unreachable'],
  upstream: ['上游服务错误', 'Upstream error'],
  check: ['未获得有效样本，请查看采样明细。', 'No valid samples. Review the error for each request.'],
  checkAuth: ['请在 Magpie 中检查网关凭据和该模型的访问权限。', 'Check the gateway credentials and model permissions in Magpie.'],
  checkRate: ['请求受到限流，请稍后重试或检查供应商的用量限制。', 'Wait before retrying or check the provider’s rate limits.'],
  checkTimeout: ['请求均已超时，请检查供应商连接后重试。', 'All requests timed out. Check the provider connection and retry.'],
  checkNetwork: ['请确认 Magpie 网关正在运行，再刷新模型。', 'Make sure the Magpie gateway is running, then refresh the models.'],
  scoring: ['采样已完成，但本地评分失败。请检查指纹库是否完整。', 'Sampling finished, but local scoring failed. Check the reference bank.'],
  uncalibrated: ['本次排名没有可用的校准数据，无法显示置信度。', 'Calibration is unavailable for this ranking.'],
  notModel: ['回复与指纹库中的模型特征差异较大，无法可靠排名。', 'Replies differ too much from the reference bank for a reliable ranking.'],
  insufficient: ['有效样本不足，请检查采样状态后重试。', 'Insufficient samples. Review the sample status and try again.'],
  partial: ['仅供参考。需要 3 份有效样本才能计算置信度。', 'Preliminary ranking. Confidence requires three valid samples.'],
  low: ['置信度较低。', 'Low confidence.'],
  note: ['排名仅基于 Dubias 指纹库，不能单独证明模型身份。', 'Ranks are relative to the Dubias reference bank and cannot establish identity.'],
  more: ['查看全部', 'Show all'], less: ['收起', 'Show fewer']
}

const $ = id => document.getElementById(id)
const t = key => copy[key][Number($('language').value === 'en')]
const provider = $('provider'), model = $('model')
const menu = $('menu'), search = $('search'), choices = $('choices')
const group = id => id.includes('/') ? id.split('/')[0] : 'Gateway'
const nameOf = id => id.slice(id.indexOf('/') + 1) || id
const root = document.documentElement
$('language').value = root.lang
const params = new URLSearchParams(location.search)
root.style.colorScheme = params.get('theme') || 'light dark'
if (location.hash) {
  const tokens = JSON.parse(decodeURIComponent(location.hash.slice(1)))
  for (const name of ['bg','card','fg','muted','line','accent','accent-fg','green','amber','font']) {
    if (tokens[name]) root.style.setProperty('--' + name, tokens[name])
  }
}

const reports = new Map()
let models = [], states = [], result, controller, message, expanded, firstLoad = true
const percent = value => (value * 100).toFixed(1) + '%'
const headers = { 'X-MagProbe': 'MAGPROBE_TOKEN' }

function showSteps() {
  const count = states.filter(state => ['complete','failed','truncated'].includes(state)).length
  $('meta').textContent = (result ? t('valid') + ' ' + result.used : t('finished') + ' ' + count) + '/3'
  $('steps').replaceChildren(...states.map((state, index) => {
    const row = document.createElement('div')
    row.className = 'step ' + state
    row.textContent = t('sample') + ' ' + (index + 1)
    const status = document.createElement('span')
    status.textContent = t(result?.issues?.[index] || state)
    row.append(status)
    return row
  }))
}

function failureHint(issues) {
  const hints = { auth: 'checkAuth', rateLimit: 'checkRate', timeout: 'checkTimeout', network: 'checkNetwork' }
  if (new Set(issues).size !== 1) return 'check'
  return hints[issues[0]] || 'check'
}

function showResult() {
  const { candidates, decision, failed, checkedAt, duration } = result
  const top = candidates[0]
  const scored = top?.probability != null
  document.querySelector('time').textContent = duration
  $('checked').textContent = t('checked') + ' ' + checkedAt.toLocaleTimeString(root.lang, { hour12: false })
  $('caption').hidden = !top
  $('caption').textContent = [t('closest'), top?.family].filter(Boolean).join(' · ')
  $('top').textContent = top?.name || t(failed === 3 ? 'failed' : 'unavailable')
  $('score').hidden = !scored
  if (scored) $('arc').style.strokeDasharray = top.probability * 100 + ' 100'
  $('percent').textContent = scored ? percent(top.probability) : ''
  const notice = $('notice')
  const low = scored && top.probability < 0.75
  notice.classList.toggle('warn', !scored || low)
  if (decision === 'scoring_error') {
    notice.textContent = t('scoring')
  } else if (failed === 3) {
    notice.textContent = t(failureHint(result.issues))
  } else if (!top) {
    notice.textContent = t(decision === 'not_model' ? 'notModel' : 'insufficient')
  } else if (!scored) {
    notice.textContent = t(decision === 'partial' ? 'partial' : 'uncalibrated')
  } else {
    notice.textContent = (low ? t('low') + ' ' : '') + t('note')
  }
  $('candidates').hidden = !top
  $('candidates').classList.toggle('partial', !scored)
  $('more').hidden = candidates.length <= 8
  $('more').setAttribute('aria-expanded', String(expanded))
  $('more').textContent = expanded ? t('less') : t('more') + ' (' + candidates.length + ')'
  const list = $('ranking')
  if (!expanded) list.scrollTop = 0
  list.replaceChildren(...candidates.slice(0, expanded ? candidates.length : 8).map((item, index) => {
    const row = document.createElement('li')
    row.innerHTML = (index + 1) + '<b></b><span></span>'
    row.querySelector('b').textContent = item.name
    row.querySelector('span').textContent = item.family
    if (scored) {
      row.insertAdjacentHTML('beforeend','<div class="track"><div class="fill"></div></div><em></em>')
      row.querySelector('.fill').style.width = item.probability * 100 + '%'
      row.querySelector('em').textContent = item.probability == null ? '—' : percent(item.probability)
    }
    return row
  }))
}

function render() {
  root.lang = $('language').value
  document.querySelectorAll('[data-t]').forEach(node => node.textContent = t(node.dataset.t))
  if (!$('bankView').hidden) renderBank()
  $('refresh').title = t('refresh')
  $('refresh').setAttribute('aria-label', t('refresh'))
  const loading = message === 'loading'
  $('refresh').setAttribute('aria-busy', String(loading))
  $('message').textContent = message && !loading ? t(message) : ''
  $('message').classList.toggle('error', ['gateway','error','busy','removed'].includes(message))
  $('route').hidden = provider.value !== 'group' || !model.value
  document.querySelector('#run span').textContent = t(controller ? 'cancel' : result ? 'retry' : 'run')
  $('probeTab').classList.toggle('running', !!controller)
  $('run').classList.toggle('running', !!controller)
  const unavailable = loading || message === 'gateway'
  $('run').disabled = !model.value || unavailable
  if (!models.length) {
    const label = loading ? t('loading') : message === 'empty' ? t('noProvider') : '—'
    provider.replaceChildren(new Option(label, ''))
  }
  $('selected').textContent = nameOf(model.value) || t('pick')
  model.title = model.value
  search.placeholder = t('search')
  search.setAttribute('aria-label', t('search'))
  $('refresh').disabled = !!controller || loading
  provider.disabled = model.disabled = !!controller || unavailable || !models.length
  $('report').hidden = !controller && !result
  $('idle').hidden = !model.value || (!!message && !loading) || !$('report').hidden
  $('context').hidden = !model.value
  $('target').textContent = model.value ? t('target') + ' · ' + model.value : ''
  $('heading').textContent = t(controller ? 'samples' : 'result')
  $('results').hidden = !result
  if (states.length) showSteps()
  if (result) showResult()
}

function displayReport(report) {
  result = report
  states = report?.states || []
  expanded = false
  $('samples').open = !!report && (report.used < 3 || report.failed > 0)
}

function choose(id) {
  closeMenu()
  if (model.value !== id || !result) {
    model.value = id
    displayReport(reports.get(id))
  }
  message = id ? null : models.length ? 'removed' : 'empty'
  render()
}

async function refresh() {
  closeMenu()
  message = 'loading'
  render()
  try {
    const response = await fetch('models', { headers })
    const data = await response.json()
    if (!response.ok || data.error) throw Error('Gateway unavailable')
    const previousProvider = provider.value
    models = data.models
    for (const id of reports.keys()) {
      if (!models.includes(id)) reports.delete(id)
    }
    const providers = new Set(models.map(group))
    provider.replaceChildren(...Array.from(providers, name => new Option(name)))
    if (providers.has(previousProvider)) provider.value = previousProvider
    const preferred = firstLoad ? models[0] : model.value
    const id = models.includes(preferred) ? preferred : ''
    if (id) firstLoad = false
    choose(id)
  } catch {
    message = 'gateway'
    render()
  }
}

async function detect(id, signal) {
  const decoder = new TextDecoder()
  const response = await fetch('detect?model=' + encodeURIComponent(id), { method: 'POST', headers, signal })
  if (!response.ok) throw Error(response.status === 409 ? 'busy' : 'error')
  const reader = response.body.getReader()
  let buffer = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) throw Error('Missing detection result')
    const lines = (buffer + decoder.decode(value, { stream: true })).split('\n')
    buffer = lines.pop()
    for (const line of lines) {
      const update = JSON.parse(line)
      if (update.error) throw Error(update.error)
      if (update.result) {
        if (update.result.model !== id) throw Error('Unexpected model')
        return update.result
      }
      states = update.states
      showSteps()
    }
  }
}

$('run').onclick = async () => {
  if (controller) return controller.abort()
  closeMenu()
  const id = model.value
  if (!models.includes(id) || group(id) !== provider.value) return
  controller = new AbortController()
  const start = Date.now()
  function duration() {
    const seconds = Math.floor((Date.now() - start) / 1000)
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  }
  const elapsed = () => { document.querySelector('time').textContent = duration() }
  message = result = null
  expanded = false
  states = ['queued','queued','queued']
  $('samples').open = true
  render()
  elapsed()
  const timer = setInterval(elapsed, 1000)
  try {
    const round = await detect(id, controller.signal)
    if (controller.signal.aborted || model.value !== id) return
    const report = { ...round, duration: duration(), checkedAt: new Date() }
    reports.set(id, report)
    displayReport(report)
  } catch (error) {
    if (controller.signal.aborted) {
      displayReport(reports.get(id))
      message = result ? 'retained' : 'stopped'
    } else {
      displayReport(null)
      message = error.message === 'busy' ? 'busy' : 'error'
    }
    controller.abort()
  } finally {
    clearInterval(timer)
    controller = null
    render()
  }
}

function closeMenu() {
  menu.hidePopover?.()
  choices.replaceChildren()
}

function filterModels() {
  const query = search.value.trim().toLowerCase()
  const matches = models.filter(id => group(id) === provider.value && id.toLowerCase().includes(query))
  choices.replaceChildren(...matches.map((id, index) => {
    const option = document.createElement('button')
    option.id = 'choice-' + index
    option.setAttribute('role', 'option')
    option.textContent = nameOf(id)
    if (reports.has(id)) option.dataset.seen = t('seen')
    option.title = id
    option.setAttribute('aria-selected', String(model.value === id))
    option.onclick = () => {
      if (model.disabled || !models.includes(id) || group(id) !== provider.value) return
      choose(id)
      model.focus()
    }
    return option
  }))
  if (!matches.length) choices.textContent = t('noMatches')
  highlight(choices.querySelector('[aria-selected=true]') || choices.firstElementChild)
}

function highlight(option) {
  choices.querySelector('[aria-current]')?.removeAttribute('aria-current')
  search.removeAttribute('aria-activedescendant')
  if (!option) return
  option.setAttribute('aria-current', 'true')
  search.setAttribute('aria-activedescendant', option.id)
  option.scrollIntoView({ block: 'nearest' })
}

function placeMenu() {
  if (!menu.matches(':popover-open')) return
  const rect = model.getBoundingClientRect()
  const width = Math.min(innerWidth - 16, Math.max(280, rect.width))
  const above = rect.top > innerHeight - rect.bottom
  const space = above ? rect.top : innerHeight - rect.bottom
  choices.style.maxHeight = Math.max(0, Math.min(290, space - 56)) + 'px'
  menu.style.width = width + 'px'
  menu.style.left = Math.min(rect.left, innerWidth - width - 8) + 'px'
  menu.style.top = above ? 'auto' : rect.bottom + 4 + 'px'
  menu.style.bottom = above ? innerHeight - rect.top + 4 + 'px' : 'auto'
}

menu.onbeforetoggle = event => {
  if (event.newState !== 'open') return
  search.value = ''
  filterModels()
}
menu.ontoggle = () => {
  if (!menu.matches(':popover-open')) return
  placeMenu()
  search.focus({ preventScroll: true })
  choices.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
}
search.oninput = filterModels
menu.onkeydown = event => {
  if (event.isComposing) return
  const current = choices.querySelector('[aria-current]')
  if (event.key === 'Enter' && event.target === search) {
    event.preventDefault()
    current?.click()
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const next = event.key === 'ArrowDown' ? current?.nextElementSibling : current?.previousElementSibling
    if (next) highlight(next)
    search.focus()
  }
}
let bank, bankStatus
const familyFilter = $('familyFilter'), bankSearch = $('bankSearch')

function renderBank() {
  bankSearch.placeholder = t('findBank')
  bankSearch.setAttribute('aria-label', t('findBank'))
  familyFilter.setAttribute('aria-label', t('family'))
  $('bankStatus').textContent = bankStatus ? t(bankStatus) : ''
  if (!bank) return
  const query = bankSearch.value.trim().toLowerCase()
  const rows = bank.models.filter(item =>
    (!familyFilter.value || item.family_name === familyFilter.value) &&
    [item.id, item.display_name, item.family_name].some(value => value.toLowerCase().includes(query))
  )
  const count = rows.length + ' / ' + bank.models.length
  $('totals').textContent = count + (root.lang === 'en' ? ' models' : ' 个模型')
  $('built').textContent = t('updated') + ' ' + new Date(bank.built_at).toLocaleString(root.lang, { dateStyle: 'medium', timeStyle: 'short' })
  $('bankRows').replaceChildren(...rows.map(item => {
    const row = document.createElement('tr')
    const name = row.insertCell()
    name.textContent = item.display_name
    if (item.display_name.toLowerCase() !== item.id.toLowerCase()) {
      const id = document.createElement('small')
      id.textContent = item.id
      name.append(id)
    }
    row.insertCell().textContent = item.family_name
    row.insertCell().textContent = item.response_count
    return row
  }))
  if (!rows.length) $('bankStatus').textContent = t('noMatches')
}

async function switchView(showBank) {
  closeMenu()
  $('probeView').hidden = $('refresh').hidden = showBank
  $('bankView').hidden = !showBank
  $('probeTab').setAttribute('aria-pressed', String(!showBank))
  $('bankTab').setAttribute('aria-pressed', String(showBank))
  if (!showBank) return
  if (bank || bankStatus === 'bankLoading') return renderBank()
  bankStatus = 'bankLoading'
  renderBank()
  try {
    const response = await fetch('bank', { headers })
    if (!response.ok) throw Error('Bank unavailable')
    bank = await response.json()
    const families = new Set(bank.models.map(item => item.family_name))
    for (const family of [...families].sort()) familyFilter.add(new Option(family))
    bankStatus = null
  } catch {
    bankStatus = 'bankError'
  }
  renderBank()
}

$('probeTab').onclick = () => switchView(false)
$('bankTab').onclick = () => switchView(true)
bankSearch.oninput = familyFilter.onchange = renderBank
window.onresize = placeMenu
window.onscroll = placeMenu
$('language').onchange = async () => {
  render()
  $('language').disabled = true
  try {
    const response = await fetch('language?value=' + root.lang, { method: 'POST', headers })
    if (!response.ok) throw Error('Preference unavailable')
  } catch {
    $('message').textContent = t('unsaved')
  } finally {
    $('language').disabled = false
  }
}
$('more').onclick = () => { expanded = !expanded; showResult() }
$('refresh').onclick = refresh
provider.onkeydown = event => {
  if (!CSS.supports('appearance: base-select') || event.altKey || event.target !== provider || provider.matches(':open')) return
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  const next = provider.selectedIndex + (event.key === 'ArrowDown' ? 1 : -1)
  if (provider.options[next]) {
    provider.selectedIndex = next
    provider.dispatchEvent(new Event('change'))
  }
}
provider.onchange = () => choose(models.find(id => group(id) === provider.value))
refresh()

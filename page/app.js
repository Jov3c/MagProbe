const copy = {
  title: ['模型指纹检测', 'Model fingerprint'],
  refresh: ['刷新模型', 'Refresh models'],
  provider: ['供应商', 'Provider'], model: ['模型', 'Model'],
  search: ['搜索模型', 'Search models'], noMatches: ['没有匹配的模型', 'No matching models'],
  cost: ['每次检测发送 3 次请求，可能产生费用。', 'Each run sends 3 requests. Charges may apply.'],
  route: ['路由组可能使用不同供应商。', 'Routing groups may use different providers.'],
  run: ['开始检测', 'Run detection'], retry: ['重新检测', 'Run again'], cancel: ['取消检测', 'Cancel'],
  samples: ['正在采样', 'Sampling'], sample: ['样本', 'Sample'], result: ['检测结果', 'Results'],
  queued: ['等待中', 'Queued'], waiting: ['请求中', 'Requesting'], streaming: ['接收中', 'Receiving'],
  truncated: ['回复截断', 'Truncated'], failed: ['请求失败', 'Request failed'],
  complete: ['已完成', 'Complete'], cancelled: ['已取消', 'Cancelled'],
  valid: ['有效样本', 'Valid samples'], finished: ['已处理', 'Processed'],
  target: ['检测模型', 'Requested model'],
  unsaved: ['当前语言仅在本页生效。', 'The language change applies only to this page.'],
  closest: ['最接近的模型', 'Closest match'], confidence: ['置信度', 'Confidence'],
  loading: ['正在获取模型…', 'Loading models…'],
  empty: ['请先在 Magpie 中配置供应商，再刷新模型。', 'Configure a provider in Magpie and refresh.'],
  gateway: ['无法获取模型，请检查网关后刷新。', 'Check the gateway connection and refresh.'],
  error: ['检测中断，请检查网关和本地指纹库。', 'Check the gateway connection and local reference bank.'],
  busy: ['已有检测正在进行，请稍后重试。', 'A detection is already running. Try again later.'],
  unavailable: ['暂时无法判断', 'Inconclusive'],
  auth: ['认证或权限不足', 'Access denied'], rateLimit: ['请求受限', 'Rate limited'],
  timeout: ['请求超时', 'Timed out'], refused: ['模型拒绝回答', 'Model refused'],
  invalid: ['回复格式或数量不符', 'Invalid sample'], network: ['无法连接网关', 'Gateway unreachable'],
  upstream: ['上游服务错误', 'Upstream error'],
  check: ['未获得有效样本，请查看各次采样的失败原因。', 'No valid samples. Review the error for each request.'],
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

let models = [], states = [], result, controller, message, expanded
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

function showResult() {
  const { candidates, decision, failed } = result
  const top = candidates[0]
  const scored = top?.probability != null
  $('caption').textContent = top ? [t('closest'), top.family].filter(Boolean).join(' · ') : t('result')
  $('top').textContent = top?.name || t(failed === 3 ? 'failed' : 'unavailable')
  $('score').hidden = !scored
  $('percent').textContent = scored ? percent(top.probability) : ''
  const notice = $('notice')
  const low = scored && top.probability < 0.75
  notice.classList.toggle('warn', !scored || low)
  if (decision === 'scoring_error') {
    notice.textContent = t('scoring')
  } else if (!top) {
    notice.textContent = t(failed === 3 ? 'check' : decision === 'not_model' ? 'notModel' : 'insufficient')
  } else if (!scored) {
    notice.textContent = t(decision === 'partial' ? 'partial' : 'uncalibrated')
  } else {
    notice.textContent = (low ? t('low') + ' ' : '') + t('note')
  }
  $('more').hidden = candidates.length <= 8
  $('more').setAttribute('aria-expanded', String(expanded))
  $('more').textContent = expanded ? t('less') : t('more') + ' (' + candidates.length + ')'
  const list = $('ranking')
  list.classList.toggle('partial', !scored)
  list.replaceChildren(...candidates.slice(1, expanded ? candidates.length : 8).map((item, index) => {
    const row = document.createElement('li')
    row.innerHTML = (index + 2) + '<b></b><span></span>'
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
  $('refresh').title = t('refresh')
  $('refresh').setAttribute('aria-label', t('refresh'))
  $('message').textContent = message ? t(message) : ''
  $('message').classList.toggle('error', ['gateway','error','busy'].includes(message))
  $('route').hidden = provider.value !== 'group'
  $('run').textContent = t(controller ? 'cancel' : result ? 'retry' : 'run')
  $('run').classList.toggle('running', !!controller)
  $('run').disabled = !model.value || message === 'loading'
  $('selected').textContent = nameOf(model.value) || '—'
  model.title = model.value
  search.placeholder = t('search')
  search.setAttribute('aria-label', t('search'))
  $('refresh').disabled = !!controller || message === 'loading'
  provider.disabled = model.disabled = $('refresh').disabled || !models.length
  $('report').hidden = !controller && !result
  $('target').textContent = t('target') + ' · ' + (result?.model || model.value)
  $('heading').textContent = t(controller ? 'samples' : 'result')
  $('results').hidden = !result
  if (states.length) showSteps()
  if (result) showResult()
}

function choose(id) {
  closeMenu()
  if (model.value !== id) {
    model.value = id
    states = []
    result = null
  }
  message = models.length ? null : 'empty'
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
    models = data.models
    provider.replaceChildren(...Array.from(new Set(models.map(group)), name => new Option(name)))
    const id = models.includes(model.value) ? model.value : models[0] || ''
    if (id) provider.value = group(id)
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
  function elapsed() {
    const seconds = Math.floor((Date.now() - start) / 1000)
    document.querySelector('time').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  }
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
    result = round
    states = result.states
    $('samples').open = result.used < 3 || result.failed > 0
  } catch (error) {
    message = controller.signal.aborted ? 'cancelled' : error.message === 'busy' ? 'busy' : 'error'
    controller.abort()
    states = []
  } finally {
    clearInterval(timer)
    elapsed()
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
  choices.style.maxHeight = Math.min(270, space - 52) + 'px'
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
  choices.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
}
search.oninput = filterModels
menu.onkeydown = event => {
  if (event.isComposing) return
  const current = choices.querySelector('[aria-current]')
  if (event.key === 'Enter' && event.target === search) current?.click()
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const next = event.key === 'ArrowDown' ? current?.nextElementSibling : current?.previousElementSibling
    if (next) highlight(next)
    search.focus()
  }
}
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
provider.onchange = () => choose(models.find(id => group(id) === provider.value))
refresh()

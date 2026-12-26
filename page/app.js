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
  closest: ['最接近的模型', 'Closest match'], confidence: ['置信度', 'Confidence'],
  loading: ['正在获取模型…', 'Loading models…'],
  empty: ['请先在 Magpie 中配置供应商，再刷新模型。', 'Configure a provider in Magpie and refresh.'],
  gateway: ['无法获取模型，请检查网关后刷新。', 'Check the gateway connection and refresh.'],
  error: ['检测中断，请检查网关和本地指纹库。', 'Check the gateway connection and local reference bank.'],
  busy: ['已有检测正在进行，请稍后重试。', 'A detection is already running. Try again later.'],
  unavailable: ['暂时无法判断', 'Inconclusive'],
  check: ['请检查网关认证和模型的 Chat Completions 支持。', 'Check gateway access and Chat Completions support.'],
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
root.style.colorScheme = new URLSearchParams(location.search).get('theme') || 'light dark'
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
    status.textContent = t(state)
    row.append(status)
    return row
  }))
}

function showResult() {
  const { candidates, decision, failed } = result
  const top = candidates[0]
  const scored = top?.probability != null
  $('caption').textContent = top ? [t('closest'), top.family].filter(Boolean).join(' · ') : model.value
  $('top').textContent = top?.name || t(failed === 3 ? 'failed' : 'unavailable')
  $('score').hidden = !scored
  $('percent').textContent = scored ? percent(top.probability) : ''
  const notice = $('notice')
  const low = scored && top.probability < 0.75
  notice.classList.toggle('warn', !scored || low)
  if (!top) {
    notice.textContent = t(failed === 3 ? 'check' : decision === 'not_model' ? 'notModel' : 'insufficient')
  } else {
    notice.textContent = scored ? (low ? t('low') + ' ' : '') + t('note') : t('partial')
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
  $('heading').textContent = t(controller ? 'samples' : 'result')
  $('results').hidden = !result
  if (states.length) showSteps()
  if (result) showResult()
}

function choose(id) {
  if (model.value !== id) {
    model.value = id
    states = []
    result = null
  }
  message = models.length ? null : 'empty'
  render()
}

async function refresh() {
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

async function detect(signal) {
  const response = await fetch('detect?model=' + encodeURIComponent(model.value), { method: 'POST', headers, signal })
  if (!response.ok) throw Error(response.status === 409 ? 'busy' : 'error')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) throw Error('Missing detection result')
    const lines = (buffer + value).split('\n')
    buffer = lines.pop()
    for (const line of lines) {
      const update = JSON.parse(line)
      if (update.error) throw Error(update.error)
      if (update.result) return update.result
      states = update.states
      showSteps()
    }
  }
}

$('run').onclick = async () => {
  if (controller) return controller.abort()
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
    result = await detect(controller.signal)
    states = result.states
    $('samples').open = result.used < 3
  } catch (error) {
    message = controller.signal.aborted ? 'cancelled' : error.message === 'busy' ? 'busy' : 'error'
    states = []
  } finally {
    clearInterval(timer)
    elapsed()
    controller = null
    render()
  }
}

function filterModels() {
  const query = search.value.trim().toLowerCase()
  const matches = models.filter(id => group(id) === provider.value && id.toLowerCase().includes(query))
  choices.replaceChildren(...matches.map(id => {
    const option = document.createElement('button')
    option.textContent = nameOf(id)
    option.title = id
    option.setAttribute('aria-pressed', String(model.value === id))
    option.onclick = () => {
      menu.hidePopover()
      choose(id)
      model.focus()
    }
    return option
  }))
  if (!matches.length) choices.textContent = t('noMatches')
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

menu.ontoggle = () => {
  if (!menu.matches(':popover-open')) return
  search.value = ''
  filterModels()
  placeMenu()
  search.focus()
}
search.oninput = filterModels
menu.onkeydown = event => {
  if (event.isComposing) return
  const current = document.activeElement
  if (event.key === 'Enter' && current === search) choices.querySelector('button')?.click()
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (event.key === 'ArrowDown') (current === search ? choices.firstElementChild : current.nextElementSibling)?.focus()
    else (current.previousElementSibling || search).focus()
  }
}
window.onresize = placeMenu
window.onscroll = placeMenu
$('language').onchange = render
$('more').onclick = () => { expanded = !expanded; showResult() }
$('refresh').onclick = refresh
provider.onchange = () => choose(models.find(id => group(id) === provider.value))
refresh()

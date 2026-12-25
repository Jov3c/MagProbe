magpie.ready.then(async theme => {
  const { port } = await magpie.options.get()
  const url = new URL(magpie.service || 'http://127.0.0.1:' + (port || 3497))
  url.searchParams.set('theme', theme.dark ? 'dark' : 'light')
  url.hash = encodeURIComponent(JSON.stringify(theme.tokens || {}))
  location.replace(url)
}).catch(() => {
  document.querySelector('p').textContent = '无法启动 MagProbe，请重新启用插件后重试。'
})

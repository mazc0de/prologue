// Follow the OS colour scheme before first paint (DESIGN.md: light and dark are equal).
// A file rather than an inline script, so the Content-Security-Policy can stay script-src 'self'.
;(() => {
  const query = matchMedia('(prefers-color-scheme: dark)')
  const apply = () => document.documentElement.classList.toggle('dark', query.matches)
  apply()
  query.addEventListener('change', apply)
})()

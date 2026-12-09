import { LabPage } from './app/LabPage'
import { NotFound } from './app/NotFound'
import { SelfTest } from './app/SelfTest'
import { InkStudio } from './ink/InkStudio'
import { SiteChrome } from './components/SiteChrome'
import { matchRoute, usePath } from './lib/router'

export function App() {
  const route = matchRoute(usePath())
  if (route.name === 'selftest') return <SelfTest />
  return (
    <div className="min-h-dvh">
      <SiteChrome />
      {route.name === 'studio' ? <InkStudio /> : route.name === 'explore' ? <LabPage /> : <NotFound />}
    </div>
  )
}

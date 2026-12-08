import { SearchX } from 'lucide-react'

import { Button } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { navigate } from '../lib/router'

export function NotFound() {
  return (
    <main className="dot-grid flex min-h-dvh items-center justify-center">
      <EmptyState
        icon={<SearchX size={20} />}
        heading
        title="Page not found"
        body="The link may be broken, or the page has moved."
        action={<Button onClick={() => navigate('/')}>Go to the Motion Lab</Button>}
      />
    </main>
  )
}

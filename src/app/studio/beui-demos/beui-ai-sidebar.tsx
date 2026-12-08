import { useState } from 'react'
import {
  AISidebar,
  type SidebarResource,
} from '../../../components/beui/components/agents/ai-sidebar'

/*
  The AI Sidebar's own resource tree: folders, files and bookmarks that can be
  renamed, moved and opened with the keyboard. The card shows the tree itself;
  the full app shell around it is a page, not a block.
*/

const resources: SidebarResource[] = [
  {
    id: 'project',
    label: 'Website redesign',
    kind: 'project',
    children: [
      { id: 'brief', label: 'Project brief', kind: 'file' },
      { id: 'research', label: 'Research links', kind: 'bookmark' },
      { id: 'notes', label: 'Interview notes', kind: 'file' },
    ],
  },
  { id: 'archive', label: 'Archive', kind: 'folder' },
  { id: 'brand', label: 'Brand kit', kind: 'bookmark' },
]

export default function Demo() {
  const [items, setItems] = useState(resources)
  return (
    <div className="w-full px-2 py-3">
      <AISidebar
        items={items}
        onItemsChange={setItems}
        defaultExpandedIds={['project']}
        onMove={async () => {}}
      />
    </div>
  )
}

import { useEffect, useMemo, useState, type ComponentType } from 'react'

import { TodoList, type TodoItem } from '../../vendor/beui/components/agents/todo-list'
import { SortableList } from '../../vendor/beui/components/motion/sortable-stack'
import { Table, type TableColumn } from '../../vendor/beui/components/motion/table'

/*
  Live demos for the beUI data components: a data table, its editable and
  async variants, the agent to-do list and the sortable list. Each one is the
  installed component with sample rows that fit a phone card, so the catalogue
  can preview the real thing instead of a placeholder.
*/

type Person = {
  id: string
  name: string
  team: string
  status: string
}

const PEOPLE: Person[] = [
  { id: 'ada', name: 'Ada Lovelace', team: 'Motion', status: 'Active' },
  { id: 'grace', name: 'Grace Hopper', team: 'Systems', status: 'Active' },
  { id: 'alan', name: 'Alan Turing', team: 'Research', status: 'Away' },
  { id: 'katherine', name: 'Katherine Johnson', team: 'Data', status: 'Active' },
  { id: 'linus', name: 'Linus Pauling', team: 'Research', status: 'Away' },
]

const PEOPLE_COLUMNS: TableColumn<Person>[] = [
  { key: 'name', header: 'Name', sortable: true, width: '62%' },
  { key: 'status', header: 'Status', align: 'right' },
]

function DataTableDemo() {
  return (
    <Table
      data={PEOPLE}
      columns={PEOPLE_COLUMNS}
      getRowId={(row) => row.id}
      selectable
      defaultSelectedRowIds={['grace']}
      className="w-full"
    />
  )
}

function EditableTableDemo() {
  const [rows, setRows] = useState<Person[]>(PEOPLE)
  const columns = useMemo<TableColumn<Person>[]>(
    () => [
      { key: 'name', header: 'Name', sortable: true, width: '56%' },
      { key: 'status', header: 'Status', editable: true, align: 'right' },
    ],
    [],
  )
  return (
    <Table
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      onCellEdit={(rowId, key, value) =>
        setRows((current) =>
          current.map((row) => (row.id === rowId ? { ...row, [key]: value } : row)),
        )
      }
      className="w-full"
    />
  )
}

function AsyncTableDemo() {
  const [rows, setRows] = useState<Person[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let live = true
    const timer = window.setTimeout(() => {
      if (!live) return
      setRows(PEOPLE.slice(0, 3))
      setLoading(false)
    }, 900)
    return () => {
      live = false
      window.clearTimeout(timer)
    }
  }, [])

  return (
    <Table
      data={rows}
      columns={PEOPLE_COLUMNS}
      getRowId={(row) => row.id}
      loading={loading}
      skeletonRows={3}
      emptyState="No people yet"
      className="w-full"
    />
  )
}

const TODOS: TodoItem[] = [
  { id: 'audit', title: 'Audit the catalogue at 390px', status: 'completed', detail: '9:12' },
  { id: 'demos', title: 'Wire the data demos', status: 'in-progress', progress: 60, detail: '2 of 5' },
  { id: 'gate', title: 'Re-run the visual gate', status: 'pending', detail: 'next' },
  { id: 'ship', title: 'Publish the preview', status: 'cancelled', detail: 'held' },
]

function TodoListDemo() {
  return <TodoList items={TODOS} title="Release checklist" maxHeight={240} className="w-full" />
}

type Order = { id: string; title: string }

const ORDER: Order[] = [
  { id: 'hero', title: 'Hero' },
  { id: 'stats', title: 'Stats band' },
  { id: 'cases', title: 'Case studies' },
  { id: 'cta', title: 'Closing call to action' },
]

function SortableListDemo() {
  return (
    <SortableList
      defaultItems={ORDER}
      getItemLabel={(item) => item.title}
      renderItem={(item) => <span className="text-[13px] text-ink">{item.title}</span>}
      className="w-full"
    />
  )
}

export const DATA_DEMOS: Record<string, ComponentType> = {
  /* The ids these components carry in the catalogue. */
  'beui-table': DataTableDemo,
  'beui-table-editable': EditableTableDemo,
  'beui-table-async': AsyncTableDemo,
  'beui-todo-list': TodoListDemo,
  'beui-sortable-stack': SortableListDemo,
  /* Aliases for the ids in the assignment, in case they are wired by name. */
  'beui-table-data-table': DataTableDemo,
  'beui-table-editable-table': EditableTableDemo,
  'beui-table-async-table': AsyncTableDemo,
  'beui-sortable-list': SortableListDemo,
}

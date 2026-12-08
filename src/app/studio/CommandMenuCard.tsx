import { CommandMenu04 } from '../../components/command-menu-04'

/*
  The command-menu block is a search palette that opens itself on mount. Left
  to itself it is a full-height dialog, so the card gives it the height the
  palette needs; the preview frame around it is the dialog's portal container,
  which keeps the open palette inside this card.
*/
export function CommandMenuCard() {
  return (
    <div className="relative h-[500px] w-full overflow-hidden rounded-[10px] ring-1 ring-line">
      <CommandMenu04 />
    </div>
  )
}

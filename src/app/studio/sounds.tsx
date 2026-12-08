import { useSound } from '../../components/beui/lib/sound'
import type { Sound } from '../../vendor/beui/lib/sounds/engine'
import { bellSound } from '../../vendor/beui/lib/sounds/bell'
import { bubbleSound } from '../../vendor/beui/lib/sounds/bubble'
import { burstSound } from '../../vendor/beui/lib/sounds/burst'
import { buzzSound } from '../../vendor/beui/lib/sounds/buzz'
import { cameraSound } from '../../vendor/beui/lib/sounds/camera'
import { checkSound } from '../../vendor/beui/lib/sounds/check'
import { chimeSound } from '../../vendor/beui/lib/sounds/chime'
import { closeSound } from '../../vendor/beui/lib/sounds/close'
import { coinSound } from '../../vendor/beui/lib/sounds/coin'
import { collapseSound } from '../../vendor/beui/lib/sounds/collapse'
import { connectSound } from '../../vendor/beui/lib/sounds/connect'
import { copySound } from '../../vendor/beui/lib/sounds/copy'
import { deleteSound } from '../../vendor/beui/lib/sounds/delete'
import { disconnectSound } from '../../vendor/beui/lib/sounds/disconnect'
import { dismissSound } from '../../vendor/beui/lib/sounds/dismiss'
import { dockSound } from '../../vendor/beui/lib/sounds/dock'
import { dropSound } from '../../vendor/beui/lib/sounds/drop'
import { errorSound } from '../../vendor/beui/lib/sounds/error'
import { expandSound } from '../../vendor/beui/lib/sounds/expand'
import { heartSound } from '../../vendor/beui/lib/sounds/heart'
import { liftSound } from '../../vendor/beui/lib/sounds/lift'
import { lockSound } from '../../vendor/beui/lib/sounds/lock'
import { navigateSound } from '../../vendor/beui/lib/sounds/navigate'
import { notifySound } from '../../vendor/beui/lib/sounds/notify'
import { openSound } from '../../vendor/beui/lib/sounds/open'
import { pingSound } from '../../vendor/beui/lib/sounds/ping'
import { popSound } from '../../vendor/beui/lib/sounds/pop'
import { pressSound } from '../../vendor/beui/lib/sounds/press'
import { receiveSound } from '../../vendor/beui/lib/sounds/receive'
import { refreshSound } from '../../vendor/beui/lib/sounds/refresh'
import { revealSound } from '../../vendor/beui/lib/sounds/reveal'
import { selectSound } from '../../vendor/beui/lib/sounds/select'
import { sendSound } from '../../vendor/beui/lib/sounds/send'
import { shutterSound } from '../../vendor/beui/lib/sounds/shutter'
import { snapSound } from '../../vendor/beui/lib/sounds/snap'
import { starSound } from '../../vendor/beui/lib/sounds/star'
import { successSound } from '../../vendor/beui/lib/sounds/success'
import { swipeSound } from '../../vendor/beui/lib/sounds/swipe'
import { switchSound } from '../../vendor/beui/lib/sounds/switch'
import { tapSound } from '../../vendor/beui/lib/sounds/tap'
import { tickSound } from '../../vendor/beui/lib/sounds/tick'
import { timerSound } from '../../vendor/beui/lib/sounds/timer'
import { toggleOnSound } from '../../vendor/beui/lib/sounds/toggle'
import { trashSound } from '../../vendor/beui/lib/sounds/trash'
import { typeSound } from '../../vendor/beui/lib/sounds/type'
import { unlockSound } from '../../vendor/beui/lib/sounds/unlock'
import { warningSound } from '../../vendor/beui/lib/sounds/warning'
import { whisperSound } from '../../vendor/beui/lib/sounds/whisper'

/*
  The beUI sound recipes are audio modules: a file, a name and a play()
  function, with nothing to look at. Each one gets a real preview here — a
  button that plays it through beUI's own engine — so the catalogue shows the
  block working instead of a placeholder.
*/
export const SOUND_BY_ID: Record<string, { label: string; sound: Sound }> = {
  'beui-bell-sound': { label: 'Bell', sound: bellSound },
  /* The kit card is the barrel import; it plays three of its recipes. */
  'beui-sound-kit': { label: 'Sound Kit', sound: bellSound },
  'beui-bubble-sound': { label: 'Bubble', sound: bubbleSound },
  'beui-burst-sound': { label: 'Burst', sound: burstSound },
  'beui-buzz-sound': { label: 'Buzz', sound: buzzSound },
  'beui-camera-sound': { label: 'Camera', sound: cameraSound },
  'beui-check-sound': { label: 'Check', sound: checkSound },
  'beui-chime-sound': { label: 'Chime', sound: chimeSound },
  'beui-close-sound': { label: 'Close', sound: closeSound },
  'beui-coin-sound': { label: 'Coin', sound: coinSound },
  'beui-collapse-sound': { label: 'Collapse', sound: collapseSound },
  'beui-connect-sound': { label: 'Connect', sound: connectSound },
  'beui-copy-sound': { label: 'Copy', sound: copySound },
  'beui-delete-sound': { label: 'Delete', sound: deleteSound },
  'beui-disconnect-sound': { label: 'Disconnect', sound: disconnectSound },
  'beui-dismiss-sound': { label: 'Dismiss', sound: dismissSound },
  'beui-dock-sound': { label: 'Dock', sound: dockSound },
  'beui-drop-sound': { label: 'Drop', sound: dropSound },
  'beui-error-sound': { label: 'Error', sound: errorSound },
  'beui-expand-sound': { label: 'Expand', sound: expandSound },
  'beui-heart-sound': { label: 'Heart', sound: heartSound },
  'beui-lift-sound': { label: 'Lift', sound: liftSound },
  'beui-lock-sound': { label: 'Lock', sound: lockSound },
  'beui-navigate-sound': { label: 'Navigate', sound: navigateSound },
  'beui-notify-sound': { label: 'Notify', sound: notifySound },
  'beui-open-sound': { label: 'Open', sound: openSound },
  'beui-ping-sound': { label: 'Ping', sound: pingSound },
  'beui-pop-sound': { label: 'Pop', sound: popSound },
  'beui-press-sound': { label: 'Press', sound: pressSound },
  'beui-receive-sound': { label: 'Receive', sound: receiveSound },
  'beui-refresh-sound': { label: 'Refresh', sound: refreshSound },
  'beui-reveal-sound': { label: 'Reveal', sound: revealSound },
  'beui-select-sound': { label: 'Select', sound: selectSound },
  'beui-send-sound': { label: 'Send', sound: sendSound },
  'beui-shutter-sound': { label: 'Shutter', sound: shutterSound },
  'beui-snap-sound': { label: 'Snap', sound: snapSound },
  'beui-star-sound': { label: 'Star', sound: starSound },
  'beui-success-sound': { label: 'Success', sound: successSound },
  'beui-swipe-sound': { label: 'Swipe', sound: swipeSound },
  'beui-switch-sound': { label: 'Switch', sound: switchSound },
  'beui-tap-sound': { label: 'Tap', sound: tapSound },
  'beui-tick-sound': { label: 'Tick', sound: tickSound },
  'beui-timer-sound': { label: 'Timer', sound: timerSound },
  'beui-toggle-sound': { label: 'Toggle', sound: toggleOnSound },
  'beui-trash-sound': { label: 'Trash', sound: trashSound },
  'beui-type-sound': { label: 'Type', sound: typeSound },
  'beui-unlock-sound': { label: 'Unlock', sound: unlockSound },
  'beui-warning-sound': { label: 'Warning', sound: warningSound },
  'beui-whisper-sound': { label: 'Whisper', sound: whisperSound },
}

export const SOUND_KIT = ['beui-bell-sound', 'beui-pop-sound', 'beui-chime-sound'] as const

/* The Sound Kit is the barrel import: one card that plays a few of the
   recipes it ships, so the module is not a dead card. */
export function SoundKitDemo() {
  return (
    <div className="flex min-h-32 flex-wrap items-center justify-center gap-3 px-6 py-10">
      {SOUND_KIT.map((id) => (
        <SoundDemo key={id} id={id} />
      ))}
    </div>
  )
}

export function SoundDemo({ id }: { id: string }) {
  const entry = SOUND_BY_ID[id]!
  const play = useSound(entry.sound)
  return (
    <div className="flex min-h-32 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
      <p className="text-[13px] font-medium text-ink">{entry.label} sound</p>
      <button
        type="button"
        onClick={() => play()}
        className="flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-canvas"
      >
        <span aria-hidden>▶</span> Play sound
      </button>
      <p className="text-[11.5px] text-ink-muted">Tap to hear it. beUI plays it with Web Audio.</p>
    </div>
  )
}

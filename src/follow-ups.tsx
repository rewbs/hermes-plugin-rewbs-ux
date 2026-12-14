import { Button, Tip, icons, useI18n } from '@hermes/plugin-sdk'
import { words } from './copy.mjs'
const { ArrowUpRight, CornerDownRight, Layers3, MessageQuestion } = icons

const actions = [
  ['steer', CornerDownRight, 'var(--ui-green)'],
  ['queue', Layers3, 'var(--ui-blue)'],
  ['aside', MessageQuestion, 'var(--ui-purple)'],
  ['interrupt', ArrowUpRight, 'var(--ui-orange)']
] as const

export function FollowUpActions({ available, enter, send, shortcuts }) {
  const { t, locale } = useI18n()
  const copy = words(locale).follow
  const hints = {
    steer: t.composer.commandDescs['/steer'],
    queue: copy.queueHint,
    aside: t.composer.commandDescs['/btw'],
    interrupt: copy.interruptHint
  }

  return (
    <div aria-label={copy.group} className="flex flex-wrap items-center gap-1" role="group">
      {actions.map(([id, Icon, tone]) => {
        const enabled = available[id]
        const current = enter === id
        const shortcut = shortcuts[id]

        return (
          <Tip key={id} label={hints[id]} placement="control">
            <Button
              aria-current={current || undefined}
              aria-description={hints[id]}
              aria-label={copy[id]}
              style={current && !enabled ? {opacity: 0.8} : undefined}
              disabled={!enabled}
              onClick={() => send(id)}
              onMouseDown={event => event.preventDefault()}
              size="xs"
              type="button"
              variant={current ? 'chip' : 'ghost'}
            >
              <Icon aria-hidden style={{color: tone}} />
              {copy[id]}
              {shortcut && <kbd className="font-sans opacity-75" dir="ltr">{shortcut}</kbd>}
              {id === 'aside' && <span className="opacity-75" dir="ltr">/btw</span>}
            </Button>
          </Tip>
        )
      })}
    </div>
  )
}
const badges = {
  steer: [CornerDownRight, 'var(--ui-green)'],
  redirect: [ArrowUpRight, 'var(--ui-orange)'],
  mixed: [ArrowUpRight, 'var(--ui-orange)'],
  queue: [Layers3, 'var(--ui-blue)'],
  btw: [MessageQuestion, 'var(--ui-purple)']
} as const

/** The action is historical. Never infer it from today's session policy or the text. */
export function FollowUpBadge({ followUp: mode, applied, pending }) {
  const copy = words(useI18n().locale).follow
  if (!mode || !Object.hasOwn(badges, mode)) {
    return null
  }

  const [Icon, tone] = badges[mode]
  const labels = {
    steer: copy.steer,
    redirect: copy.interrupt,
    mixed: `${copy.steer} / ${copy.interrupt}`,
    queue: copy.queue,
    btw: copy.aside
  }
  const status = applied ? copy.applied : pending ? copy.pending : null

  return (
    <div className="mb-1 flex items-center gap-1 text-xs font-medium text-muted-foreground" data-slot="follow-up-badge">
      <Icon aria-hidden style={{color: tone}} size={14} />
      {labels[mode]}
      {status && <span role="status">· {status}</span>}
    </div>
  )
}
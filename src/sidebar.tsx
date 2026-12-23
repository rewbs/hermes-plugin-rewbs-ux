import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react'
import { AgentOrb, Button, Codicon, DropdownMenuCheckboxItem, DropdownMenuGroup, DropdownMenuSeparator,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, FadeScroll, SidebarSectionHeader,
  Tip, atom, computed, icons, useI18n, useKeybindHint, useValue } from '@hermes/plugin-sdk'
import { agentKey, group, includesOwner, nextExpiry, sidebarDeviceKey, toggleOwner } from './model.mjs'
import { chatKey, waitingChats } from './jobs'
import { words } from './copy.mjs'
import { ChatSplit } from './split'
import styles from './style.css'
import detailStyles from './detail.css'

const keepOpen = event => event.preventDefault()
const toggle = store => store.set(!store.get())
const workingExitMs = 3000

function OwnerFilter({ agents, owners }) {
  const { t } = useI18n()
  const copy = words(useI18n().locale)
  const selected = new Set(useValue(owners))
  const devices = new Map<string, { label: string; members: Map<string, string> }>()

  if (agents.length < 2 && !selected.size) {
    return null
  }

  for (const agent of agents) {
    const device = sidebarDeviceKey(agent.connectionId)
    const group = devices.get(device) ?? { label: agent.gateway, members: new Map<string, string>() }
    group.members.set(agentKey(agent), agent.label)
    devices.set(device, group)
  }

  return (
    <>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Codicon aria-hidden name="device-desktop" size="0.8125rem" />
          {copy.owners}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="min-w-52 max-w-80">
          <DropdownMenuCheckboxItem
            checked={!selected.size}
            onCheckedChange={() => owners.set([])}
            onSelect={keepOpen}
          >
            {t.commandCenter.allAgents}
          </DropdownMenuCheckboxItem>
          {[...devices].map(([device, { label, members }]) => (
            <DropdownMenuGroup key={device}>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={selected.has(device)}
                className="font-medium"
                onCheckedChange={() => owners.set(toggleOwner(owners.get(), device, members, device))}
                onSelect={keepOpen}
              >
                <span className="truncate">{label}</span>
              </DropdownMenuCheckboxItem>
              {[...members].map(([key, name]) => (
                <DropdownMenuCheckboxItem
                  aria-label={`${name} · ${label}`}
                  checked={selected.has(device) || selected.has(key)}
                  key={key}
                  onCheckedChange={() => owners.set(toggleOwner(owners.get(), device, members, key))}
                  onSelect={keepOpen}
                >
                  <span className="ms-4 truncate">{name}</span>
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuGroup>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuSeparator />
    </>
  )
}

function Detail({ agent, project }) {
  const { t } = useI18n()
  const projectsCopy = words(useI18n().locale)
  const name = [agent.label, agent.gateway].filter(Boolean).join(' · ')
  const projectName = project?.name ?? projectsCopy.noProject
  const tag = Array.from(agent.label.replace(/[^\p{L}\p{N}]/gu, '')).slice(0, 3).join('').toLocaleUpperCase()

  return (
    <>
      <span
        className="workflow-session-project"
        style={{ '--portal-project-color': project?.color ?? undefined } as CSSProperties}
      >
        {project ? (
          <Codicon aria-hidden className="portal-project-icon" name={project.icon || 'folder'} size="0.75rem" />
        ) : (
          <span aria-hidden className="workflow-session-project-none" />
        )}
        <Tip label={projectName} placement="row">
          <span className="workflow-session-project-name">{projectName}</span>
        </Tip>
      </span>
      <Tip label={name} placement="row">
        <span aria-label={`${t.simplifiedAgents.agents}: ${name}`} className="workflow-session-agent">
          <AgentOrb connectionId={agent.connectionId} profile={agent.profile} size={14} />
          <span aria-hidden>{tag || '·'}</span>
        </span>
      </Tip>
    </>
  )
}

function Done({ archive, className, section, title }) {
  const { done } = words(useI18n().locale)
  const shortcut = useKeybindHint('session.archive')
  if (section !== 'active' && section !== 'earlier') return null
  return <Tip label={[done, shortcut].filter(Boolean).join('  ')} placement="row">
    <Button className={className} aria-label={`${done}: ${title}`} onClick={archive} size="icon-xs" variant="ghost">
      <icons.Check aria-hidden />
    </Button>
  </Tip>
}

function Section({ label, name, store, bucket, backlog, empty }) {
  const open = useValue(store)
  const [expanded, setExpanded] = useState(false)
  const copy = words(useI18n().locale)
  const count = (bucket?.items.length || 0) + (backlog?.items.length || 0)
  if (!count) return empty ? <p className="portal-sidebar-empty" role="status">{copy.empty}</p> : null
  return <section className="portal-section" data-slot={`${name}-section`} data-open={open} aria-label={label}>
    <SidebarSectionHeader count={open ? undefined : count} label={label} onToggle={() => toggle(store)} open={open} />
    {open && <FadeScroll className="portal-section-scroll" maxHeight="none">
      {bucket?.rows}
      {backlog && <>
        <SidebarSectionHeader count={backlog.items.length} label={copy.earlier} onToggle={() => setExpanded(!expanded)} open={expanded}/>
        {expanded && backlog.rows}
      </>}
    </FadeScroll>}
  </section>
}

// Seed once from the old patch. Never write the app's preferences.
function preference(ctx, key, fallback) {
  let seed = ctx.storage.get(key, null)
  if (seed === null) {
    try { seed = JSON.parse(localStorage.getItem(`hermes.desktop.portalSidebar.${key}.global.v1`) || 'null') }
    catch { seed = null }
  }
  const valid = Array.isArray(fallback) ? Array.isArray(seed) && seed.every(x => typeof x === 'string')
    : typeof fallback === 'number' ? Number.isFinite(seed) && seed >= 10 && seed <= 90 : typeof seed === 'boolean'
  const store = atom(valid ? seed : fallback)
  ctx.storage.set(key, store.get())
  ctx.onDispose(store.listen(value => ctx.storage.set(key, value)))
  return store
}

function ownerSummary(selected, { agents, locale }) {
  const labels = new Map<string, string>()
  for (const agent of agents) {
    labels.set(sidebarDeviceKey(agent.connectionId), agent.gateway)
    labels.set(agentKey(agent), [agent.label, agent.gateway].filter(Boolean).join(' · '))
  }
  const fallback = words(locale).owners
  return selected.map(key => labels.get(key) || fallback).join(', ')
}

export function sidebar(ctx, onOwnerChange) {
  // Pins remain mounted even when the custom layout is absent (search, grouping off).
  const style = document.createElement('style')
  style.textContent = detailStyles
  document.head.append(style)
  ctx.onDispose(() => style.remove())

  const enabled = preference(ctx, 'attentionSections', false)
  const owners = preference(ctx, 'ownerFilter', [])
  const agents = preference(ctx, 'agentsOpen', true)
  const active = preference(ctx, 'activeOpen', true)
  const working = preference(ctx, 'workingOpen', true)
  const pinnedRatio = preference(ctx, 'pinnedPercent', 50)
  const activeRatio = preference(ctx, 'activePercent', 50)
  const clock = atom(0)
  // Only committed Working rows can earn a grace period. Grouping itself runs during render.
  let workingUntil = new Map<string, number>()
  const waiting = waitingChats(() => clock.set(Date.now()))
  if (onOwnerChange) {
    ctx.onDispose(onOwnerChange((from, to) => {
      const selected = owners.get()
      const oldKey = agentKey(from)
      if (!selected.includes(oldKey)) return
      if (!to) {
        owners.set(selected.filter(key => key !== oldKey))
        return
      }
      const newKey = agentKey(to)
      owners.set([...new Set(selected.map(key => key === oldKey ? newKey : key))])
    }))
  }

  function Filters({agents}) {
    const on = useValue(enabled)
    const copy = words(useI18n().locale)
    return <>
      <DropdownMenuSeparator/>
      <OwnerFilter agents={agents} owners={owners}/>
      <DropdownMenuCheckboxItem checked={on} onSelect={keepOpen} onCheckedChange={() => toggle(enabled)}>
        <Codicon name="inbox" aria-hidden size="0.8125rem"/>{copy.toggle}
      </DropdownMenuCheckboxItem>
    </>
  }
  function Layout({pinned, pinnedOpen, pinnedCount, sections, settled}) {
    const { t, locale } = useI18n()
    const copy = words(locale)
    const current = sections.get('active')
    const earlier = sections.get('earlier')
    const running = sections.get('working')
    const showActive = useValue(active) && Boolean(current || earlier)
    const showWorking = useValue(working) && Boolean(running)
    const expiry = nextExpiry(current?.items || [])
    useLayoutEffect(() => () => workingUntil.clear(), [])
    useLayoutEffect(() => {
      const now = Date.now()
      const next = new Map<string, number>()
      let wake = expiry
      for (const row of running?.items ?? []) {
        const key = chatKey(row)
        if (group(row, now, waiting.has(row)) === 'working') {
          next.set(key, Infinity)
          continue
        }
        // Any other row only gets here if it was already in Working. Don't extend its deadline.
        const until = Math.min(workingUntil.get(key) ?? now, now + workingExitMs)
        next.set(key, until)
        wake = Math.min(wake, until)
      }
      workingUntil = next
      if (!Number.isFinite(wake)) return
      const timeout = setTimeout(() => clock.set(Date.now()), Math.min(2147483647, Math.max(1, wake - now)))
      return () => clearTimeout(timeout)
    }, [expiry, running?.items])
    const scripts = [...sections.values()].flatMap(section => section.items).filter(row => row.state === 'background')
    const scriptKey = scripts.map(chatKey).sort().join()
    useEffect(() => (scriptKey ? waiting.watch(scripts) : undefined), [scriptKey])
    return <>
      <style>{styles}</style>
      <ChatSplit label={`${t.sidebar.pinned} / ${copy.active}`} top={pinned} ratio={pinnedRatio}
        split={Boolean(pinnedCount && pinnedOpen && showActive)}>
        <ChatSplit label={`${copy.active} / ${t.sidebar.filter.working}`} ratio={activeRatio}
          split={showActive && showWorking}
          top={<Section name="active" label={copy.active} store={active} bucket={current} backlog={earlier} empty={settled}/>}>
          <Section name="working" label={t.sidebar.filter.working} store={working} bucket={running}/>
        </ChatSplit>
      </ChatSplit>
    </>
  }
  return computed([enabled, owners, agents, clock], (on, selected, agentsOpen) => ({
    agentsOpen, toggleAgents: () => toggle(agents), renderFilter: Filters,
    includeOwner: selected.length ? agent => includesOwner(selected, agent) : undefined,
    // The first SDK build only accepts plain text, not a roster callback.
    filterLabel: !selected.length ? undefined : onOwnerChange
      ? props => ownerSummary(selected, props)
      : words(document.documentElement.lang).owners,
    resetFilter: () => owners.set([]),
    group: on ? row => {
      const now = Date.now()
      const section = group(row, now, waiting.has(row))
      if (!workingUntil.size || !section || section === 'working' || row.state === 'needs-input') return section
      return (workingUntil.get(chatKey(row)) ?? 0) > now ? 'working' : section
    } : undefined,
    render: Layout, renderAction: Done, renderDetail: Detail
  }))
}

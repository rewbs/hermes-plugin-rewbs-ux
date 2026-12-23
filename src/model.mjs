const localSources = new Set(['acp', 'cli', 'desktop', 'gui', 'local', 'tui'])
export const lifetime = 3 * 24 * 60 * 60 * 1000
export function group(row, now, waits = false) {
  if (!localSources.has(row.source)) return undefined
  // A script can outlive the turn that started it, and may never exit. It only counts as work when the
  // agent is waiting for it.
  if (row.running && (row.state !== 'background' || waits)) return 'working'
  return row.state !== 'needs-input' && row.lastActiveMs + lifetime <= now ? 'earlier' : 'active'
}
export function nextExpiry(items) {
  let next = Infinity
  for (const item of items) {
    if (item.state !== 'needs-input') next = Math.min(next, item.lastActiveMs + lifetime)
  }
  return next
}
export const sidebarDeviceKey = id => `device:${id?.trim() || 'local'}`
export function agentKey({connectionId, profile}) {
  const id = connectionId?.trim()
  return JSON.stringify([!id || id === 'local' ? null : id, profile.trim() || 'default'])
}
export function includesOwner(selected, agent) {
  return !selected.length || selected.includes(sidebarDeviceKey(agent.connectionId)) || selected.includes(agentKey(agent))
}
export function toggleOwner(selected, device, members, key) {
  const next = new Set(selected)

  if (key === device) {
    for (const member of members.keys()) {
      next.delete(member)
    }
  } else if (next.delete(device)) {
    // Unchecking one member of a whole device keeps its siblings selected.
    for (const member of members.keys()) {
      next.add(member)
    }
  }

  if (!next.delete(key)) {
    next.add(key)
  }

  return [...next]
}

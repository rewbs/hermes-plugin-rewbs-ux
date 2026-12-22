import { host } from '@hermes/plugin-sdk'

const pollMs = 10_000
const retryMs = 60_000

export const chatKey = row => JSON.stringify([row.connectionId, row.profile, row.sessionId])

/** Which chats carry on by themselves when the script they started ends. The plugin's agent half answers;
 *  an agent without it, or one that cannot be reached, leaves its chats in Your turn. */
export function waitingChats(onChange: () => void) {
  let waiting = new Set<string>()
  const retryAt = new Map<string, number>()

  async function ask(rows) {
    const { connectionId, profile } = rows[0]
    const owner = JSON.stringify([connectionId, profile])
    if ((retryAt.get(owner) ?? 0) > Date.now()) return []
    try {
      const route = { connectionId: connectionId || 'local', mode: connectionId ? 'remote' : 'local', profile, targetProfile: profile }
      const { chats } = await host.requestProfile(route, 'plugin.hermes-workflow.jobs')
      return rows.filter(row => chats.includes(row.sessionId)).map(chatKey)
    } catch {
      retryAt.set(owner, Date.now() + retryMs)
      return []
    }
  }

  return {
    has: row => waiting.has(chatKey(row)),
    /** Keep the answer fresh for the chats that only have a script running. Returns a stop function. */
    watch(rows) {
      let stopped = false
      const owners = new Map<string, any[]>()
      for (const row of rows) {
        const owner = JSON.stringify([row.connectionId, row.profile])
        owners.set(owner, [...(owners.get(owner) ?? []), row])
      }
      const poll = async () => {
        const next = new Set((await Promise.all([...owners.values()].map(ask))).flat())
        if (stopped || (next.size === waiting.size && [...next].every(key => waiting.has(key)))) return
        waiting = next
        onChange()
      }
      void poll()
      const timer = setInterval(poll, pollMs)
      return () => {
        stopped = true
        clearInterval(timer)
      }
    }
  }
}

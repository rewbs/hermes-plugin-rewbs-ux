import * as sdk from '@hermes/plugin-sdk'
import { sidebar } from './sidebar'
import { FollowUpActions, FollowUpBadge } from './follow-ups'
import { NewChatDestination } from './new-chat'

export default {
  id: 'hermes-workflow',
  name: 'Chat workflow',
  description: 'An attention inbox across agents, project destinations, quick archive, and explicit follow-ups.',
  register(ctx) {
    if (!sdk.SIDEBAR_SESSIONS_AREA || !sdk.COMPOSER_AREAS?.followUp || !sdk.TRANSCRIPT_DELIVERY_AREA) return
    ctx.registerMany([
      { id: 'attention', area: sdk.SIDEBAR_SESSIONS_AREA, data: sidebar(ctx, sdk.onSidebarOwnerChange) },
      { id: 'destinations', area: sdk.SIDEBAR_NEW_CHAT_AREA, data: { projects: true } },
      { id: 'archive', area: sdk.SIDEBAR_ARCHIVE_AREA, data: { hover: true, undo: true, shortcut: 'mod+shift+e' } },
      { id: 'actions', area: sdk.COMPOSER_AREAS.followUp, data: { render: FollowUpActions, safeQueue: true } },
      { id: 'delivery', area: sdk.TRANSCRIPT_DELIVERY_AREA, data: { render: FollowUpBadge } }
    ])
    // Older hosts have no slot for an unsent chat.
    if (sdk.COMPOSER_AREAS.newChat) {
      ctx.register({ id: 'new-chat', area: sdk.COMPOSER_AREAS.newChat, data: { render: NewChatDestination } })
    }
  }
}

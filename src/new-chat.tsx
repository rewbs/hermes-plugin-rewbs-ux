import { Fragment } from 'react'
import { AgentOrb, Button, Codicon, DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup,
  DropdownMenuSeparator, DropdownMenuTrigger, icons, useI18n } from '@hermes/plugin-sdk'
import { words } from './copy.mjs'

function Picker({ children, disabled, icon, label, value }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={`${label}: ${value}`}
          className="min-w-0 max-w-44 shrink gap-1.5 px-2 font-normal"
          disabled={disabled}
          size="sm"
          type="button"
          variant="ghost"
        >
          {icon}
          <span className="truncate">{value}</span>
          <icons.ChevronDown aria-hidden className="size-3 shrink-0 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 min-w-52 max-w-80 overflow-y-auto" side="top">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const projectIcon = project => (
  <Codicon
    aria-hidden
    className="shrink-0"
    name={project?.icon || 'folder'}
    size="0.875rem"
    style={{ color: project?.color ?? undefined }}
  />
)

/** Which agent and project an unsent chat goes to. Desktop owns the move; this only picks. */
export function NewChatDestination({ agents, agentId, move, pending, projectId }) {
  const { t, locale } = useI18n()
  const copy = words(locale).newChat
  const agent = agents.find(item => item.id === agentId)
  const project = agent?.projects.find(item => item.id === projectId)
  const machines = Map.groupBy(agents, item => item.gateway)

  // A project shared between agents keeps its id, so the chat can stay in it.
  const moveToAgent = next => {
    if (next.id !== agentId) move(next.id, next.projects.find(item => item.id === projectId)?.id)
  }
  const moveToProject = id => {
    if (id !== (project?.id ?? null)) move(agentId, id)
  }

  if (!agent) return null

  return (
    <div className="flex min-w-0 items-center" data-slot="workflow-new-chat">
      {agents.length > 1 && (
        <Picker
          disabled={pending}
          icon={<AgentOrb connectionId={agent.connectionId} profile={agent.profile} size={16} />}
          label={copy.agent}
          value={agent.label}
        >
          {[...machines].map(([gateway, members], index) => (
            <Fragment key={gateway}>
              {index > 0 && <DropdownMenuSeparator />}
              <DropdownMenuGroup aria-label={gateway}>
                {members.map(item => (
                  <DropdownMenuCheckboxItem
                    checked={item.id === agentId}
                    disabled={!item.available}
                    key={item.id}
                    onCheckedChange={() => moveToAgent(item)}
                  >
                    <AgentOrb connectionId={item.connectionId} profile={item.profile} size={16} />
                    <span className="truncate">{item.label}</span>
                    {machines.size > 1 && item.label !== gateway && (
                      <span className="ms-auto shrink-0 ps-3 text-(--ui-text-tertiary)">{gateway}</span>
                    )}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuGroup>
            </Fragment>
          ))}
        </Picker>
      )}
      {agent.projects.length > 0 && (
        <Picker
          disabled={pending}
          icon={projectIcon(project)}
          label={copy.project}
          value={project?.name ?? t.rightSidebar.noProjectTitle}
        >
          <DropdownMenuCheckboxItem checked={!project} onCheckedChange={() => moveToProject(null)}>
            {t.rightSidebar.noProjectTitle}
          </DropdownMenuCheckboxItem>
          <DropdownMenuSeparator />
          {agent.projects.map(item => (
            <DropdownMenuCheckboxItem
              checked={item.id === projectId}
              key={item.id}
              onCheckedChange={() => moveToProject(item.id)}
            >
              {projectIcon(item)}
              <span className="truncate">{item.name}</span>
            </DropdownMenuCheckboxItem>
          ))}
        </Picker>
      )}
    </div>
  )
}

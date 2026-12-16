/**
 * The DOM half of the host contract (D3): every selector or attribute the skin
 * reads on the host's page, declared once and held to its entry in
 * packages/contracts/src/table.ts. The skin paints colours and type only (D81),
 * so what remains here are the seats the kept features and the page's own
 * marking pass read.
 */

/* ---------- the composer and the conversation ---------- */

/** The composer area: a pointer or key inside it is the reader typing. */
export const COMPOSER_SELECTOR = '[data-composer-seat]'
/** The composer's editable surface (contenteditable); the scheduler reads its content. */
export const COMPOSER_INPUT_SELECTOR = '[data-composer-input]'

/* ---------- the conversation's flow and its rows ---------- */

/** One flow node's business kind on its wrapper: `user`, `steering`, `assistant-step`, `tool-call`, `context`, `system-prompt`, `command`, `turn-process`, `model-retry`, `turn-error`, `turn-max-tokens` and the rest of the host's keyed renderers. */
export const CHAT_FLOW_KIND_ATTRIBUTE = 'data-chat-flow-kind'
/** One flow node's stable key on its wrapper (ui-chat's ChatNodeSeat): unique within its conversation column. */
export const CHAT_FLOW_KEY_ATTRIBUTE = 'data-chat-flow-key'
/** The chat flow column that holds the turn rows; checked on the host build 0.3.0-rc.2 (D90). */
export const CHAT_FLOW_SELECTOR = '[data-chat-flow]'
/** The running status row at the tail of an open turn (ui-chat's RunningStatus, D90). */
export const CHAT_RUNNING_SELECTOR = '[data-chat-running]'
/** On the running status row while its turn stays open after the session stopped running (D90). */
export const CHAT_HOLDING_ATTRIBUTE = 'data-holding'
/** The turn number a flow row belongs to; groups and node wrappers carry it (D90). */
export const CHAT_TURN_ATTRIBUTE = 'data-chat-turn'
/** `reasoning` or `response` on an assistant-step wrapper, splitting its two rows (D90). */
export const CHAT_GROUP_PART_ATTRIBUTE = 'data-chat-group-part'
/** On a process group's root element, marking one step run (D90). */
export const STEP_PROCESS_ATTRIBUTE = 'data-step-process'
/** The body a process group's header button controls through `aria-controls` (D90). */
export const STEP_PROCESS_BODY_SELECTOR = '[data-step-process-body]'
/** On an assistant response whose text is still arriving (D90). */
export const CHAT_STREAMING_ATTRIBUTE = 'data-streaming'
/** On a process group's title while its activity runs; the title's text layer (D90). */
export const CHAT_SHIMMER_ATTRIBUTE = 'data-shimmer'
/** The settled turn's completion control showing the real duration (D90). */
export const TURN_PROCESS_SELECTOR = 'button[data-turn-process]'
/** A user message's text bubble inside its flow node, sibling to the attachments row and the reference summary (ui-chat's UserContent). */
export const USER_MESSAGE_BUBBLE_SELECTOR = '[data-message-bubble]'
/** The process group header's live activity: `thinking`, `read`, `search`, `edit`, `write`, `commands`, `code`, `webSearch`, `webFetch`, `subagents`, `plan`, `questions`, `tools`, `context`. */
export const PROCESS_ACTIVITY_ATTRIBUTE = 'data-process-activity'
/** The visible row inside the host's shared disclosure header. */
export const DISCLOSURE_ROW_SELECTOR = '[data-disclosure-header] > [data-disclosure-row]'
/** The reasoning disclosure's stateful wrapper within an assistant step. */
export const REASONING_ROW_SELECTOR = '[data-chat-flow-kind="assistant-step"] [data-variant="think"]'
/** A tool call's variant and lifecycle wrapper inside a tool flow node. */
export const TOOL_ROW_SELECTOR = '[data-chat-flow-kind="tool-call"] [data-variant][data-state]'
/** The wire tool name on the same row. */
export const TOOL_ROW_NAME_ATTRIBUTE = 'data-tool'
/** A program call row (one tool call that groups its sub-calls), carrying the wire tool name. */
export const PROGRAM_CALL_SELECTOR = '[data-program-call][data-state]'
/** A model retry row: `data-active` while the delay or the retried request runs, `data-failed` once the retries are spent. */
export const RETRY_ROW_SELECTOR = '[data-retry-row]'
/** The turn trigger's clickable title or its compact continuation receipt. */
export const TURN_TRIGGER_SELECTOR = 'section[data-turn-trigger] > button, [data-generation-continuation]'
/** A context injection row's expanded body, carrying the producer-declared form. */
export const CONTEXT_INJECTION_BODY_SELECTOR = '[data-context-injection-body]'
/** A system prompt's expanded body, which shares the context card chrome. */
export const SYSTEM_PROMPT_BODY_SELECTOR = '[data-system-prompt-body]'
/** The approval card mounted by the composer takeover. */
export const APPROVAL_CARD_SELECTOR = '[data-approval-key]'
/** The card the input sits in. */
export const COMPOSER_CARD_SELECTOR = '[data-composer-card]'
/** The host's model selection slot in the composer. */
export const MODEL_SLOT_SELECTOR = '[data-slot="conversation.input.model"]'
/** The model slot's interactive trigger inside a composer card. */
export const MODEL_TRIGGER_SELECTOR = `${MODEL_SLOT_SELECTOR} :is(button, [role="button"])`
/** The composer's own right-hand list seat, where the subagent model entry stands beside the model slot. */
export const COMPOSER_RIGHT_SLOT_SELECTOR = '[data-slot="conversation.input.right"]'
/** The composer's stats dock: the pills under the card (turns, speed, tokens). */
export const COMPOSER_DOCK_SELECTOR = '[data-composer-dock]'
/** The composer card with the todo, goal and queue cards stacked above it. */
export const COMPOSER_STACK_SELECTOR = '[data-dsh-deepcraft-part~="composer-stack"]'
/** The host's own panel that replaces the composer card, which the mascot stands on. */
export const CHAIN_OVERLAY_FALLBACK_ATTRIBUTE = 'data-chain-overlay-fallback'
/** The conversation's scroller; the scheduler reads the column through it. */
export const CONVERSATION_SCROLL_SELECTOR = '[data-conversation-scroll]'
/** The shown conversation column, and the session id it carries. */
export const CONVERSATION_SESSION_SELECTOR = '[data-phase="active"] [data-conversation-session]'
export const CONVERSATION_SESSION_ATTRIBUTE = 'data-conversation-session'
/** The page's own phase: `hero` before a session is chosen, `active` once one is shown, `settling` while the host moves between the two. */
export const PHASE_ATTRIBUTE = 'data-phase'
/**
 * The content area's own phase: the host writes it beside the page's phase,
 * on a different element — a fresh page carries one of each — and the two do
 * not always move together, so the wallpaper layering reads either.
 */
export const CONTENT_PHASE_ATTRIBUTE = 'data-content-phase'
/** The host's dock kit marks a docked panel with it; the wallpaper layering reads the panels it holds. */
export const DOCKKIT_PANE_ATTRIBUTE = 'data-dockkit-pane'

/* ---------- the sidebar ---------- */

/** The workspace section's label: the heading the view's own control is laid over. */
export const WORKSPACE_SECTION_LABEL_SELECTOR = '[data-dsh-deepcraft-part~="section-label"]'
/** The workspace section's list area: the box holding the session tree. */
export const WORKSPACE_LIST_AREA_SELECTOR = '[data-dsh-deepcraft-part~="list-area"]'
/** The workspace tree's rows: the host's own row key, or either row part. */
export const WORKSPACE_TREE_ROW_SELECTOR = '[data-row-key], [data-dsh-deepcraft-part~="session-row"], [data-dsh-deepcraft-part~="project-row"]'
/** A session row's menu button: the host marks its menu trigger with it (the skin's own rows carry the same mark), and a row's delete button stands before it. */
export const SESSION_ROW_MENU_BUTTON_SELECTOR = 'button[data-context-menu-trigger]'
/** The sidebar footer block; the settings page's entry lives inside it. */
export const FOOT_AREA_SELECTOR = '[data-dsh-deepcraft-part~="foot-area"]'
/** The host's list slot for plugin buttons above the account row. */
export const SIDEBAR_FOOTER_ACTION_SLOT_SELECTOR = '[data-slot="sidebar.footer.action"]'
/** The sidebar's own column, where the pinned aggregate is scoped. */
export const SIDEBAR_ROOT_SELECTOR = '[data-slot="sidebar"] > [data-dsh-deepcraft-part~="sidebar-root"]'
/** The sidebar's slot anchor: the region the part walk reads the sidebar's own class names in (D3). */
export const SIDEBAR_SLOT_SELECTOR = '[data-slot="sidebar"]'

/* ---------- the shell and its menus ---------- */

/** The root slot: the shell frame is its own element child, and the three columns are inside. */
export const ROOT_SLOT_SELECTOR = '[data-slot="root"]'
/** The conversation header's slot anchor: the region the part walk reads the header's class names in (D3). */
export const CONVERSATION_HEADER_SLOT_SELECTOR = '[data-slot="conversation.header"]'
/** The right sidebar's own column, marked by the host; its docked panels are read here (D3). */
export const RIGHTBAR_COLUMN_SELECTOR = '[data-rightbar-col]'
/** An open host menu, portalled to `<body>`. */
export const MENU_ROLE_SELECTOR = '[role="menu"]'
/** A checked switch control, whose active track reads the theme's business primary. */
export const CHECKED_SWITCH_SELECTOR = '[role="switch"][aria-checked="true"]'
/** The host's account trigger in the sidebar footer, marked with the sign-in state. */
export const ACCOUNT_TRIGGER_SELECTOR = '[aria-haspopup="menu"][data-signed-out]'
/**
 * The control in the footer's settings area that opens a popup: the host's
 * settings dialog trigger where that launcher fills the slot, the account
 * trigger on the desktop, which the caller turns away.
 */
export const SETTINGS_BUTTON_SELECTOR = '[data-dsh-deepcraft-part~="settings-area"] button[aria-haspopup="menu"][data-signed-out], ' +
  '[data-dsh-deepcraft-part~="settings-area"] [data-slot="settings.launcher"] button[aria-haspopup="dialog"], ' +
  '[data-dsh-deepcraft-part~="settings-area"] > button[aria-haspopup="dialog"]'
/** The host's own light/dark flip, written on `<body>`. */
export const DARK_THEME_ATTRIBUTE = 'data-ds-dark-theme'
/** The skin center's stamp on the document element: another skin owns the page (D81). */
export const SKIN_CENTER_ATTRIBUTE = 'data-dsh-skin'
/** Every untagged stylesheet in `<head>`: the host's claim sweep would otherwise take a sibling's. */
export const UNTAGGED_SHEET_SELECTOR = 'style:not([data-plugin])'

/* ---------- dsh-npie-fold (BannyLon/dsh-npie-hostkit) ---------- */

/** The stylesheet dsh-npie-fold writes under `<head>` while its browser half runs and removes when it stops: the mark that it is live on the page (D89). */
export const NPIE_FOLD_STYLE_SELECTOR = 'style[data-plugin="dsh-npie-fold"]'

/* ---------- ds-bot (Fei2411/DeepSeek-Bot) ---------- */

/**
 * On `<body>` while ds-bot's Bot surface is painted: its shell group writes
 * the motion level there and deletes it when the group withdraws for the
 * shell's own interface (its Agent mode).
 */
export const DS_BOT_SURFACE_ATTRIBUTE = 'data-bt-motion'

/** ds-bot's own sidebar footer row; the return pill is put at its start (D82). */
export const DS_BOT_FOOT_SELECTOR = '.bt-leftcol-foot'

/** ds-bot's account button inside that row, the marker of the row when the footer class is absent (D82). */
export const DS_BOT_ACCOUNT_SELECTOR = '.bt-account'

/** ds-bot's account menu, opened by the return pill on its way to the mode switch (D82). */
export const DS_BOT_ACCOUNT_MENU_SELECTOR = '.bt-account-menu'

/** ds-bot's settings layer, where the mode switch stands on versions whose account menu has no mode item (D82). */
export const DS_BOT_SETTINGS_LAYER_SELECTOR = '.bt-settings-layer'

/** One settings row; the classic-Agent row carries the switch the return pill presses (D82). */
export const DS_BOT_SET_ROW_SELECTOR = '.bt-set-row'

/** ds-bot's small action button inside a settings row, the switch itself (D82). */
export const DS_BOT_SOFT_BUTTON_SELECTOR = '.bt-soft'

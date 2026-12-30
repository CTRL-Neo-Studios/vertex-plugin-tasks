# Tasks

A [Vertex](https://github.com/CTRL-Neo-Studios/vertex) plugin for `.task` files, written in the
[Tasks format](https://www.npmjs.com/package/@type32/tasks): todos, events and timelines.

- **New Task List** (File → New, Files' menus, the palette) makes a `.task` file with an Inbox list and a List and a
  Board view.
- **The List:** Today, Upcoming, Anytime and Done, or grouped by list, status, priority, tags, a star or a field of
  the file's; a task's editor opens in place (title, notes in Markdown, Do, Due with a time, repeat, list, tags,
  priority, star, status, the file's own fields); the checkbox completes a task, or moves a repeating one to its next
  time; lists beside, added and renamed there.
- **The Board:** a column a status (or a list, a priority, a tag, a star, a field of the file's), empty ones too;
  cards dragged between columns and up and down; a card's editor beside it; New task at a column's foot. Statuses
  added (each with what it means: to do, in progress, done, cancelled), renamed, coloured and deleted on the board.
- **The Calendar:** a month, a week or a day, each time of a repeating task, at the time zone of the settings; a click
  opens a task, a drag moves it or stretches it, a drag on empty hours (or a double click) makes one; moving one time
  of a repeating task asks whether it's that one or all of them. Lists switched on and off beside it.
- **The Timeline:** every task with a date as a coloured bar with its title and its people (Do to Due, or one day for
  a date alone), a group as a line over its subtasks, beside the outline (a circle to complete each, its duration and
  progress or status). Pinch or ⌘-scroll to zoom from months down to hours, or pick Hours, Days, Weeks or Months. Drag
  a bar to move it (by quarter hours when zoomed in), its left end to change its Do, its right end its Due (or end), a
  group's line to move its subtasks, across an undated task's row to give it dates, the dot after a bar to another row
  to make that task wait for it. Click a bar to select it (⌘D duplicates, ⌫ deletes), double-click to edit; a right
  click: its colour, Edit, Reschedule, Duplicate, its list, the dependencies to remove, Delete. Hover anything for
  what it does.
- **Colours and people:** a task has a colour of its own (else its list's), shown in every view, and assignees, added
  in the task's editor and shown as initials.
- **Views** are the file's (the format's `views`), so other apps of the format show the same ones. Add a view, name
  it, group, sort and hide done tasks in its options.
- A file is written back in the format it was found in (YAML, JSON or TOML), keeping what the plugin doesn't know. A
  file that doesn't read shows what's wrong and isn't written over.
- **The Tasks panel** (right sidebar): Overdue, Today and Upcoming across every `.task` file and every note that is a
  task (`task:` in its frontmatter, the format's Markdown task file). Tick one to complete it in its own file; click
  one to open its note, or its file at that task.
- **The Tasks window** (palette: Open Tasks in a window): the panel's list in a small window of its own, which can be
  kept on top. It reaches nothing of the workspace itself: ticks and clicks there are done by the workspace's window.
  It gets the current agenda when ready. Closing it ends the connection; reopening never repeats a click.
- **With [Furball](https://github.com/Type-32/vertex-plugin-furball) on:** its kitty holds up what's overdue and due
  today; click it for the list, tick one there to complete it. An alert makes it jump and hold that task up.
- **In a chat** (with Chat on): the model can list the workspace's tasks (by text, file or dates), and in Suggest or
  Write mode add one to the inbox file, complete, rename or reschedule one, or delete one, each after you approve it.
  Before you do, the chat shows the task as it will be added, before and after the change, or the task that goes.
- **A calendar can show the workspace's tasks** (its options): the notes' and the other files' tasks beside its own,
  each edit written to the file it's in.
- **`![[file.task]]`** in a note draws the file's first view, and works.
- **Links** in tasks' notes count in backlinks and the graph, and follow renames.
- **Make this note a task** in a note's menu in Files, and in the palette for the shown note.
- **iCalendar:** File → Import from iCalendar… merges a calendar (events and to-dos, by UID) into the shown `.task`
  file and lists what it couldn't take; Export to iCalendar… writes the file as `.ics`.
- **The palette:** Show Tasks panel; New task… (into the file the settings name, `Inbox.task` by default); and the
  workspace's open tasks, found by their title.
- **Alerts:** a notification when a task with a due time is due, while Vertex has its workspace open; once each. It
  asks for the `notifications` permission. Windows share a device-only history keyed by workspace path and task
  occurrence. A window claims the reminder before notifying; if history is locked or a write fails, the next poll
  tries again while the reminder is due (ten minutes). A notification failure after a claim isn't retried.
  History older than two days is pruned on new claims. Older versions' unscoped history stays untouched and
  doesn't suppress reminders, so a just-sent reminder may appear once more after upgrading.
- **Bases layouts** (with Bases on): Calendar (Tasks) and Timeline (Tasks) for any base, timed by the properties you
  pick in Configure view (`start`, `end` and `due` by default). Dragging an item writes its note's dates; a click opens
  the note; a double click on an empty day makes a new one with that date.

Settings: the first day of the week, the time zone that decides which day is today, where new tasks go, and alerts.

Tasks reads open tabs before disk, including a title you just typed but haven't saved. Ticking a task in Furball or
the agenda keeps that title. If the file changes again before an edit can be applied, Tasks reports the conflict
instead of overwriting newer work. An embed edits the version it displays; a conflicting edit reloads the file.

Notes' tasks are written with Vertex's frontmatter writer (as Bases writes properties); the body isn't touched.
Undo a change to an open Markdown note in the editor. For changes from the agenda, commands or embeds to `.task`
files or closed notes, use Files' Undo.

## Install

Settings → Plugins → Install…, and paste `https://github.com/CTRL-Neo-Studios/vertex-plugin-tasks`. This source
version needs Vertex `1.0.0-beta.2` or later for conditional edits, shared updates and window readiness.

## What it shows of the plugin API

| | Where | Docs |
| --- | --- | --- |
| A file type with New, a viewer that loads its text, an embed | `src/main.ts`, `src/TaskViewer.vue`, `src/TaskEmbed.vue` | [`ctx.files.type`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/context.md#ctxfilestype), [`ctx.views.fileViewer`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/context.md#ctxviewsfileviewer), [`ctx.editor.embed`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/context.md#ctxeditorembed) |
| A component library of its own, drawn with Vertex's Nuxt UI | `src/TaskFile.vue`, `@type32/tasks-ui-components` | [Nuxt UI](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/ui.md#nuxt-ui), [Dependencies](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/package.md#dependencies) |
| Links in its files for backlinks and renames | `src/links.ts` | [`ctx.index.linkExtractor`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/context.md#ctxindexlinkextractor) |
| Workspace changes, pending viewer edits, conditional writes and note frontmatter | `src/workspace.ts`, `src/taskBuffer.ts`, `src/taskEdits.ts` | [`session.index.onChange`, `session.documents` and `vault`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/session.md) |
| A panel view, an overlay, commands and a palette group | `src/main.ts`, `src/commands.ts`, `src/TasksPanel.vue`, `src/TasksOverlay.vue` | [`ctx.views.panel`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/context.md#ctxviewspanel), [`ctx.views.overlay`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/context.md#ctxviewsoverlay), [`ctx.commands.register`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/context.md#ctxcommandsregister) |
| An item in Files' menu | `src/main.ts` | [`ctx.files.menuItem`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/context.md#ctxfilesmenuitem) |
| Open and Save dialogs, reading and writing what's picked | `src/commands.ts` (iCalendar) | [`ctx.dialogs`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/context.md#ctxdialogsreadtext-ctxdialogswritetext) |
| Notifications behind a permission, data kept on the device | `src/alerts.ts`, `plugin.json` | [`ctx.notifications.send`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/context.md#ctxnotificationssend), [`ctx.data`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/config.md#ctxdataglobal-ctxdataworkspace) |
| Bases layouts, when Bases runs | `src/main.ts`, `src/BaseLayout.vue` | [`ctx.whenPlugin`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/context.md#ctxprovide-ctxuse-ctxwhenplugin) |
| A window of its own, talking to the workspace's window | `src/tasksWindow.ts`, `src/TasksWindow.vue` | [`ctx.windows`](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/context.md#ctxwindowsdefine-ctxwindowsopen-ctxwindowsisopen) |
| Tools for a chat's model, with previews of what they change | `src/chatTools.ts`, `src/ToolPreview.vue` | [Other plugins](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/context.md#ctxprovide-ctxuse-ctxwhenplugin) |
| Settings a workspace may change | `plugin.json` | [The schema](https://github.com/CTRL-Neo-Studios/vertex/blob/dev/packages/vertex-plugin/docs/config.md#the-schema) |

## Develop

Check out `vertex/` (the `t32/refactor/vertex-cordis` sources with the document APIs), `vertex-plugin-tasks/` and
[`vertex-plugin-furball/`](https://github.com/Type-32/vertex-plugin-furball) side by side. Only Furball's `api/`
directory is needed: `@type32/vertex-furball-api` is a type-only dev dependency, not part of the bundle.
Build the local Vertex SDK first so its Vite preset understands the manifest. From Tasks:

```sh
(cd ../vertex && bun install --frozen-lockfile && cd packages/vertex-plugin && bun run build)
bun install --frozen-lockfile
bun test            # task files, pending edits vs. completion, notes, dates, agenda, alerts, Bases and chat queries
bun run typecheck
bun run build       # dist/ (with this README) and plugin.zip
```

Install `dist/` in Vertex (Settings → Plugins → Install… ▾ → From a folder) and run `bunx vite build --watch`.

`companion@1?` is optional. Tasks registers its list when a compatible provider appears and removes it when the
session or provider goes away. Without one, including when only a different major is available, the agenda and
alerts still work. A due alert calls `nudge`; the provider's `onNudge` listeners can observe it, not veto it.

For tag releases, set `VERTEX_SDK_REVISION` and `FURBALL_API_REVISION` to the reviewed full commit SHAs of
Vertex and Furball. For private repositories, set `VERTEX_DEPENDENCIES_TOKEN` to a read-only token for both.

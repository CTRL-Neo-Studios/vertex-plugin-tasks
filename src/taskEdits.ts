import {isOpen, parse, resolveFields, stringify, type Task} from '@type32/tasks'
import {type TaskPatch, toggleDone} from '@type32/tasks-ui-components'
import type {SessionContext} from '@type32/vertex-plugin'
import {t} from './context'
import {sniff, withRecord} from './document'
import type {WorkspaceTask} from './workspace'

/** Resolve changes (including recurrence and status fields) against the task in the snapshot, not the agenda. */
export type TaskChange = (current: WorkspaceTask, now: string) => TaskPatch
export const complete: TaskChange = ({task, fields}, now) => isOpen(task, fields) ? toggleDone(task, fields, now) : {}

export function requireTask(entry: WorkspaceTask, task: Task | undefined) {
    if (!task || task.id !== entry.task.id || task.deletedAt) throw new Error(t('conflict', {path: entry.path}))
    return task
}

export async function changeTaskFile(documents: Pick<SessionContext['documents'], 'read' | 'apply'>, entry: WorkspaceTask, change: TaskChange, label: string) {
    const snapshot = await documents.read(entry.uuid)
    const format = sniff(snapshot.text)
    const doc = parse(snapshot.text, format)
    const task = requireTask(entry, doc.tasks.find(item => item.id === entry.task.id))
    const now = new Date().toISOString()
    const patch = change({...entry, task, fields: resolveFields(doc)}, now)
    if (!Object.keys(patch).length) return
    const text = stringify(withRecord(doc, 'tasks', task.id, patch, now), format)
    await documents.apply([{snapshot, text}], label)
    return task
}

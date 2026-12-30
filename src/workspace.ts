import {frontmatterRange} from '@type32/codemirror-rich-obsidian-editor'
import {type Fields, parse, resolveFields, type Task} from '@type32/tasks'
import {applyPatch} from '@type32/tasks-ui-components'
import type {ActiveWorkspaceFileIndex, DocumentSnapshot, SessionContext} from '@type32/vertex-plugin'
import {obsidianYaml, removeFrontmatterProperty, setFrontmatterProperty} from '@type32/vertex-plugin/vault'
import {computed, type ComputedRef, onScopeDispose, shallowReactive, shallowRef, toRaw} from 'vue'
import {newNames, t} from './context'
import {checkNoteTask, noteTask, sniff, withNewTask} from './document'
import {notice} from './prompts'
import {changeTaskFile, complete, requireTask, type TaskChange} from './taskEdits'

/** A task of the workspace: in a note's frontmatter (`note`), or in a `.task` file. */
export interface WorkspaceTask {
    /** Unique in the workspace: the file's uuid and the task's id. */
    key: string
    task: Task
    /** Its document's fields; a note's are the built-in ones. */
    fields: Fields
    uuid: string
    /** Workspace-relative. */
    path: string
    note: boolean
}

export interface WorkspaceTasks {
    /** For work that resumes outside the session's Vue scope. */
    signal: AbortSignal
    entries: ComputedRef<WorkspaceTask[]>
    /** Returns the task before the edit, or undefined when the patch was empty. */
    change(entry: WorkspaceTask, edit: TaskChange): Promise<Task | undefined>
    /** Tombstones a file's task or takes `task:` out of a note, keeping the note. */
    remove(entry: WorkspaceTask): Promise<Task | undefined>
}

const yaml = obsidianYaml(frontmatterRange)
const BUILT_IN = resolveFields({})

/** A note's text with its `task:` replaced; the body and the other keys as Obsidian writes frontmatter. */
export const withNoteTask = (text: string, task: Task) => setFrontmatterProperty(text, 'task', task, yaml)

function taskProperty(text: string) {
    const range = frontmatterRange(text)
    if (!range || 'unclosed' in range) return
    const {data, error} = yaml.parseYaml(range.yaml)
    if (error) throw error
    if (data && typeof data === 'object' && 'task' in data) return data.task
}

/** The agenda, companion and window all report a failed completion in the owning workspace. */
export async function completeEntry(store: WorkspaceTasks, entry: WorkspaceTask) {
    try {
        await store.change(entry, complete)
    } catch (error) {
        if (!store.signal.aborted) notice(t('editFailed'), error)
    }
}

/** Writes frontmatter properties of the note at `path` (workspace-relative; `null` empties one). */
export async function setNoteProperties(session: SessionContext, path: string, writes: { key: string, value: unknown }[], label: string) {
    if (writes.length === 0) return
    const file = session.index.byPath(`${session.session.rootPath}/${path}`)
    if (!file || file.isFolder) throw new Error(t('conflict', {path}))
    const snapshot = await session.documents.read(file.uuid)
    let text = snapshot.text
    for (const {key, value} of writes) text = setFrontmatterProperty(text, key, value, yaml)
    await session.documents.apply([{snapshot, text}], label)
}

const stores = new WeakMap<object, WorkspaceTasks>()

export function workspaceTasks(session: SessionContext): WorkspaceTasks {
    const store = stores.get(toRaw(session))
    if (!store) throw new Error('Tasks: no active session')
    return store
}

/** A task to show once its `.task` file's tab is drawn: the viewer of that file takes it (and clears it). */
export const focusRequest = shallowRef<{ uuid: string, id: string }>()

/** Opens a task where it is: its note, or its file at that task. */
export function openTask(session: SessionContext, entry: WorkspaceTask) {
    if (!entry.note) focusRequest.value = {uuid: entry.uuid, id: entry.task.id}
    session.tabs.open(entry.uuid)
}

/** Makes a note a task: a `task:` titled as the note, its body untouched. */
export async function makeNoteTask(session: SessionContext, file: { uuid: string, relativePath: string, fileName: string }, label: string) {
    const {signal} = workspaceTasks(session)
    const snapshot = await session.documents.read(file.uuid)
    if (signal.aborted) return
    if (taskProperty(snapshot.text) !== undefined) throw new Error(t('conflict', {path: snapshot.path}))
    const title = file.fileName.replace(/\.md$/i, '')
    const text = withNoteTask(snapshot.text, {id: crypto.randomUUID(), title, updatedAt: new Date().toISOString()})
    await session.documents.apply([{snapshot, text}], label)
}

/**
 * A new task in the `.task` file at `path` (workspace-relative), in its first list (`withNewTask`); the file made when
 * it's missing, once the task validates. Its file's uuid, and the task.
 */
export async function addTask(session: SessionContext, path: string, fields: Pick<Task, 'title' | 'start' | 'due' | 'notes'>) {
    let file = session.index.files().find(f => !f.isFolder && f.relativePath === path)
    const names = newNames(), now = new Date().toISOString()
    const initial = file ? undefined : withNewTask('', fields, names, now)
    if (!file) {
        const slash = path.lastIndexOf('/')
        file = await session.files.create(slash === -1 ? '' : path.slice(0, slash), path.slice(slash + 1))
        if (!file) throw new Error(t('commands.cantCreate', {path}))
    }
    const snapshot = await session.documents.read(file.uuid)
    const {text, task} = initial && !snapshot.text ? initial : withNewTask(snapshot.text, fields, names, now)
    await session.documents.apply([{snapshot, text}], t('commands.newTask'))
    return {uuid: file.uuid, task}
}

/** Seed once, then refresh only the task files and task notes touched by a change batch. */
export function startWorkspaceTasks(session: SessionContext): WorkspaceTasks {
    const lifetime = new AbortController()
    const byFile = shallowReactive(new Map<string, WorkspaceTask[]>())
    const reading = new Map<string, Promise<DocumentSnapshot>>()
    const entries = computed(() => Array.from(byFile.values()).flat())

    function update(uuid: string, file?: ActiveWorkspaceFileIndex) {
        reading.delete(uuid)
        if (!file || file.isFolder || (file.fileExt !== 'task' && file.fileExt !== 'md')) {
            byFile.delete(uuid)
            return
        }
        const path = file.relativePath
        if (file.fileExt === 'md') {
            const task = noteTask(toRaw(file.properties)?.task)
            if (!task || task.deletedAt) byFile.delete(uuid)
            else byFile.set(uuid, [{key: `${uuid}\u0000${task.id}`, task, fields: BUILT_IN, uuid, path, note: true}])
            return
        }
        const request = session.documents.read(uuid)
        reading.set(uuid, request)
        void request.then(({text}) => {
            if (reading.get(uuid) !== request) return
            const doc = parse(text, sniff(text))
            const fields = resolveFields(doc)
            const tasks = doc.tasks.filter(task => !task.deletedAt)
            byFile.set(uuid, tasks.map(task => ({key: `${uuid}\u0000${task.id}`, task, fields, uuid, path, note: false})))
        }).catch(() => {
            // A file that is missing or no longer parses contributes no tasks.
            if (reading.get(uuid) === request) byFile.delete(uuid)
        }).finally(() => {
            if (reading.get(uuid) === request) reading.delete(uuid)
        })
    }

    for (const file of session.index.files()) update(file.uuid, file)
    const stop = session.index.onChange(changes => {
        for (const {uuid, type, isFolder, text, properties} of changes) {
            if (isFolder || (type === 'modify' && !text && !properties)) continue
            const file = type === 'remove' ? undefined : session.index.byUuid(uuid)
            if (type === 'modify' && file?.fileExt === 'md' && !properties) continue
            update(uuid, file)
        }
    })

    async function change(entry: WorkspaceTask, edit: TaskChange, label = t('workspace.edit', {title: entry.task.title})) {
        if (!entry.note) return changeTaskFile(session.documents, entry, edit, label)
        const snapshot = await session.documents.read(entry.uuid)
        const task = requireTask(entry, noteTask(taskProperty(snapshot.text)))
        const now = new Date().toISOString()
        // The note's body is never a task field.
        const {notes: _, ...patch} = edit({...entry, task}, now)
        if (!Object.keys(patch).length) return
        let text: string
        if (patch.deletedAt) text = removeFrontmatterProperty(snapshot.text, 'task', yaml)
        else {
            const next = applyPatch(task, patch, now)
            checkNoteTask(next)
            text = withNoteTask(snapshot.text, next)
        }
        await session.documents.apply([{snapshot, text}], label)
        return task
    }

    const store: WorkspaceTasks = {
        entries, change, signal: lifetime.signal,
        remove: entry => change(entry, (_, deletedAt) => ({deletedAt}), t('workspace.remove', {title: entry.task.title})),
    }
    const key = toRaw(session)
    stores.set(key, store)
    onScopeDispose(() => {
        stop()
        reading.clear()
        stores.delete(key)
        lifetime.abort()
    })
    return store
}

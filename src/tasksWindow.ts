import {today as todayIn} from '@internationalized/date'
import type {PluginContext, SessionContext} from '@type32/vertex-plugin'
import {watch} from 'vue'
import {agenda, type AgendaGroup} from './agenda'
import {type Config, timeZone} from './context'
import {completeEntry, openTask, type WorkspaceTasks, workspaceTasks} from './workspace'

export type AgendaSnapshot = {type: 'agenda', groups: AgendaGroup[]}
export type AgendaRequest = {type: 'complete', key: string} | {type: 'open', key: string}

const windows = new WeakMap<WorkspaceTasks, {focus(): Promise<void>}>()

/** Repeated opens focus the same window. Only its owning session reads and edits tasks. */
export async function openTasksWindow(ctx: PluginContext<Config>, session: SessionContext) {
    const store = workspaceTasks(session)
    const existing = windows.get(store)
    if (existing) return existing.focus()
    const opening = connect(ctx, session, store)
    const pending = {focus: () => opening}
    windows.set(store, pending)
    try {
        await opening
    } finally {
        if (windows.get(store) === pending) windows.delete(store)
    }
}

async function connect(ctx: PluginContext<Config>, session: SessionContext, store: WorkspaceTasks) {
    const window = await ctx.windows.open<AgendaSnapshot, AgendaRequest>('list', {signal: store.signal})
    const closed = () => store.signal.aborted || window.signal.aborted
    if (!await window.ready || closed()) return
    const stop = window.on(message => {
        if (closed() || typeof message?.key !== 'string' || (message.type !== 'complete' && message.type !== 'open')) return
        const entry = store.entries.value.find(e => e.key === message.key)
        if (!entry) return
        if (message.type === 'complete') void completeEntry(store, entry)
        else openTask(session, entry)
    })
    const send = () => {
        if (closed()) return
        const zone = timeZone.value
        const groups = agenda(store.entries.value, todayIn(zone), zone)
        void window.post({type: 'agenda', groups}).catch(error => {
            if (!closed()) console.error('[tasks] agenda:', error)
        })
    }
    windows.set(store, window)
    const unwatch = watch([store.entries, timeZone], send)
    window.signal.addEventListener('abort', () => {
        windows.delete(store)
        unwatch()
        stop()
    }, {once: true})
    send()
}

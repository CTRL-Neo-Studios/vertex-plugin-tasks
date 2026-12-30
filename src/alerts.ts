import {today} from '@internationalized/date'
import {formatTime} from '@type32/tasks-ui-components'
import type {PluginContext} from '@type32/vertex-plugin'
import {type Config, t, timeZone} from './context'
import {dueNow} from './due'
import type {WorkspaceTasks} from './workspace'

const CHECK_MS = 30_000
const KEEP_MS = 2 * 86_400_000
const noneSent = new Set<string>()

function record(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value)
}

function history(data: unknown): Record<string, number> {
    if (data === undefined) return {}
    if (record(data)) {
        const sent = data.reminders
        if (sent === undefined) return {}
        if (record(sent) && Object.values(sent).every(Number.isFinite)) return sent as Record<string, number>
    }
    throw new Error('Invalid Tasks reminder history')
}

/** Claim due times on this device before notifying. Legacy `sent` has no workspace identity; leave it untouched. */
export function watchAlerts(ctx: PluginContext<Config>, {entries, signal}: Pick<WorkspaceTasks, 'entries' | 'signal'>, root: string) {
    if (signal.aborted) return
    async function check() {
        if (signal.aborted || !ctx.config.value.alerts) return
        const zone = timeZone.value
        const now = new Date()
        const due = new Map(dueNow(entries.value, now, noneSent, zone).map(d => [JSON.stringify([root, d.key]), d]))
        if (!due.size) return
        const result = await ctx.data.global.update(current => {
            const sent = history(current)
            let reminders: Record<string, number> | undefined
            for (const key of due.keys()) {
                if (key in sent) continue
                reminders ??= Object.fromEntries(Object.entries(sent).filter(([, at]) => now.getTime() - at < KEEP_MS))
                reminders[key] = now.getTime()
            }
            if (reminders) return {...(current ?? {}), reminders}
        }, {signal})
        if (!result.changed || signal.aborted) return
        // Only the winning attempt's previous snapshot tells us which claims were ours.
        const previous = history(result.previous)
        for (const [key, d] of due) {
            if (key in previous) continue
            if (signal.aborted || !ctx.config.value.alerts) return
            await ctx.notifications.send({
                title: d.entry.task.title,
                body: t('alerts.due', {time: formatTime(d.due, ctx.i18n.locale, today(zone)), file: d.entry.path}),
            }).catch((error: unknown) => console.error('[tasks] alert:', error))
            if (signal.aborted) return
            ctx.use('companion@1')?.nudge(d.entry.task.title)
        }
    }
    let checking = false
    async function poll() {
        if (checking) return
        checking = true
        try {
            await check()
        } catch (error) {
            if (!signal.aborted) console.error('[tasks] reminders:', error)
        } finally {
            checking = false
        }
    }
    const first = setTimeout(poll, 3_000)
    const timer = setInterval(poll, CHECK_MS)
    signal.addEventListener('abort', () => {
        clearTimeout(first)
        clearInterval(timer)
    }, {once: true})
}

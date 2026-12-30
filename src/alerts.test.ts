import {afterEach, beforeEach, expect, jest, mock, test} from 'bun:test'
import {resolveFields} from '@type32/tasks'
import type {PluginContext} from '@type32/vertex-plugin'
import {computed} from 'vue'
import {watchAlerts} from './alerts'
import {type Config, setContext} from './context'

const now = new Date('2026-11-18T10:00:00Z')
const legacy = {sent: {'a@2026-11-18T10:00': now.getTime()}, other: true}
let lifetime: AbortController
beforeEach(() => {
    lifetime = new AbortController()
    jest.useFakeTimers({now})
})
afterEach(() => {
    lifetime.abort()
    jest.useRealTimers()
})

function fixture(afterCommit?: () => void) {
    let data: unknown = legacy
    let failure: 'locked' | 'write' | undefined
    const update = mock(async (change: (current: unknown) => unknown, {signal}: {signal: AbortSignal}) => {
        if (failure === 'locked') throw new Error('locked')
        let previous = data
        let next = change(previous)
        await Promise.resolve() // Competing observers read the same revision.
        signal.throwIfAborted()
        if (previous !== data) {
            previous = data
            next = change(previous)
        }
        if (next !== undefined) {
            if (failure === 'write') throw new Error('write failed')
            data = next
            afterCommit?.()
        }
        return {changed: next !== undefined, previous, value: data}
    })
    const send = mock(async ({title}: {title: string}) => title)
    const ctx = {
        config: {value: {alerts: true, timeZone: 'UTC'}}, data: {global: {update}}, notifications: {send},
        i18n: {locale: 'en', t: (key: string) => key}, use: () => undefined,
    } as unknown as PluginContext<Config>
    setContext(ctx)
    function observe(root: string, ...ids: string[]) {
        const entries = computed(() => ids.map(id => ({
            key: id, uuid: id, note: true, path: 'A.md', fields: resolveFields({}),
            task: {id, title: root + id, due: '2026-11-18T10:00', timeZone: 'UTC', updatedAt: '2026-11-18T09:00:00Z'},
        })))
        watchAlerts(ctx, {signal: lifetime.signal, entries}, root)
    }
    async function tick(ms: number) {
        jest.advanceTimersByTime(ms)
        await Promise.allSettled(update.mock.results.map(result => result.value))
        await Promise.all(send.mock.results.map(result => result.value))
    }
    return {observe, update, send, tick, get data() {return data}, fail(reason?: typeof failure) {failure = reason}}
}

test('two roots claim identical IDs independently; a stale observer sends only its extra occurrence', async () => {
    const f = fixture()
    f.observe('/one', 'a')
    f.observe('/one', 'a', 'b')
    f.observe('/two', 'a')
    await f.tick(3_000)
    expect(f.send.mock.calls.map(([alert]) => alert.title).sort()).toEqual(['/onea', '/oneb', '/twoa'])
    expect(f.data).toMatchObject(legacy)
    await f.tick(30_000)
    expect(f.send).toHaveBeenCalledTimes(3)
})

test('a lock and failed write do not notify or overwrite; the next successful poll claims the reminder', async () => {
    const f = fixture()
    f.observe('/one', 'a')
    f.fail('locked')
    await f.tick(3_000)
    f.fail('write')
    await f.tick(30_000)
    expect(f.data).toBe(legacy)
    expect(f.send).not.toHaveBeenCalled()
    f.fail()
    await f.tick(30_000)
    expect(f.send).toHaveBeenCalledTimes(1)
    expect(f.data).toMatchObject(legacy)
})

test('ending a session during a claim cancels persistence, delivery and future polls', async () => {
    const f = fixture()
    f.observe('/one', 'a')
    jest.advanceTimersByTime(3_000)
    lifetime.abort()
    await f.tick(60_000)
    expect(f.update).toHaveBeenCalledTimes(1)
    expect(f.data).toBe(legacy)
    expect(f.send).not.toHaveBeenCalled()
})

test('a committed claim returning to an ended session cannot dispatch a notification', async () => {
    const f = fixture(() => lifetime.abort())
    f.observe('/one', 'a')
    await f.tick(3_000)
    expect(f.data).not.toBe(legacy)
    expect(f.send).not.toHaveBeenCalled()
})

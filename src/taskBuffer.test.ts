import {expect, jest, test} from 'bun:test'
import {parse, resolveFields, stringify} from '@type32/tasks'
import type {DocumentSnapshot} from '@type32/vertex-plugin'
import {withRecord} from './document'
import {taskBuffer} from './taskBuffer'
import {changeTaskFile, complete} from './taskEdits'

test('completing an agenda item preserves the viewer’s pending title and fields, even after debounce and unmount', async () => {
    const now = '2026-12-27T10:00:00Z'
    const task = {id: 'a', title: 'Original', updatedAt: now}
    const entry = {key: 'u\0a', uuid: 'u', path: 'Inbox.task', task, fields: resolveFields({}), note: false}
    const doc = {version: '1.1', tasks: [task]}
    const updates: string[] = []
    jest.useFakeTimers({now: new Date(now)})
    try {
        const buffer = taskBuffer(stringify(doc, 'json'), {list: 'Inbox', listView: 'List', boardView: 'Board'}, text => updates.push(text))
        buffer.commit(withRecord(doc, 'tasks', 'a', {title: 'Renamed', values: {location: 'Home'}}, now))
        expect(updates).toEqual([])
        await changeTaskFile({
            async read(uuid): Promise<DocumentSnapshot> {
                return {uuid, path: entry.path, source: 'viewer', text: buffer.read(), revision: 'pending'}
            },
            async apply([{snapshot, text}]) {
                expect(snapshot.text).toBe(buffer.read())
                buffer.replace(text)
            },
        }, entry, complete, 'Complete')
        expect(parse(updates[0]!, 'json').tasks[0]).toMatchObject({title: 'Renamed', values: {location: 'Home', status: 'done'}})
        buffer.receive(updates[0]!)
        jest.advanceTimersByTime(500)
        buffer.flush()
        expect(updates).toEqual([buffer.read()])
    } finally {
        jest.useRealTimers()
    }
})

test('restoring the original model emits, and its echo cannot cancel a later edit flushed on close', () => {
    const now = '2026-12-27T10:00:00Z'
    const doc = {version: '1.1', tasks: [{id: 'a', title: 'Original', updatedAt: now}]}
    const text = stringify(doc, 'json')
    const updates: string[] = []
    const buffer = taskBuffer(text, {list: 'Inbox', listView: 'List', boardView: 'Board'}, value => updates.push(value))
    buffer.commit(withRecord(doc, 'tasks', 'a', {title: 'Discarded'}, now))
    buffer.replace(text)
    buffer.commit(withRecord(doc, 'tasks', 'a', {title: 'Last edit'}, now))
    buffer.receive(text)
    buffer.flush()
    expect(updates[0]).toBe(text)
    expect(parse(updates[1]!, 'json').tasks[0]?.title).toBe('Last edit')
})

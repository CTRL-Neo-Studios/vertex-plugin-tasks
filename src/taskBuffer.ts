import {stringify, type TaskDocument, validate} from '@type32/tasks'
import {shallowRef} from 'vue'
import {type NewNames, read} from './document'

/** Keep the original text until an edit; a document read must see edits before the debounced model update. */
export function taskBuffer(initial: string, names: NewNames, emit: (text: string) => void) {
    const state = shallowRef(read(initial, names, new Date().toISOString()))
    let written = initial
    let pending: ReturnType<typeof setTimeout> | undefined

    function cancel() {
        clearTimeout(pending)
        pending = undefined
    }
    function current() {
        const value = state.value
        return pending !== undefined && 'doc' in value ? stringify(value.doc, value.format) : written
    }
    function flush() {
        if (pending === undefined) return
        written = current()
        cancel()
        emit(written)
    }
    function commit(doc: TaskDocument) {
        validate(doc)
        state.value = {doc, format: state.value.format, created: false}
        cancel()
        pending = setTimeout(flush, 300)
    }
    function reset(text: string) {
        const next = read(text, names, new Date().toISOString())
        cancel()
        written = text
        state.value = next
    }
    function replace(text: string) {
        reset(text)
        emit(text)
    }
    function receive(text: string) {
        if (text === written) return false // Own echo, possibly after another keystroke.
        const conflict = pending !== undefined && current() !== text
        reset(text)
        return conflict
    }
    if ('doc' in state.value && state.value.created) {
        written = stringify(state.value.doc, state.value.format)
        emit(written)
    }
    return {state, commit, read: current, replace, receive, flush}
}

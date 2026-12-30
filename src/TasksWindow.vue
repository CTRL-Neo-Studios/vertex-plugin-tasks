<script setup lang="ts">
/**
 * The Tasks window (`ownWindows` `list`): the agenda, as the session window sends it. It reaches nothing of the
 * workspace: a tick or a click goes back over the channel, and the session window does it.
 */
import type {WindowProps} from '@type32/vertex-plugin'
import type {AgendaSnapshot, AgendaRequest} from './tasksWindow'
import {onBeforeUnmount, onMounted, ref, shallowRef} from 'vue'
import type {AgendaGroup} from './agenda'
import AgendaList from './AgendaList.vue'
import {t} from './context'

const props = defineProps<WindowProps<AgendaSnapshot, AgendaRequest>>()
const groups = shallowRef<AgendaGroup[]>([])
const onTop = ref(false)

const stop = props.channel.on(message => {
    if (props.channel.signal.aborted || message?.type !== 'agenda' || !Array.isArray(message.groups)) return
    if (message.groups.every(group =>
        ['overdue', 'today', 'upcoming'].includes(group?.id) && Array.isArray(group.rows)
        && group.rows.every(row => typeof row?.key === 'string' && typeof row.title === 'string'
            && typeof row.when === 'string' && typeof row.source === 'string' && typeof row.note === 'boolean')
    )) groups.value = message.groups
})
onBeforeUnmount(stop)
function report(error: unknown) {
    if (!props.channel.signal.aborted) console.error('[tasks] window:', error)
}
onMounted(() => {
    if (!props.channel.signal.aborted) void props.window.setTitle(t('window.title')).catch(report)
})

function request(message: AgendaRequest) {
    if (!props.channel.signal.aborted) void props.channel.post(message).catch(report)
}

async function toggleTop() {
    if (props.channel.signal.aborted) return
    const pinned = !onTop.value
    try {
        await props.window.setAlwaysOnTop(pinned)
        if (!props.channel.signal.aborted) onTop.value = pinned
    } catch (error) {
        report(error)
    }
}
</script>

<template>
  <div class="tw:flex tw:h-full tw:min-h-0 tw:flex-col" data-tasks-window>
    <div class="tw:flex tw:justify-end tw:px-2">
      <UToggle
        :model-value="onTop"
        :icon="onTop ? 'i-lucide-pin-off' : 'i-lucide-pin'"
        size="xs"
        active-variant="ghost"
        :title="t(onTop ? 'window.unpin' : 'window.pin')"
        data-tasks-pin
        @click="toggleTop"
      />
    </div>
    <div class="tw:min-h-0 tw:flex-1 tw:overflow-y-auto">
      <AgendaList
        :groups="groups"
        @complete="key => request({type: 'complete', key})"
        @open="key => request({type: 'open', key})"
      />
    </div>
  </div>
</template>

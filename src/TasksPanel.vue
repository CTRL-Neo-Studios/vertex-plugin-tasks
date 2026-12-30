<script setup lang="ts">
/**
 * The workspace's open tasks with a date, from every `.task` file and task note (`agenda`). The checkbox completes a
 * task (a repeating one moves to its next time) in its own file; the title opens it there.
 */
import {today as todayIn} from '@internationalized/date'
import type {PanelViewProps} from '@type32/vertex-plugin'
import {computed} from 'vue'
import {agenda} from './agenda'
import AgendaList from './AgendaList.vue'
import {timeZone} from './context'
import {completeEntry, openTask, workspaceTasks} from './workspace'

const props = defineProps<PanelViewProps>()
const store = workspaceTasks(props.session)
const groups = computed(() => agenda(store.entries.value, todayIn(timeZone.value), timeZone.value))
const entry = (key: string) => store.entries.value.find(e => e.key === key)
function complete(key: string) {
    const e = entry(key)
    if (e) void completeEntry(store, e)
}
function open(key: string) {
    const e = entry(key)
    if (e) openTask(props.session, e)
}
</script>

<template>
  <AgendaList :groups="groups" @complete="complete" @open="open" />
</template>

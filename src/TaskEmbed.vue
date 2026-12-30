<script setup lang="ts">
/**
 * `![[x.task]]` in a note: edit the snapshot shown here, without claiming the tab's document buffer.
 */
import type {DocumentSnapshot, EmbedProps} from '@type32/vertex-plugin'
import {computed, ref, shallowRef, watch} from 'vue'
import {t} from './context'
import {notice} from './prompts'
import TaskFile from './TaskFile.vue'

const props = defineProps<EmbedProps>()
const session = props.host.session

const entry = computed(() => session.index.byPath(`${session.session.rootPath}/${props.filePath}`))
const shown = shallowRef<{snapshot: DocumentSnapshot, text: string}>()
const reload = ref(0)
const failed = ref(false)
watch([
    () => entry.value?.uuid,
    () => entry.value && session.index.revision(entry.value.uuid),
    reload,
], async ([uuid], _, onCleanup) => {
    failed.value = false
    if (!uuid) return
    let stale = false
    onCleanup(() => { stale = true })
    try {
        const snapshot = await session.documents.read(uuid)
        if (!stale) shown.value = {snapshot, text: snapshot.text}
    } catch {
        if (!stale) failed.value = true
    }
}, {immediate: true})

async function save(text: string) {
    const file = shown.value
    if (!file || text === file.text) return
    const {snapshot} = file
    shown.value = {snapshot, text}
    try {
        await session.documents.apply([{snapshot, text}], t('embed.edit', {name: snapshot.path.split('/').pop()}))
    } catch (error) {
        notice(t('editFailed'), error)
        if (shown.value?.snapshot.uuid === snapshot.uuid) reload.value++
    }
}
</script>

<template>
  <div class="tw:flex tw:flex-col tw:overflow-hidden tw:rounded-md tw:border tw:border-default" :class="card ? 'tw:h-full' : 'tw:h-96'" data-task-embed>
    <p v-if="!entry || failed" class="tw:p-4 tw:text-sm tw:text-muted">{{ t('embed.missing', {path: filePath}) }}</p>
    <TaskFile
      v-else-if="shown && shown.snapshot.uuid === entry.uuid"
      :key="entry.uuid"
      :model-value="shown.text"
      :file-id="entry.uuid"
      :note-path="filePath"
      :session="session"
      @update:model-value="save"
    />
  </div>
</template>

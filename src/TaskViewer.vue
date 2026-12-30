<script setup lang="ts">
/**
 * A `.task` file in its tab: `TaskFile` with its views, in Vertex's viewer layout. The tab loads the text and autosaves
 * what comes back; text it reloads (changed by another program) is read again.
 */
import type {SessionContext} from '@type32/vertex-plugin'
import {ViewerLayout} from '@type32/vertex-plugin/ui'
import TaskFile from './TaskFile.vue'

const fileName = defineModel<string>('fileName')
defineModel<boolean>('contentSaved', {default: false})
defineProps<{ modelValue?: string, fileId: string, filePath: string, renaming: boolean, session: SessionContext }>()
const emit = defineEmits<{ rename: [oldName: string], 'update:modelValue': [text: string] }>()
</script>

<template>
  <ViewerLayout
    v-model:file-name="fileName"
    scroll-mode="none"
    :file-path="filePath"
    :renaming="renaming"
    :show-status-bar="false"
    :bottom-spacing="false"
    content-alignment="stretch"
    content-max-width="max-w-none"
    @on-rename="(oldName: string) => emit('rename', oldName)"
  >
    <TaskFile
      :key="fileId"
      bar
      :model-value="modelValue"
      :file-id="fileId"
      :note-path="filePath"
      :session="session"
      @update:model-value="emit('update:modelValue', $event)"
    />
  </ViewerLayout>
</template>

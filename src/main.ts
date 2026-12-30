import {definePlugin, type SessionContext} from '@type32/vertex-plugin'
import {onScopeDispose} from 'vue'
import '@type32/tasks-ui-components/style.css'
import {watchAlerts} from './alerts'
import {registerChatTools} from './chatTools'
import {registerCommands} from './commands'
import {feedFurball} from './furball'
import {type Config, setContext} from './context'
import {rewriteTaskLinks, taskLinkTargets} from './links'
import './style.css'
import {notice, prompt} from './prompts'
import {focusRequest, makeNoteTask, startWorkspaceTasks} from './workspace'

export default definePlugin<Config>({
    setup(ctx) {
        setContext(ctx)
        ctx.files.type({
            id: 'task',
            extensions: ['task'],
            icon: 'i-lucide-list-checks',
            label: 'plugins.tasks.fileType',
            new: {label: 'plugins.tasks.new', command: 'plugins.tasks.newCommand', description: 'plugins.tasks.newDescription'},
        })
        ctx.views.fileViewer({
            id: 'tasks',
            match: ext => ext === 'task',
            loadsText: true,
            component: () => import('./TaskViewer.vue'),
        })
        ctx.editor.embed({
            id: 'tasks',
            match: ext => ext === 'task',
            component: () => import('./TaskEmbed.vue'),
        })
        // Links in tasks' notes count in backlinks and the graph, and follow renames.
        ctx.index.linkExtractor({
            id: 'tasks',
            match: ext => ext === 'task',
            targets: taskLinkTargets,
            rewrite: (text, rename) => rewriteTaskLinks(text, rename),
        })
        ctx.views.panel({
            id: 'tasks',
            label: 'plugins.tasks.panel.title',
            icon: 'i-lucide-list-checks',
            defaultArea: 'right',
            scroll: true,
            when: context => context.isWorkspace,
            component: () => import('./TasksPanel.vue'),
        })

        ctx.views.overlay({
            id: 'tasks',
            component: () => import('./TasksOverlay.vue'),
        })
        // The Tasks window: the agenda beside the workspace, fed by the session window that opens it (`tasksWindow.ts`).
        ctx.windows.define({id: 'list', component: () => import('./TasksWindow.vue')})

        // With Bases on: the Calendar and the Timeline as layouts of a base, timed by properties the view names.
        const times = ['start', 'end', 'due'].map(key => ({key, label: `plugins.tasks.bases.${key}`, kind: 'property' as const}))
        ctx.whenPlugin('bases', (bases) => {
            bases.registerView({
                type: 'tasks-calendar',
                label: 'plugins.tasks.bases.calendar',
                icon: 'i-lucide-calendar',
                options: times,
                embedStyle: () => ({height: '600px'}),
                component: () => import('./BaseLayout.vue'),
            })
            bases.registerView({
                type: 'tasks-timeline',
                label: 'plugins.tasks.bases.timeline',
                icon: 'i-lucide-chart-gantt',
                options: times,
                embedStyle: () => ({height: '480px'}),
                component: () => import('./BaseLayout.vue'),
            })
        })
        // With Chat on: tools for a chat's model to list the workspace's tasks, add one and change one.
        ctx.whenPlugin('chat', chat => registerChatTools(ctx, chat))

        // This window's session: the commands' and the Files menu's, and the alerts' workspace.
        let session: SessionContext | undefined
        ctx.onSession((s) => {
            const store = startWorkspaceTasks(s)
            session = s
            onScopeDispose(() => {
                if (session !== s) return
                session = undefined
                prompt.value = undefined
                focusRequest.value = undefined
            })
            if (s.session.workspaceSession && s.session.rootPath) watchAlerts(ctx, store, s.session.rootPath)
            ctx.whenPlugin('companion@1', furball => feedFurball(ctx, s, furball))
        })
        registerCommands(ctx, () => session)
        // A note's menu in Files: Make this note a task (a `task:` titled as the note, its body untouched).
        ctx.files.menuItem({
            id: 'tasks-make',
            items: ({files}) => {
                const [file] = files
                const owner = session
                if (!owner || files.length !== 1 || !file || file.isFolder || file.fileExt !== 'md') return []
                if (file.properties?.task && typeof file.properties.task === 'object') return []
                const label = ctx.i18n.t('plugins.tasks.makeTask')
                return [{label, icon: 'i-lucide-list-checks', onSelect: () => {
                    if (owner === session) return makeNoteTask(owner, file, label).catch(error => {
                        if (owner === session) notice(label, error)
                    })
                }}]
            },
        })
    },
})

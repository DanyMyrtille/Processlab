<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import { useAuthStore } from '../stores/auth'

type TaskStatus = 'A_FAIRE' | 'EN_COURS' | 'TERMINE' | 'BLOQUEE'
type TeamMember = { id: string; name: string }
type Project = { id: string; name: string; sprints: Sprint[] }
type Sprint = { id: string; name: string; etat: string }
type ProjectTask = {
  id: string
  name: string
  description: string
  charge: number
  etat: TaskStatus
  priorite: string
  assigneAId: string | null
  assigneA?: TeamMember | null
  sprintId: string | null
  sprint?: Sprint | null
  phase: { id: string; name: string; projet: { id: string; name: string } }
}

const auth = useAuthStore()
const tasks = ref<ProjectTask[]>([])
const projects = ref<Project[]>([])
const members = ref<TeamMember[]>([])
const priority = ref('')
const projectId = ref('')
const sprintId = ref('')
const assigneeId = ref('')
const error = ref('')
const draggedTaskId = ref('')
const canManage = computed(() => ['ADMIN', 'CHEF_PROJET'].includes(auth.user?.role))
const pageHeading = computed(() => canManage.value ? 'Suivi des tâches' : 'Mes tâches')
const pendingCount = computed(() => tasks.value.filter(task => task.etat === 'A_FAIRE').length)
const inProgressCount = computed(() => tasks.value.filter(task => task.etat === 'EN_COURS').length)
const blockedCount = computed(() => tasks.value.filter(task => task.etat === 'BLOQUEE').length)
const doneCount = computed(() => tasks.value.filter(task => task.etat === 'TERMINE').length)
const selectedProject = computed(() => projects.value.find(project => project.id === projectId.value))
const availableSprints = computed(() => selectedProject.value?.sprints || [])
const taskStates: { value: TaskStatus; label: string }[] = [
  { value: 'A_FAIRE', label: 'À faire' },
  { value: 'EN_COURS', label: 'En cours' },
  { value: 'TERMINE', label: 'Terminée' },
  { value: 'BLOQUEE', label: 'Bloquée' },
]
const boardColumns: { state: TaskStatus; title: string; tone: string }[] = [
  { state: 'A_FAIRE', title: 'À faire', tone: 'todo' },
  { state: 'EN_COURS', title: 'En cours', tone: 'doing' },
  { state: 'TERMINE', title: 'Terminées', tone: 'done' },
  { state: 'BLOQUEE', title: 'Bloquées', tone: 'blocked' },
]

function errorMessage(error: unknown, fallback: string) {
  const response = (error as { response?: { data?: { message?: string; details?: string[] } } }).response?.data
  return response?.details?.join(' ') || response?.message || fallback
}

async function load() {
  error.value = ''
  try {
    const [projectsResponse, membersResponse, tasksResponse] = await Promise.all([
      api.get('/projets'),
      api.get('/membres'),
      api.get('/taches', {
        params: {
          projetId: projectId.value || undefined,
          sprintId: sprintId.value && sprintId.value !== 'backlog' ? sprintId.value : undefined,
          priorite: priority.value || undefined,
          assigneAId: assigneeId.value || undefined,
        },
      }),
    ])
    projects.value = projectsResponse.data
    members.value = membersResponse.data
    const loadedTasks: ProjectTask[] = tasksResponse.data
    tasks.value = sprintId.value === 'backlog'
      ? loadedTasks.filter(task => !task.sprintId)
      : loadedTasks
  } catch (e: unknown) {
    error.value = errorMessage(e, 'Impossible de charger les tâches.')
  }
}

function canUpdateTask(task: ProjectTask) {
  return canManage.value || task.assigneAId === auth.user?.id
}

async function changeTaskState(task: ProjectTask, state: TaskStatus) {
  if (state === task.etat) return
  try {
    await api.patch(`/taches/${task.id}`, { etat: state })
    await load()
  } catch (e: unknown) {
    error.value = errorMessage(e, 'Modification de la tâche refusée.')
  }
}

function changeStateFromEvent(task: ProjectTask, event: Event) {
  const state = (event.target as HTMLSelectElement).value as TaskStatus
  if (taskStates.some(option => option.value === state)) void changeTaskState(task, state)
}

function startDrag(event: DragEvent, task: ProjectTask) {
  if (!canUpdateTask(task)) return
  draggedTaskId.value = task.id
  event.dataTransfer?.setData('text/plain', task.id)
}

async function dropTask(event: DragEvent, state: TaskStatus) {
  const taskId = event.dataTransfer?.getData('text/plain') || draggedTaskId.value
  const task = tasks.value.find(item => item.id === taskId)
  draggedTaskId.value = ''
  if (task && canUpdateTask(task)) await changeTaskState(task, state)
}

function columnTasks(state: TaskStatus) {
  return tasks.value.filter(task => task.etat === state)
}

function priorityLabel(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase()
}

function priorityClass(value: string) {
  return value === 'CRITIQUE' ? 'critical' : value === 'HAUTE' ? 'high' : value === 'BASSE' ? 'low' : 'normal'
}

function statusLabel(status: TaskStatus) {
  return status === 'A_FAIRE' ? 'À faire' : status === 'EN_COURS' ? 'En cours' : status === 'TERMINE' ? 'Terminée' : 'Bloquée'
}

function changeProject() {
  sprintId.value = ''
  void load()
}

onMounted(load)
</script>

<template>
  <div class="page-heading task-page-heading">
    <div>
      <span class="eyebrow accent">PILOTAGE <span class="breadcrumb-separator">/</span> KANBAN</span>
      <h1>{{ pageHeading }}</h1>
      <p v-if="canManage">Visualisez la charge de l’équipe, repérez les blocages et suivez les tâches jusqu’à leur livraison.</p>
      <p v-else>Retrouvez votre travail et mettez à jour l’avancement de vos tâches.</p>
    </div>
  </div>

  <div v-if="error" class="alert" role="alert">{{ error }}</div>

  <section class="task-overview-grid" aria-label="Résumé des tâches">
    <article class="task-overview-card">
      <span class="task-overview-icon">☷</span>
      <div><small>À faire</small><strong>{{ pendingCount }}</strong></div>
    </article>
    <article class="task-overview-card">
      <span class="task-overview-icon lime">↗</span>
      <div><small>En cours</small><strong>{{ inProgressCount }}</strong></div>
    </article>
    <article class="task-overview-card">
      <span class="task-overview-icon pink">✓</span>
      <div><small>Terminées</small><strong>{{ doneCount }}</strong></div>
    </article>
    <article class="task-overview-card">
      <span class="task-overview-icon red">!</span>
      <div><small>Bloquées</small><strong>{{ blockedCount }}</strong></div>
    </article>
  </section>

  <section class="card task-board-card">
    <div class="section-heading task-board-heading">
      <div>
        <h2>Tableau de suivi</h2>
        <p>{{ tasks.length }} tâche(s) dans cette vue · glissez une carte ou changez son état.</p>
      </div>
      <span class="section-count">{{ tasks.length }} résultat(s)</span>
    </div>

    <div class="task-filters task-board-filters">
      <label class="filter-field">
        <span>Projet</span>
        <select v-model="projectId" class="form-control" @change="changeProject">
          <option value="">Tous les projets</option>
          <option v-for="project in projects" :key="project.id" :value="project.id">{{ project.name }}</option>
        </select>
      </label>
      <label class="filter-field">
        <span>Sprint</span>
        <select v-model="sprintId" class="form-control" :disabled="!projectId" @change="load">
          <option value="">Tous les sprints</option>
          <option value="backlog">Backlog — sans sprint</option>
          <option v-for="sprint in availableSprints" :key="sprint.id" :value="sprint.id">{{ sprint.name }}{{ sprint.etat === 'EN_COURS' ? ' · En cours' : '' }}</option>
        </select>
      </label>
      <label class="filter-field">
        <span>Priorité</span>
        <select v-model="priority" class="form-control" @change="load">
          <option value="">Toutes les priorités</option>
          <option value="BASSE">Basse</option>
          <option value="NORMALE">Normale</option>
          <option value="HAUTE">Haute</option>
          <option value="CRITIQUE">Critique</option>
        </select>
      </label>
      <label v-if="canManage" class="filter-field">
        <span>Responsable</span>
        <select v-model="assigneeId" class="form-control" @change="load">
          <option value="">Toute l’équipe</option>
          <option v-for="member in members" :key="member.id" :value="member.id">{{ member.name }}</option>
        </select>
      </label>
    </div>

    <div v-if="!tasks.length" class="task-board-empty">
      <span class="empty-illustration"><span>✓</span><i></i></span>
      <div>
        <strong>Aucune tâche dans cette vue</strong>
        <p>Essayez d’élargir les filtres ou créez des tâches depuis un projet.</p>
      </div>
    </div>

    <div v-else class="kanban-board team-kanban">
      <section
        v-for="column in boardColumns"
        :key="column.state"
        class="kanban-column"
        :class="column.tone"
        @dragover.prevent
        @drop.prevent="dropTask($event, column.state)"
      >
        <header class="kanban-column-heading">
          <div><i></i><h3>{{ column.title }}</h3></div>
          <span>{{ columnTasks(column.state).length }}</span>
        </header>
        <div v-if="columnTasks(column.state).length" class="kanban-task-list">
          <article
            v-for="task in columnTasks(column.state)"
            :key="task.id"
            class="kanban-task-card"
            :draggable="canUpdateTask(task)"
            @dragstart="startDrag($event, task)"
          >
            <div class="kanban-task-meta">
              <span class="priority-badge" :class="priorityClass(task.priorite)">{{ priorityLabel(task.priorite) }}</span>
              <span v-if="task.sprint" class="kanban-task-sprint">{{ task.sprint.name }}</span>
            </div>
            <h4>{{ task.name }}</h4>
            <p v-if="task.description">{{ task.description }}</p>
            <div class="kanban-task-project">
              <router-link :to="`/projects/${task.phase.projet.id}`">{{ task.phase.projet.name }}</router-link>
              <span>{{ task.phase.name }}</span>
            </div>
            <div class="kanban-task-footer">
              <span class="kanban-assignee"><i>{{ task.assigneA?.name?.slice(0, 1) || '—' }}</i>{{ task.assigneA?.name || 'Non affectée' }}</span>
              <span>{{ task.charge }} j</span>
            </div>
            <label v-if="canUpdateTask(task)" class="kanban-state-control">
              <span>État</span>
              <select :value="task.etat" class="form-control" @change="changeStateFromEvent(task, $event)">
                <option v-for="state in taskStates" :key="state.value" :value="state.value" :disabled="state.value === 'TERMINE' && task.etat !== 'EN_COURS'">{{ state.label }}</option>
              </select>
            </label>
            <span v-else class="kanban-readonly-state">{{ statusLabel(task.etat) }}</span>
          </article>
        </div>
        <div v-else class="kanban-column-empty">Aucune tâche</div>
      </section>
    </div>
  </section>
</template>

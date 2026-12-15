<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api'
import { useAuthStore } from '../stores/auth'

type TaskStatus = 'A_FAIRE' | 'EN_COURS' | 'TERMINE' | 'BLOQUEE'
type SprintStatus = 'PLANIFIE' | 'EN_COURS' | 'TERMINE'
type Member = { id: string; name: string }
type Sprint = {
  id: string
  name: string
  goal: string
  startsAt: string
  endsAt: string
  etat: SprintStatus
  _count?: { taches: number }
}
type ProjectTask = {
  id: string
  name: string
  description: string
  charge: number
  etat: TaskStatus
  priorite: string
  assigneAId: string | null
  assigneA?: Member | null
  sprintId: string | null
  sprint?: Sprint | null
}
type Deliverable = {
  id: string
  name: string
  format: string
  size: number
}
type ProjectPhase = {
  id: string
  name: string
  type: 'IDEE' | 'CONCEPTION' | 'REALISATION'
  ordre: number
  etat: 'A_FAIRE' | 'EN_COURS' | 'TERMINE'
  taches: ProjectTask[]
  livrables: Deliverable[]
  idee?: { problematique: string; objectifs: string } | null
  conception?: { architecture: string } | null
  realisation?: { versionCible: string } | null
}
type ProjectDetails = {
  id: string
  name: string
  description: string
  archived: boolean
  responsable: Member
  sprints: Sprint[]
  phases: ProjectPhase[]
}

const route = useRoute()
const auth = useAuthStore()
const project = ref<ProjectDetails | null>(null)
const dashboard = ref<{ progress: number } | null>(null)
const members = ref<Member[]>([])
const error = ref('')
const taskPhase = ref<ProjectPhase | null>(null)
const task = ref({ name: '', description: '', charge: 1, priorite: 'NORMALE', assigneAId: '', sprintId: '' })
const sprintForm = ref(initialSprintForm())
const showSprintModal = ref(false)
const selectedSprintId = ref('all')
const draggedTaskId = ref('')
const phaseEdit = ref<ProjectPhase | null>(null)
const phaseForm = ref<Record<string, string>>({})
const canManage = computed(() => ['ADMIN', 'CHEF_PROJET'].includes(auth.user?.role))
const allTasks = computed(() => project.value?.phases.flatMap(phase => phase.taches) || [])
const realizationPhase = computed(() => project.value?.phases.find(phase => phase.type === 'REALISATION') || null)
const realizationTasks = computed(() => realizationPhase.value?.taches || [])
const visibleRealizationTasks = computed(() => {
  if (selectedSprintId.value === 'all') return realizationTasks.value
  if (selectedSprintId.value === 'backlog') return realizationTasks.value.filter(item => !item.sprintId)
  return realizationTasks.value.filter(item => item.sprintId === selectedSprintId.value)
})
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
const totalDone = computed(() => allTasks.value.filter(item => item.etat === 'TERMINE').length)
const blockedTasks = computed(() => allTasks.value.filter(item => item.etat === 'BLOQUEE').length)
const currentSprints = computed(() => project.value?.sprints.filter(sprint => sprint.etat === 'EN_COURS').length || 0)

function initialSprintForm() {
  const start = new Date()
  const end = new Date()
  end.setDate(end.getDate() + 14)
  const toInputDate = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
  return { name: '', goal: '', startsAt: toInputDate(start), endsAt: toInputDate(end) }
}

function errorMessage(error: unknown, fallback: string) {
  const response = (error as { response?: { data?: { message?: string; details?: string[] } } }).response?.data
  return response?.details?.join(' ') || response?.message || fallback
}

async function load() {
  error.value = ''
  try {
    const projectId = String(route.params.id)
    const [projectResponse, dashboardResponse, membersResponse] = await Promise.all([
      api.get(`/projets/${projectId}`),
      api.get(`/projets/${projectId}/dashboard`),
      api.get('/membres'),
    ])
    project.value = projectResponse.data
    dashboard.value = dashboardResponse.data
    members.value = membersResponse.data
  } catch (e: unknown) {
    error.value = errorMessage(e, 'Impossible de charger le projet.')
  }
}

function openTask(phase: ProjectPhase) {
  taskPhase.value = phase
  const selectedSprint = selectedSprintId.value !== 'all' && selectedSprintId.value !== 'backlog'
    ? selectedSprintId.value
    : project.value?.sprints.find(sprint => sprint.etat === 'EN_COURS')?.id || ''
  task.value = {
    name: '',
    description: '',
    charge: 1,
    priorite: 'NORMALE',
    assigneAId: '',
    sprintId: phase.type === 'REALISATION' ? selectedSprint : '',
  }
}

async function createTask() {
  if (!taskPhase.value) return
  try {
    await api.post(`/phases/${taskPhase.value.id}/taches`, {
      ...task.value,
      charge: Number(task.value.charge),
      assigneAId: task.value.assigneAId || null,
      sprintId: task.value.sprintId || null,
    })
    taskPhase.value = null
    await load()
  } catch (e: unknown) {
    error.value = errorMessage(e, 'Création de tâche impossible.')
  }
}

async function changeTaskState(item: ProjectTask, state: TaskStatus) {
  if (state === item.etat) return
  try {
    await api.patch(`/taches/${item.id}`, { etat: state })
    await load()
  } catch (e: unknown) {
    error.value = errorMessage(e, 'Modification de la tâche refusée.')
  }
}

async function changeTaskSprint(item: ProjectTask, event: Event) {
  const sprintId = (event.target as HTMLSelectElement).value || null
  if (sprintId === item.sprintId) return
  try {
    await api.patch(`/taches/${item.id}`, { sprintId })
    await load()
  } catch (e: unknown) {
    error.value = errorMessage(e, 'Réaffectation au sprint impossible.')
  }
}

function canUpdateTask(item: ProjectTask) {
  return canManage.value || item.assigneAId === auth.user?.id
}

function startDrag(event: DragEvent, item: ProjectTask) {
  if (!canUpdateTask(item)) return
  draggedTaskId.value = item.id
  event.dataTransfer?.setData('text/plain', item.id)
}

async function dropTask(event: DragEvent, state: TaskStatus) {
  const taskId = event.dataTransfer?.getData('text/plain') || draggedTaskId.value
  const item = visibleRealizationTasks.value.find(candidate => candidate.id === taskId)
  draggedTaskId.value = ''
  if (item && canUpdateTask(item)) await changeTaskState(item, state)
}

function columnTasks(state: TaskStatus) {
  return visibleRealizationTasks.value.filter(item => item.etat === state)
}

async function createSprint() {
  if (!project.value) return
  try {
    const { data } = await api.post(`/projets/${project.value.id}/sprints`, sprintForm.value)
    selectedSprintId.value = data.id
    showSprintModal.value = false
    sprintForm.value = initialSprintForm()
    await load()
  } catch (e: unknown) {
    error.value = errorMessage(e, 'Création du sprint impossible.')
  }
}

async function changeSprintState(sprint: Sprint) {
  const etat: SprintStatus = sprint.etat === 'PLANIFIE' ? 'EN_COURS' : 'TERMINE'
  try {
    await api.patch(`/sprints/${sprint.id}`, { etat })
    await load()
  } catch (e: unknown) {
    error.value = errorMessage(e, 'Modification du sprint impossible.')
  }
}

function sprintProgress(sprint: Sprint) {
  const tasks = realizationTasks.value.filter(item => item.sprintId === sprint.id)
  return tasks.length ? Math.round(tasks.filter(item => item.etat === 'TERMINE').length / tasks.length * 100) : 0
}

function sprintTaskCount(sprint: Sprint) {
  return realizationTasks.value.filter(item => item.sprintId === sprint.id).length
}

function sprintStatusLabel(status: SprintStatus) {
  return status === 'EN_COURS' ? 'En cours' : status === 'TERMINE' ? 'Terminé' : 'Planifié'
}

function sprintDates(sprint: Sprint) {
  const date = (value: string) => new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', timeZone: 'UTC' })
  return `${date(sprint.startsAt)} – ${date(sprint.endsAt)}`
}

function dateAfter(value: string) {
  const date = new Date(`${value}T00:00:00`)
  date.setDate(date.getDate() + 1)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

async function validate(phase: ProjectPhase) {
  if (!project.value || !confirm(`Valider la phase ${phase.name} ?`)) return
  try {
    await api.post(`/projets/${project.value.id}/phases/${phase.id}/validation`)
    await load()
  } catch (e: unknown) {
    error.value = errorMessage(e, 'Validation de la phase refusée.')
  }
}

function editPhase(phase: ProjectPhase) {
  phaseEdit.value = phase
  phaseForm.value = phase.type === 'IDEE'
    ? { problematique: phase.idee?.problematique || '', objectifs: phase.idee?.objectifs || '' }
    : phase.type === 'CONCEPTION'
      ? { architecture: phase.conception?.architecture || '' }
      : { versionCible: phase.realisation?.versionCible || '' }
}

async function savePhase() {
  if (!phaseEdit.value) return
  try {
    await api.patch(`/phases/${phaseEdit.value.id}`, phaseForm.value)
    phaseEdit.value = null
    await load()
  } catch (e: unknown) {
    error.value = errorMessage(e, 'Enregistrement impossible.')
  }
}

async function report() {
  if (!project.value) return
  try {
    const response = await api.get(`/projets/${project.value.id}/rapport`, { responseType: 'blob' })
    const url = URL.createObjectURL(response.data)
    const link = document.createElement('a')
    link.href = url
    link.download = 'rapport-processlab.pdf'
    link.click()
    URL.revokeObjectURL(url)
  } catch (e: unknown) {
    error.value = errorMessage(e, 'Export du rapport impossible.')
  }
}

function phaseProgress(phase: ProjectPhase) {
  return phase.taches.length
    ? Math.round(phase.taches.filter(item => item.etat === 'TERMINE').length / phase.taches.length * 100)
    : 0
}

function phaseStatus(state: string) {
  return state === 'TERMINE' ? 'Terminée' : state === 'EN_COURS' ? 'En cours' : 'À venir'
}

function taskStatus(state: TaskStatus) {
  return state === 'A_FAIRE' ? 'À faire' : state === 'EN_COURS' ? 'En cours' : state === 'TERMINE' ? 'Terminée' : 'Bloquée'
}

function priorityClass(priority: string) {
  return priority === 'CRITIQUE' ? 'critical' : priority === 'HAUTE' ? 'high' : priority === 'BASSE' ? 'low' : 'normal'
}

function priorityLabel(priority: string) {
  return priority.charAt(0) + priority.slice(1).toLowerCase()
}

watch(() => route.params.id, () => {
  selectedSprintId.value = 'all'
  void load()
}, { immediate: true })
</script>

<template>
  <div v-if="error" class="alert" role="alert">
    <span>{{ error }}</span>
    <button class="alert-close" aria-label="Fermer le message" @click="error = ''">×</button>
  </div>

  <div v-if="project">
    <div class="page-heading project-page-heading">
      <div>
        <router-link to="/" class="back-link"><span aria-hidden="true">←</span> Tous les projets</router-link>
        <span class="eyebrow accent project-eyebrow">ESPACE PROJET <span class="breadcrumb-separator">/</span> SUIVI</span>
        <h1>{{ project.name }}</h1>
        <p>{{ project.description || 'Suivez le projet, de la conception à la livraison.' }}</p>
        <span class="project-owner">Responsable : <strong>{{ project.responsable.name }}</strong></span>
      </div>
      <button v-if="canManage" class="btn btn-light" @click="report"><span aria-hidden="true">↓</span> Exporter le rapport</button>
    </div>

    <section class="project-kpi-grid" aria-label="Indicateurs du projet">
      <article class="project-kpi-card">
        <span class="project-kpi-icon lime">↗</span>
        <div><small>Progression globale</small><strong>{{ Math.round(dashboard?.progress || 0) }}<span>%</span></strong></div>
        <div class="progress"><i :style="{ width: `${dashboard?.progress || 0}%` }"></i></div>
      </article>
      <article class="project-kpi-card">
        <span class="project-kpi-icon pink">✓</span>
        <div><small>Tâches terminées</small><strong>{{ totalDone }}<span> / {{ allTasks.length }}</span></strong></div>
        <small>Sur toutes les phases</small>
      </article>
      <article class="project-kpi-card">
        <span class="project-kpi-icon lime">◷</span>
        <div><small>Sprints actifs</small><strong>{{ currentSprints }}</strong></div>
        <small>{{ project.sprints.length }} sprint(s) planifié(s) au total</small>
      </article>
      <article class="project-kpi-card">
        <span class="project-kpi-icon red">!</span>
        <div><small>Tâches bloquées</small><strong>{{ blockedTasks }}</strong></div>
        <small>À débloquer par l’équipe</small>
      </article>
    </section>

    <section class="card lifecycle-card">
      <div class="section-heading lifecycle-heading">
        <div>
          <span class="panel-kicker">DU BESOIN À LA LIVRAISON</span>
          <h2>Cycle de vie du projet</h2>
          <p>Les phases cadrent le projet ; les sprints organisent sa réalisation.</p>
        </div>
        <span class="section-count">3 étapes</span>
      </div>
      <div class="phase-row">
        <article v-for="phase in project.phases" :key="phase.id" class="phase-box">
          <div class="phase-box-heading">
            <div class="phase-index">{{ String(phase.ordre).padStart(2, '0') }}</div>
            <span class="pill" :class="{ active: phase.etat === 'EN_COURS', done: phase.etat === 'TERMINE', waiting: phase.etat === 'A_FAIRE' }">
              {{ phaseStatus(phase.etat) }}
            </span>
          </div>
          <h4>{{ phase.name }}</h4>
          <small>{{ phase.taches.filter((item: ProjectTask) => item.etat === 'TERMINE').length }} / {{ phase.taches.length }} tâches · {{ phase.livrables.length }} livrable(s)</small>
          <div class="progress"><i :style="{ width: `${phaseProgress(phase)}%` }"></i></div>
          <div v-if="canManage" class="phase-actions">
            <button class="btn btn-light" @click="editPhase(phase)">Modifier</button>
            <button v-if="phase.etat === 'EN_COURS'" class="btn btn-primary" @click="validate(phase)">Valider</button>
          </div>
        </article>
      </div>
    </section>

    <section class="card sprint-workspace">
      <div class="section-heading sprint-workspace-heading">
        <div>
          <span class="panel-kicker">PHASE RÉALISATION</span>
          <h2>Sprints & tableau Kanban</h2>
          <p>Planifiez une itération, affectez les tâches et suivez leur avancement.</p>
        </div>
        <div v-if="canManage && !project.archived" class="sprint-workspace-actions">
          <button class="btn btn-light" @click="realizationPhase && openTask(realizationPhase)"><span aria-hidden="true">＋</span> Nouvelle tâche</button>
          <button class="btn btn-primary" @click="showSprintModal = true"><span aria-hidden="true">＋</span> Nouveau sprint</button>
        </div>
      </div>

      <div class="sprint-toolbar">
        <label class="filter-field">
          <span>Afficher</span>
          <select v-model="selectedSprintId" class="form-control">
            <option value="all">Tous les sprints et le backlog</option>
            <option value="backlog">Backlog — sans sprint</option>
            <option v-for="sprint in project.sprints" :key="sprint.id" :value="sprint.id">{{ sprint.name }}</option>
          </select>
        </label>
        <span class="sprint-work-count">{{ visibleRealizationTasks.length }} tâche(s)</span>
      </div>

      <div v-if="project.sprints.length" class="sprint-card-grid">
        <article v-for="sprint in project.sprints" :key="sprint.id" class="sprint-card" :class="{ selected: selectedSprintId === sprint.id }">
          <button class="sprint-card-select" @click="selectedSprintId = sprint.id">
            <span class="sprint-card-top">
              <span class="sprint-state" :class="sprint.etat.toLowerCase()">{{ sprintStatusLabel(sprint.etat) }}</span>
              <span class="sprint-dates">{{ sprintDates(sprint) }}</span>
            </span>
            <strong>{{ sprint.name }}</strong>
            <small>{{ sprint.goal || 'Aucun objectif précisé.' }}</small>
            <span class="sprint-progress-label"><span>{{ sprintTaskCount(sprint) }} tâche(s)</span><b>{{ sprintProgress(sprint) }}%</b></span>
            <span class="progress"><i :style="{ width: `${sprintProgress(sprint)}%` }"></i></span>
          </button>
          <button
            v-if="canManage && sprint.etat !== 'TERMINE' && !project.archived"
            class="sprint-state-action"
            :disabled="sprint.etat === 'EN_COURS' && sprintTaskCount(sprint) > 0 && sprintProgress(sprint) < 100"
            :title="sprint.etat === 'EN_COURS' && sprintProgress(sprint) < 100 ? 'Terminez ou réaffectez les tâches avant de clôturer.' : ''"
            @click="changeSprintState(sprint)"
          >
            {{ sprint.etat === 'PLANIFIE' ? 'Démarrer le sprint' : 'Clôturer le sprint' }}
          </button>
        </article>
      </div>
      <div v-else class="sprint-empty">
        <span class="empty-illustration"><span>＋</span><i></i></span>
        <div>
          <strong>Aucun sprint pour le moment</strong>
          <p>Créez une première itération pour organiser le travail de réalisation.</p>
        </div>
        <button v-if="canManage && !project.archived" class="btn btn-light" @click="showSprintModal = true">Planifier un sprint</button>
      </div>

      <div class="kanban-board project-kanban">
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
              v-for="item in columnTasks(column.state)"
              :key="item.id"
              class="kanban-task-card"
              :draggable="canUpdateTask(item)"
              @dragstart="startDrag($event, item)"
            >
              <div class="kanban-task-meta">
                <span class="priority-badge" :class="priorityClass(item.priorite)">{{ priorityLabel(item.priorite) }}</span>
                <span v-if="item.sprint" class="kanban-task-sprint">{{ item.sprint.name }}</span>
              </div>
              <h4>{{ item.name }}</h4>
              <p v-if="item.description">{{ item.description }}</p>
              <div class="kanban-task-footer">
                <span class="kanban-assignee"><i>{{ item.assigneA?.name?.slice(0, 1) || '—' }}</i>{{ item.assigneA?.name || 'Non affectée' }}</span>
                <span>{{ item.charge }} j</span>
              </div>
              <label v-if="canManage && !project.archived" class="kanban-state-control">
                <span>Sprint</span>
                <select :value="item.sprintId || ''" class="form-control" @change="changeTaskSprint(item, $event)">
                  <option value="">Backlog — sans sprint</option>
                  <option v-for="sprint in project.sprints.filter(option => option.etat !== 'TERMINE')" :key="sprint.id" :value="sprint.id">{{ sprint.name }}</option>
                </select>
              </label>
              <label v-if="canUpdateTask(item)" class="kanban-state-control">
                <span>Déplacer vers</span>
                <select :value="item.etat" class="form-control" :disabled="project.archived" @change="changeTaskState(item, ($event.target as HTMLSelectElement).value as TaskStatus)">
                  <option v-for="state in taskStates" :key="state.value" :value="state.value" :disabled="state.value === 'TERMINE' && item.etat !== 'EN_COURS'">{{ state.label }}</option>
                </select>
              </label>
            </article>
          </div>
          <div v-else class="kanban-column-empty">Aucune tâche</div>
        </section>
      </div>
      <p v-if="!realizationTasks.length" class="kanban-help">
        <span v-if="canManage">Utilisez « Nouvelle tâche » pour commencer à alimenter le backlog de réalisation.</span>
        <span v-else>Les tâches de réalisation apparaîtront ici dès qu’elles vous seront accessibles.</span>
      </p>
    </section>

  </div>

  <div v-if="showSprintModal" class="modal-backdrop" @click.self="showSprintModal = false">
    <form class="modal" role="dialog" aria-modal="true" aria-labelledby="create-sprint-title" @submit.prevent="createSprint">
      <h2 id="create-sprint-title">Planifier un sprint</h2>
      <p>Définissez une période et un objectif clair pour l’itération.</p>
      <label class="form-label" for="sprint-name">Nom du sprint</label>
      <input id="sprint-name" v-model="sprintForm.name" class="form-control" placeholder="Ex. Sprint 1 — socle fonctionnel" required minlength="2">
      <label class="form-label" for="sprint-goal">Objectif</label>
      <textarea id="sprint-goal" v-model="sprintForm.goal" class="form-control" rows="2" placeholder="Quel résultat concret doit être livré ?"></textarea>
      <div class="sprint-date-fields">
        <label><span class="form-label">Début</span><input v-model="sprintForm.startsAt" type="date" class="form-control" required></label>
        <label><span class="form-label">Fin</span><input v-model="sprintForm.endsAt" type="date" class="form-control" :min="dateAfter(sprintForm.startsAt)" required></label>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-light" @click="showSprintModal = false">Annuler</button>
        <button class="btn btn-primary">Créer le sprint</button>
      </div>
    </form>
  </div>

  <div v-if="taskPhase" class="modal-backdrop" @click.self="taskPhase = null">
    <form class="modal" role="dialog" aria-modal="true" aria-labelledby="create-task-title" @submit.prevent="createTask">
      <h2 id="create-task-title">Nouvelle tâche</h2>
      <p>Phase : {{ taskPhase.name }}</p>
      <label class="form-label" for="task-name">Nom</label>
      <input id="task-name" v-model="task.name" class="form-control" required minlength="2">
      <label class="form-label" for="task-description">Description</label>
      <textarea id="task-description" v-model="task.description" class="form-control" rows="3"></textarea>
      <label class="form-label" for="task-charge">Charge estimée (jours)</label>
      <input id="task-charge" v-model.number="task.charge" type="number" min=".1" step=".1" class="form-control" required>
      <label class="form-label" for="task-priority">Priorité</label>
      <select id="task-priority" v-model="task.priorite" class="form-control">
        <option value="NORMALE">Normale</option><option value="BASSE">Basse</option><option value="HAUTE">Haute</option><option value="CRITIQUE">Critique</option>
      </select>
      <label class="form-label" for="task-assignee">Responsable</label>
      <select id="task-assignee" v-model="task.assigneAId" class="form-control">
        <option value="">Non affectée</option>
        <option v-for="member in members" :key="member.id" :value="member.id">{{ member.name }}</option>
      </select>
      <template v-if="taskPhase.type === 'REALISATION'">
        <label class="form-label" for="task-sprint">Sprint</label>
        <select id="task-sprint" v-model="task.sprintId" class="form-control">
          <option value="">Backlog — sans sprint</option>
          <option v-for="sprint in project?.sprints.filter(item => item.etat !== 'TERMINE')" :key="sprint.id" :value="sprint.id">{{ sprint.name }}</option>
        </select>
      </template>
      <div class="modal-actions">
        <button type="button" class="btn btn-light" @click="taskPhase = null">Annuler</button>
        <button class="btn btn-primary">Créer la tâche</button>
      </div>
    </form>
  </div>

  <div v-if="phaseEdit" class="modal-backdrop" @click.self="phaseEdit = null">
    <form class="modal" role="dialog" aria-modal="true" aria-labelledby="edit-phase-title" @submit.prevent="savePhase">
      <h2 id="edit-phase-title">Informations de la phase</h2>
      <p>{{ phaseEdit.name }}</p>
      <template v-if="phaseEdit.type === 'IDEE'">
        <label class="form-label" for="phase-problem">Problématique</label>
        <textarea id="phase-problem" v-model="phaseForm.problematique" class="form-control" rows="3"></textarea>
        <label class="form-label" for="phase-goals">Objectifs</label>
        <textarea id="phase-goals" v-model="phaseForm.objectifs" class="form-control" rows="3"></textarea>
      </template>
      <template v-else-if="phaseEdit.type === 'CONCEPTION'">
        <label class="form-label" for="phase-architecture">Architecture et approche</label>
        <textarea id="phase-architecture" v-model="phaseForm.architecture" class="form-control" rows="5"></textarea>
      </template>
      <template v-else>
        <label class="form-label" for="phase-version">Version cible</label>
        <input id="phase-version" v-model="phaseForm.versionCible" class="form-control">
      </template>
      <div class="modal-actions">
        <button type="button" class="btn btn-light" @click="phaseEdit = null">Annuler</button>
        <button class="btn btn-primary">Enregistrer</button>
      </div>
    </form>
  </div>
</template>

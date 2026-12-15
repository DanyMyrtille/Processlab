<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { api } from '../api'
import { useAuthStore } from '../stores/auth'

const projects = ref<any[]>([])
const error = ref('')
const show = ref(false)
const members = ref<any[]>([])
const form = ref({ name: '', description: '', responsableId: '' })
const auth = useAuthStore()
const canCreateProject = computed(() => ['ADMIN', 'CHEF_PROJET'].includes(auth.user?.role))
const firstName = computed(() => auth.user?.name?.trim().split(/\s+/)[0] || 'utilisateur')
const totalTasks = computed(() =>
  projects.value.reduce((count, project) =>
    count + project.phases.reduce((sum: number, phase: any) => sum + phase.taches.length, 0), 0),
)
const allTasks = computed(() =>
  projects.value.flatMap((project: any) => project.phases.flatMap((phase: any) => phase.taches)),
)
const doneTasks = computed(() =>
  projects.value.reduce((count, project) =>
    count + project.phases.reduce((sum: number, phase: any) =>
      sum + phase.taches.filter((task: any) => task.etat === 'TERMINE').length, 0), 0),
)
const inProgressTasks = computed(() => allTasks.value.filter((task: any) => task.etat === 'EN_COURS').length)
const blockedTasks = computed(() => allTasks.value.filter((task: any) => task.etat === 'BLOQUEE').length)
const activeProjects = computed(() => projects.value.filter(project => !project.archived).length)
const activeSprints = computed(() => projects.value.reduce((count: number, project: any) =>
  count + (project.sprints || []).filter((sprint: any) => sprint.etat === 'EN_COURS').length, 0))
const completion = computed(() => totalTasks.value ? Math.round(doneTasks.value / totalTasks.value * 100) : 0)
const lifecycle = [
  { index: '01', name: 'Idée', description: 'Clarifier le besoin et les objectifs' },
  { index: '02', name: 'Conception', description: 'Définir l’approche et l’architecture' },
  { index: '03', name: 'Réalisation', description: 'Construire et livrer le projet' },
]

async function load() {
  try {
    const { data } = await api.get('/projets')
    projects.value = data
  } catch (e: any) {
    error.value = e.response?.data?.message || 'Chargement impossible.'
  }
}

async function create() {
  try {
    await api.post('/projets', {
      ...form.value,
      responsableId: form.value.responsableId || undefined,
    })
    show.value = false
    form.value = { name: '', description: '', responsableId: '' }
    await load()
  } catch (e: any) {
    error.value = e.response?.data?.message || 'Création impossible.'
  }
}

function projectProgress(project: any) {
  const projectTasks = project.phases.reduce((sum: number, phase: any) => sum + phase.taches.length, 0)
  const completed = project.phases.reduce((sum: number, phase: any) =>
    sum + phase.taches.filter((task: any) => task.etat === 'TERMINE').length, 0)
  return projectTasks ? Math.round(completed / projectTasks * 100) : 0
}

onMounted(async () => {
  await load()
  if (['ADMIN', 'CHEF_PROJET'].includes(auth.user?.role)) {
    try {
      members.value = (await api.get('/membres')).data
    } catch (e: any) {
      error.value = e.response?.data?.message || 'Impossible de charger la liste des responsables.'
    }
  }
})
</script>

<template>
  <div v-if="error" class="alert" role="alert">
    <span>{{ error }}</span>
    <button class="alert-close" aria-label="Fermer le message" @click="error = ''">×</button>
  </div>

  <section class="dashboard-cover">
    <div class="cover-copy">
      <span class="cover-kicker"><span class="cover-kicker-dot"></span> VOTRE ESPACE DE PILOTAGE</span>
      <h1>Bonjour {{ firstName }}<span class="cover-period">.</span><br><span class="cover-title-soft">Faisons avancer vos projets.</span></h1>
      <p>Gardez le cap sur les étapes, les équipes et les livrables. Tout votre processus projet, au même endroit.</p>
      <div class="cover-actions">
        <button v-if="canCreateProject" class="btn btn-primary" @click="show = true">
          Créer un projet <span aria-hidden="true">↗</span>
        </button>
        <router-link v-else to="/tasks" class="btn btn-primary">Voir mes tâches <span aria-hidden="true">↗</span></router-link>
        <span class="cover-caption">De l’idée à la réalisation</span>
      </div>
    </div>

    <div class="cover-visual" aria-label="Synthèse de l’avancement des projets">
      <div class="cover-orbit cover-orbit-one"></div>
      <div class="cover-orbit cover-orbit-two"></div>
      <div class="cover-product-card">
        <div class="cover-product-top">
          <div>
            <span class="cover-product-label">VUE D’ENSEMBLE</span>
            <strong>Votre activité</strong>
          </div>
          <span class="cover-live"><i></i> Synthèse</span>
        </div>
        <div class="cover-progress-row">
          <div class="cover-ring" :style="{ '--progress': `${completion}%` }">
            <div class="cover-ring-inner">
              <strong>{{ completion }}<small>%</small></strong>
              <span>terminé</span>
            </div>
          </div>
          <div class="cover-progress-copy">
            <b>{{ doneTasks }} <span>/ {{ totalTasks }}</span></b>
            <small>tâches finalisées</small>
            <div class="cover-mini-progress"><i :style="{ width: `${completion}%` }"></i></div>
          </div>
        </div>
        <div class="cover-product-footer">
          <span><i class="cover-dot pink"></i>{{ activeProjects }} projet(s) actif(s)</span>
          <span><i class="cover-dot lime"></i>{{ projects.length }} au total</span>
        </div>
      </div>
      <div class="cover-float-card"><span class="cover-float-icon">✳</span><span><b>Avancez étape par étape</b><small>Idée · Conception · Réalisation</small></span></div>
    </div>
  </section>

  <section class="dashboard-metrics" aria-label="Indicateurs">
    <article class="metric-card metric-pink">
      <div class="metric-icon">▱</div>
      <div><span>Projets accessibles</span><strong>{{ projects.length }}</strong><small>Dans votre espace</small></div>
      <div class="metric-decoration"></div>
    </article>
    <article class="metric-card metric-lime">
      <div class="metric-icon">↗</div>
      <div><span>Sprints en cours</span><strong>{{ activeSprints }}</strong><small>Itérations actives</small></div>
      <div class="metric-decoration"></div>
    </article>
    <article class="metric-card metric-white">
      <div class="metric-icon">☷</div>
      <div><span>Tâches en cours</span><strong>{{ inProgressTasks }}</strong><small>À suivre dans le Kanban</small></div>
      <div class="metric-decoration"></div>
    </article>
    <article class="metric-card metric-white">
      <div class="metric-icon">!</div>
      <div><span>Tâches bloquées</span><strong>{{ blockedTasks }}</strong><small>À débloquer par l’équipe</small></div>
      <div class="metric-decoration"></div>
    </article>
  </section>

  <div class="dashboard-content-grid">
    <section class="dashboard-panel projects-panel">
      <div class="dashboard-panel-heading">
        <div>
          <span class="panel-kicker">SUIVI DU TRAVAIL</span>
          <h2>Vos projets</h2>
          <p>Retrouvez les projets et leur avancement en un regard.</p>
        </div>
        <span class="panel-count">{{ projects.length }} projet(s)</span>
      </div>

      <div v-if="!projects.length" class="dashboard-empty">
        <div class="empty-illustration"><span>＋</span><i></i></div>
        <div>
          <h3>Aucun projet pour le moment</h3>
          <p>Créez un premier projet pour structurer vos idées et suivre chaque étape jusqu’à la livraison.</p>
          <button v-if="canCreateProject" class="btn btn-light" @click="show = true">Créer mon premier projet <span aria-hidden="true">→</span></button>
        </div>
      </div>

      <div v-else class="project-list">
        <router-link v-for="project in projects" :key="project.id" :to="`/projects/${project.id}`" class="project-list-row">
          <div class="project-list-mark">{{ project.name?.slice(0, 1)?.toUpperCase() || 'P' }}</div>
          <div class="project-list-main">
            <div class="project-list-title">
              <strong>{{ project.name }}</strong>
              <span class="pill" :class="{ block: project.archived, active: !project.archived }">{{ project.archived ? 'Archivé' : 'Actif' }}</span>
            </div>
            <span class="project-list-owner">Responsable : {{ project.responsable?.name || 'Non défini' }}</span>
          </div>
          <div class="project-list-progress">
            <div class="project-list-progress-label"><span>Progression</span><b>{{ projectProgress(project) }}%</b></div>
            <div class="progress"><i :style="{ width: `${projectProgress(project)}%` }"></i></div>
          </div>
          <span class="project-list-arrow" aria-hidden="true">↗</span>
        </router-link>
      </div>
    </section>

    <aside class="dashboard-side-column">
      <section class="dashboard-panel lifecycle-panel">
        <div class="dashboard-panel-heading compact">
          <div>
            <span class="panel-kicker">MÉTHODE PROCESSLAB</span>
            <h2>Un cycle, trois étapes</h2>
          </div>
          <span class="lifecycle-stamp">3</span>
        </div>
        <div class="lifecycle-list">
          <div v-for="step in lifecycle" :key="step.index" class="lifecycle-item">
            <span class="lifecycle-number">{{ step.index }}</span>
            <div><strong>{{ step.name }}</strong><small>{{ step.description }}</small></div>
          </div>
        </div>
      </section>

      <section class="dashboard-note">
        <div class="note-spark">✳</div>
        <div>
          <strong>Une vision claire, du début à la fin.</strong>
          <p>Centralisez les tâches et les livrables pour faire avancer chaque projet sereinement.</p>
        </div>
      </section>
    </aside>
  </div>

  <div v-if="show" class="modal-backdrop" @click.self="show = false">
    <form class="modal" role="dialog" aria-modal="true" aria-labelledby="create-project-title" @submit.prevent="create">
      <h2 id="create-project-title">Créer un projet</h2>
      <p>Les phases Idée, Conception et Réalisation seront créées automatiquement.</p>
      <label class="form-label" for="project-name">Nom du projet</label>
      <input id="project-name" v-model="form.name" class="form-control" required minlength="2">
      <label class="form-label" for="project-description">Description</label>
      <textarea id="project-description" v-model="form.description" class="form-control" rows="3"></textarea>
      <label class="form-label" for="project-manager">Responsable</label>
      <select id="project-manager" v-model="form.responsableId" class="form-control">
        <option value="">Moi-même</option>
        <option v-for="member in members" :key="member.id" :value="member.id">{{ member.name }}</option>
      </select>
      <div class="modal-actions">
        <button type="button" class="btn btn-light" @click="show = false">Annuler</button>
        <button class="btn btn-primary">Créer le projet</button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { api } from '../api'

const users = ref<any[]>([])
const show = ref(false)
const error = ref('')
const form = ref({ name: '', email: '', password: '', role: 'MEMBRE' })
const activeUsers = computed(() => users.value.filter(user => user.active).length)
const inactiveUsers = computed(() => users.value.length - activeUsers.value)

async function load() {
  try {
    users.value = (await api.get('/comptes')).data
  } catch (e: any) {
    error.value = e.response?.data?.message || 'Impossible de charger les utilisateurs.'
  }
}

async function create() {
  try {
    await api.post('/comptes', form.value)
    show.value = false
    form.value = { name: '', email: '', password: '', role: 'MEMBRE' }
    await load()
  } catch (e: any) {
    error.value = e.response?.data?.message || 'Création impossible.'
  }
}

async function toggle(user: any) {
  try {
    await api.patch(`/comptes/${user.id}`, { active: !user.active })
    await load()
  } catch (e: any) {
    error.value = e.response?.data?.message || 'Modification du compte impossible.'
  }
}

function roleLabel(role: string) {
  const labels: Record<string, string> = {
    ADMIN: 'Administrateur',
    CHEF_PROJET: 'Chef de projet',
    MEMBRE: 'Membre',
    COMMANDITAIRE: 'Commanditaire',
  }
  return labels[role] || role
}

onMounted(load)
</script>

<template>
  <div class="page-heading">
    <div>
      <span class="eyebrow accent">ESPACE DE TRAVAIL <span class="breadcrumb-separator">/</span> ADMINISTRATION</span>
      <h1>Utilisateurs</h1>
      <p>Gérez les accès et les rôles de votre organisation.</p>
    </div>
    <button class="btn btn-primary" @click="show = true"><span aria-hidden="true">＋</span> Ajouter un utilisateur</button>
  </div>

  <div v-if="error" class="alert" role="alert">
    <span>{{ error }}</span>
    <button class="alert-close" aria-label="Fermer le message" @click="error = ''">×</button>
  </div>

  <div class="stat-grid user-stat-grid">
    <article class="stat-card">
      <div class="stat-top"><span class="stat-card-label">Comptes utilisateurs</span><span class="stat-icon">♙</span></div>
      <strong>{{ users.length }}</strong>
      <small>Dans votre organisation</small>
    </article>
    <article class="stat-card">
      <div class="stat-top"><span class="stat-card-label">Comptes actifs</span><span class="stat-icon mint">✓</span></div>
      <strong>{{ activeUsers }}</strong>
      <small>Peuvent accéder à la plateforme</small>
    </article>
    <article class="stat-card">
      <div class="stat-top"><span class="stat-card-label">Désactivés</span><span class="stat-icon amber">⏸</span></div>
      <strong>{{ inactiveUsers }}</strong>
      <small>Accès suspendus</small>
    </article>
  </div>

  <section class="card user-list-card">
    <div class="section-heading user-list-heading">
      <div>
        <h2>Membres de l’organisation</h2>
        <p>Les rôles déterminent les actions disponibles dans ProcessLab.</p>
      </div>
      <span class="section-count">{{ users.length }} compte(s)</span>
    </div>

    <div v-if="!users.length" class="empty">Aucun utilisateur à afficher.</div>
    <div v-else class="table-wrap">
      <table>
        <thead>
          <tr><th>UTILISATEUR</th><th>ADRESSE E-MAIL</th><th>RÔLE</th><th>STATUT</th><th>ACTION</th></tr>
        </thead>
        <tbody>
          <tr v-for="user in users" :key="user.id">
            <td>
              <div class="member-cell">
                <div class="avatar">{{ user.name?.slice(0, 1)?.toUpperCase() || 'U' }}</div>
                <b>{{ user.name }}</b>
              </div>
            </td>
            <td>{{ user.email }}</td>
            <td><span class="role-badge">{{ roleLabel(user.role) }}</span></td>
            <td><span class="pill" :class="{ active: user.active, block: !user.active }">{{ user.active ? 'Actif' : 'Désactivé' }}</span></td>
            <td>
              <button class="btn btn-light table-action" @click="toggle(user)">
                {{ user.active ? 'Désactiver' : 'Réactiver' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>

  <div v-if="show" class="modal-backdrop" @click.self="show = false">
    <form class="modal" role="dialog" aria-modal="true" aria-labelledby="create-user-title" @submit.prevent="create">
      <h2 id="create-user-title">Ajouter un utilisateur</h2>
      <p>Un compte sera créé pour accéder à l’espace de travail.</p>
      <label class="form-label" for="user-name">Nom complet</label>
      <input id="user-name" v-model="form.name" class="form-control" autocomplete="name" required>
      <label class="form-label" for="user-email">Adresse e-mail</label>
      <input id="user-email" v-model="form.email" type="email" class="form-control" autocomplete="email" required>
      <label class="form-label" for="user-password">Mot de passe temporaire (10 caractères min.)</label>
      <input id="user-password" v-model="form.password" type="password" minlength="10" class="form-control" autocomplete="new-password" required>
      <label class="form-label" for="user-role">Rôle</label>
      <select id="user-role" v-model="form.role" class="form-control">
        <option value="MEMBRE">Membre</option>
        <option value="CHEF_PROJET">Chef de projet</option>
        <option value="COMMANDITAIRE">Commanditaire</option>
        <option value="ADMIN">Administrateur</option>
      </select>
      <div class="modal-actions">
        <button type="button" class="btn btn-light" @click="show = false">Annuler</button>
        <button class="btn btn-primary">Créer le compte</button>
      </div>
    </form>
  </div>
</template>

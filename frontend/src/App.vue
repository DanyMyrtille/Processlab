<script setup lang="ts">
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from './stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const taskLabel = computed(() => ['ADMIN', 'CHEF_PROJET'].includes(auth.user?.role) ? 'Suivi des tâches' : 'Mes tâches')

const initials = computed(() => auth.user?.name?.slice(0, 1)?.toUpperCase() || 'U')

function logout() {
  auth.logout()
  router.push('/login')
}
</script>

<template>
  <div v-if="route.path === '/login'" class="login-layout">
    <router-view />
  </div>
  <div v-else class="app-shell">
    <aside class="sidebar">
      <router-link to="/" class="brand" aria-label="ProcessLab, accueil">
        <span class="brand-mark">P</span>
        <span class="brand-copy">
          <b>ProcessLab</b>
          <small>Gestion de processus</small>
        </span>
      </router-link>

      <div class="nav-label">ESPACE DE TRAVAIL</div>
      <nav class="main-nav" aria-label="Navigation principale">
        <router-link to="/" class="nav-link" title="Vue d’ensemble">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>
          <span>Vue d’ensemble</span>
        </router-link>
        <router-link to="/tasks" class="nav-link" :title="taskLabel">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12"/><path d="m3.5 6 .8.8L5.8 5M3.5 12l.8.8 1.5-1.6M3.5 18l.8.8 1.5-1.6"/></svg>
          <span>{{ taskLabel }}</span>
        </router-link>
        <router-link v-if="auth.user?.role === 'ADMIN'" to="/users" class="nav-link" title="Utilisateurs">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M3 20v-1.5A4.5 4.5 0 0 1 7.5 14h3a4.5 4.5 0 0 1 4.5 4.5V20M16 4.8a3.5 3.5 0 0 1 0 6.4M17 14h.5a3.5 3.5 0 0 1 3.5 3.5V20"/></svg>
          <span>Utilisateurs</span>
        </router-link>
      </nav>

      <div class="sidebar-bottom">
        <div class="user-mini">
          <div class="avatar">{{ initials }}</div>
          <div class="user-copy">
            <b>{{ auth.user?.name }}</b>
            <small>{{ auth.user?.role?.replace('_', ' ') }}</small>
          </div>
        </div>
        <button class="logout" @click="logout">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg>
          <span>Déconnexion</span>
        </button>
      </div>
    </aside>

    <main class="main-area">
      <section class="page-wrap">
        <router-view />
      </section>
    </main>
  </div>
</template>

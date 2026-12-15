<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const email = ref('admin@processlab.local')
const password = ref('')
const error = ref('')
const loading = ref(false)
const router = useRouter()
const auth = useAuthStore()

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await auth.login(email.value, password.value)
    router.push('/')
  } catch (e: any) {
    error.value = e.response?.data?.message || 'Connexion impossible.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <main class="login-workspace">
      <section class="login-visual" aria-labelledby="cover-title">
        <div class="login-message">
          <span class="login-kicker">PILOTAGE DE PROJETS</span>
          <h1 id="cover-title">Une vision claire.<br><em>Des projets qui avancent.</em></h1>
          <p>Structurez vos étapes, coordonnez vos équipes et suivez chaque livrable dans un espace de travail unique.</p>
        </div>

        <div class="login-journey" aria-label="Les étapes du cycle projet">
          <div class="journey-heading">
            <div>
              <span class="journey-kicker">LE PARCOURS D’UN PROJET</span>
              <strong>De l’idée à la réalisation</strong>
            </div>
            <span class="journey-mark">P.</span>
          </div>
          <div class="journey-steps">
            <div class="journey-step">
              <span class="journey-step-number">01</span>
              <div><strong>Idée</strong><small>Clarifier le besoin</small></div>
            </div>
            <div class="journey-step">
              <span class="journey-step-number">02</span>
              <div><strong>Conception</strong><small>Définir l’approche</small></div>
            </div>
            <div class="journey-step">
              <span class="journey-step-number">03</span>
              <div><strong>Réalisation</strong><small>Construire et livrer</small></div>
            </div>
          </div>
        </div>
      </section>

      <section class="login-panel">
        <div class="login-panel-heading">
          <span class="eyebrow">ESPACE PERSONNEL</span>
          <span class="login-panel-mark" aria-hidden="true">↗</span>
        </div>
        <form class="login-card" @submit.prevent="submit">
          <h2>Ravi de vous revoir</h2>
          <p>Connectez-vous pour retrouver votre espace de travail.</p>

          <div v-if="error" class="alert" role="alert">{{ error }}</div>

          <label class="form-label" for="login-email">Adresse e-mail</label>
          <input
            id="login-email"
            v-model="email"
            type="email"
            class="form-control"
            autocomplete="username"
            placeholder="nom@organisation.com"
            required
          >

          <label class="form-label" for="login-password">Mot de passe</label>
          <input
            id="login-password"
            v-model="password"
            type="password"
            class="form-control"
            autocomplete="current-password"
            placeholder="Votre mot de passe"
            required
          >

          <button class="btn btn-primary login-submit" :disabled="loading">
            {{ loading ? 'Connexion…' : 'Se connecter' }}
            <span aria-hidden="true">→</span>
          </button>
          <small class="login-help">Pour le compte initial, le mot de passe est celui défini dans le fichier .env.</small>
        </form>
      </section>
    </main>

    <footer class="login-footer">
      <span>© ProcessLab</span>
      <span>Un espace unique pour piloter vos projets de bout en bout.</span>
      <span>Idée <i></i> Conception <i></i> Réalisation</span>
    </footer>
  </div>
</template>

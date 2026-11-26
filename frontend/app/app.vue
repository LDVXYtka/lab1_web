<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from '#imports'
import { useAuthStore } from './stores/auth'
import MessageBox from './components/MessageBox.vue'

const { $session } = useNuxtApp()

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const busy = ref(false)
const error = ref('')

useHead({ title: () => (route.meta.title || 'Студенты общежития') + ' | Общежитие' })

async function logout() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await $session.logoutUser()
    await router.replace('/login')
  } catch (failure) {
    error.value = failure.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <NuxtLoadingIndicator color="#46789c" />
  <header>
    <h1>{{ route.meta.title || 'Студенты общежития' }}</h1>
    <nav v-if="auth.user" class="user-panel">
      <NuxtLink to="/" class="button">Студенты</NuxtLink>
      <NuxtLink to="/csv">CSV</NuxtLink>
      <NuxtLink v-if="auth.isAdmin" to="/activity">Журнал</NuxtLink>
      <NuxtLink to="/profile">{{ auth.user.username }} ({{ auth.user.role }})</NuxtLink>
      <button type="button" :disabled="busy" @click="logout">{{ busy ? 'Выход...' : 'Выйти' }}</button>
    </nav>
    <nav v-else class="user-panel">
      <NuxtLink to="/login">Вход</NuxtLink>
      <NuxtLink to="/register">Регистрация</NuxtLink>
    </nav>
  </header>
  <main>
    <MessageBox :text="error" />
    <AdminNotifications v-if="auth.isAdmin" :key="auth.user.id" :username="auth.user.username" />
    <NuxtPage :page-key="pageRoute => pageRoute.path" />
  </main>
</template>

<style scoped src="./app.css"></style>

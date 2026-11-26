<script setup>
import { useAuthStore } from '~/stores/auth'

definePageMeta({ title: 'Профиль' })

const auth = useAuthStore()
const { $session } = useNuxtApp()
const { error, status, refresh } = await useAsyncData('profile', async () => {
  try {
    const user = await $session.loadUser(import.meta.client)
    if (!user) throw createError({ statusCode: 401, message: 'Нужно войти в аккаунт' })
    return user
  } catch (failure) {
    throw createError({ statusCode: failure.statusCode || failure.status || 503, message: failure.message })
  }
})

if (error.value?.statusCode === 401) await navigateTo('/login?expired=1', { replace: true })
if (import.meta.client) {
  watch(error, failure => {
    if (failure?.statusCode === 401) navigateTo('/login?expired=1', { replace: true })
  })
}
if (import.meta.server && error.value) setResponseStatus(useRequestEvent(), error.value.statusCode || 503)
</script>

<template>
  <section class="page profile-page">
    <MessageBox :text="error?.message" />
    <button v-if="error" type="button" @click="refresh">Повторить загрузку</button>
    <p v-if="status === 'pending'">Загрузка профиля...</p>
    <dl v-else-if="auth.user">
      <div><dt>ID</dt><dd>{{ auth.user.id }}</dd></div>
      <div><dt>Имя пользователя</dt><dd>{{ auth.user.username }}</dd></div>
      <div><dt>Электронная почта</dt><dd>{{ auth.user.email }}</dd></div>
      <div><dt>Роль</dt><dd>{{ auth.user.role }}</dd></div>
    </dl>
    <NuxtLink to="/" class="button">Назад к списку</NuxtLink>
  </section>
</template>

<style scoped src="./profile.css"></style>

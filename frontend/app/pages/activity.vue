<script setup>
import { useAuthStore } from '~/stores/auth'
import { handlePageError } from '~/utils/pageError'
import { actionNames } from '~/utils/activity'

definePageMeta({ title: 'Журнал действий' })

const timeFormat = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'short', timeStyle: 'medium', timeZone: 'Europe/Moscow'
})
const auth = useAuthStore()
const { $api } = useNuxtApp()
const { data: activity, error: initialError } = await useAsyncData(
  'activity:' + auth.user.id,
  (_nuxtApp, { signal }) => $api.request('GET', '/api/activity', undefined, { signal })
)
if (initialError.value) await handlePageError(initialError.value, 'Не удалось загрузить журнал')

const loading = ref(false)
const error = ref('')
const controller = new AbortController()

async function load(before) {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const url = before ? '/api/activity?before=' + before : '/api/activity'
    const result = await $api.request('GET', url, undefined, { signal: controller.signal })
    if (!activity.value) return
    activity.value = before ? { ...result, items: [...activity.value.items, ...result.items] } : result
  } catch (failure) {
    if (!controller.signal.aborted) error.value = failure.message
  } finally {
    loading.value = false
  }
}

onUnmounted(() => controller.abort())
</script>

<template>
  <section v-if="activity" class="page">
    <button type="button" :disabled="loading" @click="load()">Обновить журнал</button>
    <MessageBox :text="error" />
    <p v-if="loading">Загрузка журнала...</p>
    <p v-if="!activity.items.length">Записей пока нет</p>
    <div v-else class="activity-table">
      <table>
        <thead>
          <tr><th>Время (МСК)</th><th>Действие</th><th>Студент</th><th>ID студента</th><th>Кто изменил</th></tr>
        </thead>
        <tbody>
          <tr v-for="entry in activity.items" :key="entry.id">
            <td>{{ timeFormat.format(new Date(entry.occurredAt)) }}</td>
            <td>{{ actionNames[entry.action] }}</td>
            <td>{{ entry.name }}</td>
            <td>{{ entry.studentId }}</td>
            <td>{{ entry.actor }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <button v-if="activity.nextBefore" type="button" :disabled="loading" @click="load(activity.nextBefore)">Показать еще</button>
  </section>
</template>

<style scoped src="./activity.css"></style>

<script setup>
import { useAuthStore } from '~/stores/auth'
import { handlePageError } from '~/utils/pageError'
import { createStudentSearch } from '~/utils/studentSearch'

definePageMeta({ title: 'Студенты' })

const auth = useAuthStore()
const { $students } = useNuxtApp()
const pageSize = 25
const { data: studentPage, error: initialError } = await useAsyncData(
  'students:list:' + auth.user.id,
  (_nuxtApp, { signal }) => $students.getStudents({ sort: 'id', order: 'asc', page: 1, size: pageSize }, signal)
)
if (initialError.value) await handlePageError(initialError.value, 'Не удалось загрузить студентов')

let requestedPage = 1
let filters = { sort: 'id', order: 'asc' }
const loading = ref(false)
const deleting = ref(false)
const error = ref('')
const success = ref('')
const search = createStudentSearch($students.getStudents)
const controller = new AbortController()
let subscription
let stopEvents

function pageCount(total) {
  return Math.max(1, Math.ceil(total / pageSize))
}

function load(delay = 0) {
  const params = { page: requestedPage, size: pageSize }
  for (const [name, value] of Object.entries(filters)) {
    const text = String(value).trim()
    if (text !== '') params[name] = text
  }
  search.changes.next({ params, delay })
}

function changeFilters(values) {
  filters = values
  requestedPage = 1
  load(3000)
}

function changePage(next) {
  requestedPage = next
  load()
}

async function remove(student) {
  if (deleting.value || !window.confirm('Удалить студента ' + student.name + '?')) return
  deleting.value = true
  error.value = ''
  success.value = ''
  try {
    await $students.deleteStudent(student.id, controller.signal)
    if (controller.signal.aborted) return
    success.value = 'Студент удален'
    load()
  } catch (failure) {
    if (!controller.signal.aborted) error.value = failure.message
  } finally {
    deleting.value = false
  }
}

onMounted(() => {
  subscription = search.results.subscribe(result => {
    loading.value = result.loading
    error.value = result.error
    if (result.error) {
      studentPage.value = null
    } else if (result.data) {
      const lastPage = pageCount(result.data.total)
      if (result.data.page > lastPage) {
        changePage(lastPage)
      } else {
        studentPage.value = result.data
      }
    }
  })
  load()
  stopEvents = $students.subscribe(() => search.refresh.next())
})

onUnmounted(() => {
  controller.abort()
  subscription?.unsubscribe()
  search.changes.complete()
  search.refresh.complete()
  stopEvents?.()
})
</script>

<template>
  <section class="page">
    <MessageBox :text="error" />
    <MessageBox :text="success" success />
    <StudentFilters @change="changeFilters" />
    <div class="info-panel">
      <p v-if="studentPage">Студентов: {{ studentPage.total }}</p>
      <button v-if="!studentPage && !loading" type="button" @click="load()">Повторить загрузку</button>
      <div v-if="studentPage && studentPage.total > pageSize" class="pagination">
        <button type="button" :disabled="loading || studentPage.page === 1" @click="changePage(studentPage.page - 1)">Назад</button>
        <span>Страница {{ studentPage.page }} из {{ pageCount(studentPage.total) }}</span>
        <button type="button" :disabled="loading || studentPage.page >= pageCount(studentPage.total)" @click="changePage(studentPage.page + 1)">Далее</button>
      </div>
      <NuxtLink v-if="auth.isAdmin" to="/students/new" class="button">Добавить студента</NuxtLink>
    </div>
    <p v-if="loading">Загрузка студентов...</p>
    <p v-if="deleting">Удаление студента...</p>
    <StudentTable v-if="studentPage?.items.length" :students="studentPage.items" :is-admin="auth.isAdmin" :busy="deleting || loading" @delete="remove" />
    <p v-if="!loading && !error && studentPage?.total === 0">Студенты не найдены</p>
  </section>
</template>

<style scoped src="./index.css"></style>

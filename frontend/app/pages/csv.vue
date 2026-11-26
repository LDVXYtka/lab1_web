<script setup>
import { useAuthStore } from '~/stores/auth'

definePageMeta({ title: 'Обмен CSV' })

const auth = useAuthStore()
const { $api, $students } = useNuxtApp()
const file = shallowRef(null)
const result = shallowRef(null)
const busy = ref('')
const error = ref('')
const visibleErrors = ref(50)
const controller = new AbortController()

function selectFile(event) {
  file.value = event.target.files[0] || null
  result.value = null
  error.value = ''
}

async function exportStudents() {
  if (busy.value) return
  busy.value = 'export'
  error.value = ''
  try {
    const blob = await $api.request('GET', '/api/students/export', undefined, {
      signal: controller.signal
    })
    if (controller.signal.aborted) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'students.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  } catch (failure) {
    if (!controller.signal.aborted) error.value = failure.message
  } finally {
    busy.value = ''
  }
}

async function importStudents() {
  if (busy.value || !file.value) return
  if (file.value.size > 64 * 1024 * 1024) {
    error.value = 'Размер файла превышает 64 МиБ'
    return
  }
  busy.value = 'import'
  error.value = ''
  result.value = null
  visibleErrors.value = 50
  try {
    result.value = await $api.request('POST', '/api/students/import', file.value, { signal: controller.signal })
    if (result.value.created) $students.clear()
  } catch (failure) {
    if (!controller.signal.aborted) {
      error.value = failure.status >= 500
        ? failure.message + '. Перед повторным импортом проверьте журнал'
        : failure.message
    }
  } finally {
    busy.value = ''
  }
}

onUnmounted(() => controller.abort())
</script>

<template>
  <section class="csv-page">
    <h2>Экспорт студентов</h2>
    <button type="button" :disabled="!!busy" @click="exportStudents">
      {{ busy === 'export' ? 'Подготовка файла...' : 'Скачать CSV' }}
    </button>
    <form v-if="auth.isAdmin" @submit.prevent="importStudents">
      <h2>Импорт студентов</h2>
      <p>Формат как в экспорте: CSV в UTF-8 с запятыми. До 64 МиБ и 100 000 записей.</p>
      <p>Новые ИСУ добавляются. Совпадения пропускаются, конфликты и повторные ИСУ в файле попадают в список ошибок.</p>
      <fieldset :disabled="!!busy">
        <div>
          <label for="students-csv">Файл со студентами</label>
          <input id="students-csv" type="file" accept=".csv,text/csv" required @change="selectFile">
        </div>
        <button type="submit" :disabled="!file">{{ busy === 'import' ? 'Импорт студентов...' : 'Импортировать' }}</button>
      </fieldset>
    </form>
    <MessageBox :text="error" />
    <section v-if="result" class="result">
      <h2>Результат импорта</h2>
      <p>Всего записей: {{ result.total }}. Добавлено: {{ result.created }}. Совпало с базой: {{ result.unchanged }}. Ошибок: {{ result.failed }}.</p>
      <ul v-if="result.errors.length">
        <li v-for="issue in result.errors.slice(0, visibleErrors)" :key="issue.row">Строка {{ issue.row }}: {{ issue.message }}</li>
      </ul>
      <button v-if="visibleErrors < result.errors.length" type="button" @click="visibleErrors += 50">Показать еще ошибки</button>
    </section>
  </section>
</template>

<style scoped src="./csv.css"></style>

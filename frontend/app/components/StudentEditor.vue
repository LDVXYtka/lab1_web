<script setup>
const props = defineProps({
  student: { type: Object, default: null },
  id: { type: String, default: '' }
})

const { $students } = useNuxtApp()
const router = useRouter()
const busy = ref(false)
const error = ref('')
const fields = ref({})
const controller = new AbortController()

onUnmounted(() => controller.abort())

function clearFieldError(event) {
  const field = event.target.name
  if (!fields.value[field]) return
  delete fields.value[field]
  if (!Object.keys(fields.value).length) error.value = ''
}

async function save(value) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  fields.value = {}
  try {
    const saved = await $students.saveStudent(props.id, value, controller.signal)
    if (!controller.signal.aborted) await router.push('/students/' + saved.id)
  } catch (failure) {
    if (controller.signal.aborted) return
    error.value = failure.message
    fields.value = failure.fields || {}
    if (failure.status === 403) await router.replace('/')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="page form-page" @input="clearFieldError">
    <NuxtLink to="/" class="button">Назад к списку</NuxtLink>
    <MessageBox :text="error" />
    <StudentForm :student="student" :busy="busy" :backend-fields="fields" @save="save" />
  </section>
</template>

<style scoped src="./StudentEditor.css"></style>

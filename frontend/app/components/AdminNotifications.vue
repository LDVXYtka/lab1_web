<script setup>
import { actionNames } from '~/utils/activity'

const props = defineProps({ username: { type: String, required: true } })
const { $api } = useNuxtApp()
const latest = shallowRef(null)
const controller = new AbortController()
let socket
let retry

function connect() {
  if (controller.signal.aborted) return
  const url = new URL('/api/notifications', window.location.href)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  socket = new WebSocket(url)
  socket.onmessage = message => {
    if (controller.signal.aborted) return
    const event = JSON.parse(message.data)
    if (actionNames[event.action] && event.id !== latest.value?.id) latest.value = event
  }
  socket.onclose = () => {
    if (!controller.signal.aborted) retry = setTimeout(reconnect, 1500)
  }
}

async function reconnect() {
  try {
    const session = await $api.request('GET', '/api/auth/admin-session', undefined, { signal: controller.signal })
    if (controller.signal.aborted) return
    if (session.username === props.username) connect()
    else window.location.reload()
  } catch (error) {
    if (controller.signal.aborted || error.status === 401) return
    if (error.status === 403) window.location.reload()
    else retry = setTimeout(reconnect, 3000)
  }
}

onMounted(connect)
onBeforeUnmount(() => {
  controller.abort()
  clearTimeout(retry)
  socket?.close()
})
</script>

<template>
  <aside v-if="latest" class="notice">
    <span>{{ actionNames[latest.action] }} студента: {{ latest.name }} ({{ latest.actor }})</span>
    <button type="button" @click="latest = null">Скрыть</button>
  </aside>
</template>

<style scoped src="./AdminNotifications.css"></style>

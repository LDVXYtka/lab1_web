<script setup>
defineProps({ error: Object })
</script>

<template>
  <header>
    <h1>{{ error.statusCode === 404 ? 'Страница не найдена' : 'Не удалось открыть страницу' }}</h1>
  </header>
  <main>
    <section class="page">
      <p>{{ error.statusCode === 404 ? 'Такой страницы или студента нет' : error.message || 'Попробуйте повторить запрос позже' }}</p>
      <a href="/" class="button">На главную</a>
    </section>
  </main>
</template>

<style scoped src="./error.css"></style>

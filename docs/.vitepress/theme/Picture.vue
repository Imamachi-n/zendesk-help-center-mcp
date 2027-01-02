<script setup>
// Both are in the page, because the theme can be changed there.
defineProps({ light: String, dark: String, alt: String });
</script>

<template>
  <img class="in-light" :src="light" :alt="alt" />
  <img class="in-dark" :src="dark" :alt="alt" />
</template>

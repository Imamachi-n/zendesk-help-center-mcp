<script setup>
// What the buttons of docs/.vitepress/markdown.mjs do.
import { onMounted, onUnmounted, ref } from 'vue';

const dialog = ref();
const shown = ref({});

async function copy(button) {
  const words = button.closest('.ask').querySelector('blockquote').innerText.trim();
  const label = button.querySelector('span');
  label.textContent = await navigator.clipboard.writeText(words).then(
    () => 'コピーしました',
    () => 'コピーできませんでした',
  );
  setTimeout(() => (label.textContent = 'コピー'), 2000);
}

function press({ target }) {
  const button = target.closest?.('.picture, .copy-ask');
  if (!button) return;
  if (button.matches('.copy-ask')) return copy(button);
  const { src, alt } = button.querySelector('img');
  shown.value = { src, alt };
  dialog.value.showModal();
}

onMounted(() => document.addEventListener('click', press));
onUnmounted(() => document.removeEventListener('click', press));
</script>

<template>
  <dialog ref="dialog" class="enlarged" aria-label="画像" @click="dialog.close()">
    <img v-bind="shown" />
    <button type="button" aria-label="閉じる">×</button>
  </dialog>
</template>

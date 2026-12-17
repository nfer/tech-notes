<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'
import { getPageKind, extensionIcon, labIcon } from '../page-kind.mjs'

const { frontmatter, page } = useData()
const kind = computed(() => getPageKind(frontmatter.value, page.value.relativePath))
</script>

<template>
  <div v-if="kind === 'note' || kind === 'extension'" class="document-kind-row">
    <span v-if="kind === 'note'" data-doc-kind="note">主线笔记</span>
    <span v-else class="document-kind-extension" data-doc-kind="extension">
      <span class="document-kind-icon" role="img" aria-label="扩展知识" title="扩展知识" v-html="extensionIcon" />
      <span aria-hidden="true">扩展知识</span>
    </span>
  </div>
  <div v-else-if="kind === 'lab'" class="document-kind-row">
    <span class="document-kind-lab" data-doc-kind="lab">
      <span class="document-kind-icon" role="img" aria-label="配套实验" title="配套实验" v-html="labIcon" />
      <span aria-hidden="true">配套实验</span>
    </span>
  </div>
</template>

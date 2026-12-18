<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

const title = computed(() => String(route.meta.title || '功能模块'))

const descriptions: Record<string, string> = {
  班级管理: '查看和管理学校下属的班级。',
  设备管理: '管理已接入平台的设备。',
  消息中心: '查看平台消息与发送记录。',
  成员管理: '管理平台中的用户与成员。',
  系统设置: '配置平台的基础信息与系统选项。',
}

const description = computed(() => descriptions[title.value] || '')
</script>

<template>
  <div class="placeholder-page">
    <section class="page-heading">
      <div>
        <div class="eyebrow">CAMPUSRELAY</div>
        <h1>{{ title }}</h1>
        <p>{{ description }}</p>
      </div>
    </section>

    <section class="content-card placeholder-card">
      <div class="placeholder-icon">✧</div>
      <h3>{{ title }}模块</h3>
      <p>该模块正在规划中，后续版本将逐步开放。</p>
      <button class="secondary-button" @click="router.push('/dashboard')">
        返回总览
      </button>
    </section>
  </div>
</template>

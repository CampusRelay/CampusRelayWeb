<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

type SourceKey = 'client' | 'server' | 'web'
interface ChangelogEntry { id: number; tag: string; title: string; body: string; publishedAt: string; url: string; source: SourceKey }
interface GithubRelease { id: number; tag_name: string; name: string | null; body: string | null; published_at: string | null; html_url: string; draft: boolean; prerelease: boolean }

const sources: { key: SourceKey; label: string; repo: string }[] = [
  { key: 'client', label: '客户端', repo: 'CampusRelay/CampusRelayClient' },
  { key: 'server', label: '后端', repo: 'CampusRelay/CampusRelayServer' },
  { key: 'web', label: '网页端', repo: 'CampusRelay/CampusRelayWeb' },
]
const items = ref<ChangelogEntry[]>([])
const loading = ref(true)
const error = ref('')
const filter = ref<'all' | SourceKey>('all')
const sourceLabel = (key: SourceKey) => sources.find((source) => source.key === key)?.label || key
const filtered = computed(() => filter.value === 'all' ? items.value : items.value.filter((item) => item.source === filter.value))
const countFor = (key: 'all' | SourceKey) => key === 'all' ? items.value.length : items.value.filter((item) => item.source === key).length
function fmtDate(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }) }
async function load() {
  loading.value = true; error.value = ''
  try {
    const groups = await Promise.all(sources.map(async (source) => {
      const response = await fetch(`https://api.github.com/repos/${source.repo}/releases?per_page=20`, { headers: { Accept: 'application/vnd.github+json' } })
      if (!response.ok) throw new Error(`GitHub API ${response.status}`)
      const data = await response.json() as GithubRelease[]
      return data.filter((release) => !release.draft).map((release): ChangelogEntry => ({
        id: release.id, tag: release.tag_name, title: release.name || release.tag_name, body: (release.body || '').trim(),
        publishedAt: release.published_at || '', url: release.html_url, source: source.key,
      }))
    }))
    items.value = groups.flat().sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
  } catch (reason) { error.value = reason instanceof Error ? reason.message : '加载失败' }
  finally { loading.value = false }
}
onMounted(load)
</script>

<template>
  <div class="management-page changelog-page">
    <section class="page-heading">
      <div><div class="eyebrow">WHAT'S NEW</div><h1>更新日志</h1><p>来自 GitHub Releases 的最新发布记录，汇总客户端、后端与网页端的每一次更新。</p></div>
      <button class="ui-btn" type="button" :disabled="loading" @click="load">{{ loading ? '正在同步…' : '刷新日志' }}</button>
    </section>
    <div class="filter-row" role="group" aria-label="按产品筛选更新">
      <button v-for="key in (['all', 'client', 'server', 'web'] as const)" :key="key" type="button" class="filter-chip" :class="{ active: filter === key }" @click="filter = key">{{ key === 'all' ? '全部' : sourceLabel(key) }}<span>{{ countFor(key) }}</span></button>
    </div>
    <div v-if="error" class="ui-alert error">加载 GitHub Releases 失败：{{ error }} <button type="button" @click="load">重试</button></div>
    <div v-if="loading && !items.length" class="changelog-state">正在从 GitHub Releases 获取更新…</div>
    <div v-else-if="!filtered.length" class="changelog-state">{{ error ? '暂时无法获取更新记录。' : '这个分类暂时还没有 Release 记录。' }}</div>
    <div v-else class="timeline">
      <article v-for="item in filtered" :key="`${item.source}-${item.id}`" class="timeline-item">
        <span class="timeline-dot" :class="item.source"></span>
        <div class="release-card">
          <header class="release-head">
            <div class="release-tags"><span class="source-badge" :class="item.source">{{ sourceLabel(item.source) }}</span><code>{{ item.tag }}</code></div>
            <time :datetime="item.publishedAt">{{ fmtDate(item.publishedAt) }}</time>
          </header>
          <h2>{{ item.title }}</h2>
          <p v-if="item.body" class="release-body">{{ item.body }}</p>
          <p v-else class="release-body muted">这个版本没有填写详细说明。</p>
          <a :href="item.url" target="_blank" rel="noopener noreferrer" class="release-link">在 GitHub 查看 Release <span aria-hidden="true">↗</span></a>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.changelog-page { max-width: 1080px; }
.changelog-page .page-heading { align-items: flex-start; gap: 18px; }
.changelog-page .page-heading .ui-btn { flex: 0 0 auto; }
.filter-row { display: flex; flex-wrap: wrap; gap: 9px; margin: 18px 0 24px; }
.filter-chip { border: 1px solid #dce4f0; background: #fff; color: #5a6b82; border-radius: 999px; padding: 7px 15px; font-size: 13px; cursor: pointer; transition: .18s ease; }
.filter-chip span { margin-left: 6px; opacity: .55; font-family: ui-monospace, monospace; }
.filter-chip:hover { border-color: #8aa4ee; color: #3152b8; }
.filter-chip.active { background: #3152b8; border-color: #3152b8; color: #fff; box-shadow: 0 5px 16px rgba(49, 82, 184, .18); }
.timeline { position: relative; padding-left: 27px; }
.timeline::before { content: ''; position: absolute; left: 7px; top: 8px; bottom: 8px; width: 2px; background: linear-gradient(#b9c7fb, #e7ecfa); border-radius: 2px; }
.timeline-item { position: relative; margin-bottom: 18px; }
.timeline-dot { position: absolute; left: -27px; top: 23px; width: 16px; height: 16px; border-radius: 50%; border: 3px solid #fff; background: #7f93c8; box-shadow: 0 0 0 1px #dce4f0; }
.timeline-dot.client { background: #21a67a; } .timeline-dot.server { background: #6d5fe8; } .timeline-dot.web { background: #3277d8; }
.release-card { background: #fff; border: 1px solid #e2e9f3; border-radius: 16px; padding: 20px 24px; box-shadow: 0 8px 26px rgba(26, 45, 86, .045); }
.release-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; color: #8a98ad; font-size: 12px; }
.release-tags { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; }
.source-badge { display: inline-flex; align-items: center; border-radius: 999px; padding: 3px 10px; font-weight: 600; background: #eef2fb; color: #4f67a5; }
.source-badge.client { background: #e7f7f0; color: #167354; } .source-badge.server { background: #efecfd; color: #5e4bc9; } .source-badge.web { background: #e7f1fd; color: #2365bd; }
.release-head code { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; color: #5e7190; font-size: 12px; background: #f3f6fb; padding: 3px 8px; border-radius: 6px; }
.release-card h2 { margin: 12px 0 10px; font-size: 20px; color: #1e2d47; line-height: 1.45; }
.release-body { margin: 0; white-space: pre-wrap; color: #586b82; line-height: 1.85; font-size: 14px; overflow-wrap: anywhere; }
.release-body.muted { color: #93a0b2; }
.release-link { display: inline-block; margin-top: 16px; color: #3c5bc2; font-size: 13px; font-weight: 600; text-decoration: none; }
.release-link:hover { text-decoration: underline; }
.changelog-state { padding: 28px 24px; border: 1px dashed #cfdaea; border-radius: 16px; color: #74859d; background: #f9fbff; text-align: center; }
@media (max-width: 720px) { .changelog-page .page-heading { flex-direction: column; } .release-card { padding: 17px; } .timeline { padding-left: 21px; } .timeline-dot { left: -21px; } }
</style>

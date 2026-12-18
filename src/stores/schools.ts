import { computed, ref } from 'vue'
import { listSchools } from '../api/schools'

export type SchoolStatus = '正常' | '停用'

export interface School {
  id: number
  name: string
  code: string
  address: string
  contact: string
  phone: string
  status: SchoolStatus
  createdAt: string
}

export const schools = ref<School[]>([])

export const loading = ref(false)
export const loadError = ref('')

let loaded = false
let loadingPromise: Promise<void> | null = null

export async function loadSchools(force = false): Promise<void> {
  if (loadingPromise) {
    return loadingPromise
  }

  if (loaded && !force) {
    return
  }

  loading.value = true
  loadError.value = ''

  loadingPromise = (async () => {
    try {
      schools.value = await listSchools()
      loaded = true
    } catch (error) {
      loadError.value = error instanceof Error
        ? error.message
        : '加载学校数据失败'
      throw error
    } finally {
      loading.value = false
      loadingPromise = null
    }
  })()

  return loadingPromise
}

export const schoolStats = computed(() => ({
  total: schools.value.length,
  active: schools.value.filter(
    (school) => school.status === '正常',
  ).length,
  disabled: schools.value.filter(
    (school) => school.status === '停用',
  ).length,
}))
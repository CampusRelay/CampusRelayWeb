import { apiRequest } from './client'
import type { School, SchoolStatus } from '../stores/schools'

interface SchoolResponse {
  id: number
  name: string
  code: string
  address: string
  contact: string
  phone: string
  status: 'active' | 'inactive'
  created_at: string
  updated_at: string
}

export interface SchoolPayload {
  name: string
  code: string
  address: string
  contact: string
  phone: string
  status: SchoolStatus
}

function toSchool(data: SchoolResponse): School {
  return {
    id: data.id,
    name: data.name,
    code: data.code,
    address: data.address,
    contact: data.contact,
    phone: data.phone,
    status: data.status === 'active' ? '正常' : '停用',
    createdAt: data.created_at.slice(0, 10),
  }
}

function toPayload(data: SchoolPayload) {
  return {
    ...data,
    status: data.status === '正常' ? 'active' : 'inactive',
  }
}

export async function listSchools(): Promise<School[]> {
  const data = await apiRequest<SchoolResponse[]>('/api/schools')
  return data.map(toSchool)
}

export async function createSchool(
  data: SchoolPayload,
): Promise<School> {
  const result = await apiRequest<SchoolResponse>('/api/schools', {
    method: 'POST',
    body: JSON.stringify(toPayload(data)),
  })

  return toSchool(result)
}

export async function updateSchool(
  id: number,
  data: SchoolPayload,
): Promise<School> {
  const result = await apiRequest<SchoolResponse>(`/api/schools/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(toPayload(data)),
  })

  return toSchool(result)
}

export async function deleteSchool(id: number): Promise<void> {
  await apiRequest<void>(`/api/schools/${id}`, {
    method: 'DELETE',
  })
}
import 'server-only'
import { createVideoStorageAdminClient } from '@/lib/video-storage'

export const KYC_STORAGE_BUCKET = 'frame-private-kyc'
export const MAX_KYC_DOCUMENT_BYTES = 10 * 1024 * 1024
export const KYC_DOCUMENT_TYPES = ['image/jpeg', 'image/png', 'application/pdf'] as const

export function getKycStorage() {
  return createVideoStorageAdminClient().storage.from(KYC_STORAGE_BUCKET)
}

export async function deleteKycDocument(path: string) {
  const { error } = await getKycStorage().remove([path])
  if (error) throw error
}

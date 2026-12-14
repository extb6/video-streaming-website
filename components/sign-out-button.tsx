'use client'

import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'

export function SignOutButton({ className = 'text-button' }: { className?: string }) {
  const router = useRouter()
  return <button className={className} onClick={async () => { await authClient.signOut(); router.push('/'); router.refresh() }}>Sign out</button>
}

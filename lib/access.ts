import 'server-only'
import { auth } from '@/lib/auth'

export async function authorizeMutation(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return null
  const origin = request.headers.get('origin')
  const context = await auth.$context
  if (!origin || !context.trustedOrigins.includes(origin)) return null
  return session.user
}

import { useMutation } from '@tanstack/react-query'
import { api } from '../api'
import type { PendingLogin } from './pendingLogin'

export const useSendLoginEmail = (onSent: (pending: PendingLogin) => void) =>
  useMutation({
    mutationFn: async (email: string): Promise<PendingLogin> => {
      const { loginId } = await api.requestLogin(email)
      return { loginId, email, sentAt: Date.now() }
    },
    onSuccess: onSent,
  })

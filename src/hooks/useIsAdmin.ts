import { useEffect, useState } from 'react'
import { checkAdmin } from '../lib/admin/adminClient'
import { useAccount } from './useAccount'

/** 서버가 이 계정을 관리자라고 답했는지 (로그인 안 했으면 false) */
export function useIsAdmin(): boolean {
  const { user } = useAccount()
  const [admin, setAdmin] = useState(false)

  useEffect(() => {
    let alive = true
    setAdmin(false)
    if (user) void checkAdmin(user.uid).then((ok) => alive && setAdmin(ok))
    return () => {
      alive = false
    }
  }, [user])

  return admin
}

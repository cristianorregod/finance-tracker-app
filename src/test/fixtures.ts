import type { TokenPair, User } from '@/shared/api/types'

/** Generic sample data only: this repository is public. */
export const sampleUser: User = {
  id: 1,
  email: 'dev@example.com',
  name: 'Dev',
  role: 'ADMIN',
  timezone: 'America/Bogota',
  base_currency: 'COP',
}

export const tokenPair = (n = 1): TokenPair => ({
  access_token: `access-${n}`,
  refresh_token: `refresh-${n}`,
  token_type: 'bearer',
  expires_in: 900,
})

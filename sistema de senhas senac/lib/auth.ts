// Sistema de autenticação para o painel administrativo

const ADMIN_PASSWORD = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || "senac2024"
const AUTH_KEY = "senac_auth_token"
const AUTH_EXPIRY = "senac_auth_expiry"

export interface AuthResult {
  success: boolean
  message?: string
}

export function login(password: string): AuthResult {
  if (password === ADMIN_PASSWORD) {
    const token = generateToken()
    const expiry = Date.now() + 8 * 60 * 60 * 1000 // 8 horas

    if (typeof window !== "undefined") {
      localStorage.setItem(AUTH_KEY, token)
      localStorage.setItem(AUTH_EXPIRY, expiry.toString())
    }

    return { success: true }
  }

  return { success: false, message: "Senha incorreta" }
}

export function logout(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(AUTH_KEY)
    localStorage.removeItem(AUTH_EXPIRY)
  }
}

export function isAuthenticated(): boolean {
  if (typeof window === "undefined") return false

  const token = localStorage.getItem(AUTH_KEY)
  const expiry = localStorage.getItem(AUTH_EXPIRY)

  if (!token || !expiry) return false

  const expiryTime = Number.parseInt(expiry, 10)
  if (Date.now() > expiryTime) {
    logout()
    return false
  }

  return true
}

export function getRemainingTime(): number {
  if (typeof window === "undefined") return 0

  const expiry = localStorage.getItem(AUTH_EXPIRY)
  if (!expiry) return 0

  const expiryTime = Number.parseInt(expiry, 10)
  const remaining = expiryTime - Date.now()

  return remaining > 0 ? remaining : 0
}

function generateToken(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36)
}

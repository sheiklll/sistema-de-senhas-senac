"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  ArrowLeft,
  Phone,
  CheckCircle,
  Users,
  Clock,
  BarChart3,
  RefreshCw,
  LogOut,
  Settings,
  FileDown,
  Trash2,
} from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { isAuthenticated, logout, getRemainingTime } from "@/lib/auth"
import { LoginForm } from "@/components/login-form"

interface Senha {
  id: number
  numero: string
  tipo: "normal" | "preferencial"
  status: string
  guiche?: number
  called_at?: string
  created_at: string
}

interface FilaStats {
  normal_aguardando: number
  preferencial_aguardando: number
  sendo_chamadas: number
  atendidas_hoje: number
}

export default function PainelAdminPage() {
  const [authenticated, setAuthenticated] = useState(false)
  const [sessionTime, setSessionTime] = useState(0)
  const [senhasChamando, setSenhasChamando] = useState<Senha[]>([])
  const [stats, setStats] = useState<FilaStats | null>(null)
  const [guicheSelecionado, setGuicheSelecionado] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [relatorioGeradoHoje, setRelatorioGeradoHoje] = useState(false)
  const [loadingRelatorio, setLoadingRelatorio] = useState(false)
  const [loadingReset, setLoadingReset] = useState(false)

  useEffect(() => {
    setAuthenticated(isAuthenticated())

    if (isAuthenticated()) {
      const interval = setInterval(() => {
        const remaining = getRemainingTime()
        setSessionTime(remaining)

        if (remaining <= 0) {
          handleLogout()
        }
      }, 1000)

      return () => clearInterval(interval)
    }
  }, [authenticated])

  useEffect(() => {
    if (!authenticated) return

    carregarDados()
    const interval = setInterval(carregarDados, 3000)
    return () => clearInterval(interval)
  }, [authenticated])

  const carregarDados = async () => {
    try {
      const [statsResponse, chamandoResponse] = await Promise.all([fetch("/api/estatisticas"), fetch("/api/senhas")])

      if (!statsResponse.ok || !chamandoResponse.ok) {
        throw new Error("Erro ao carregar dados")
      }

      const statsData = await statsResponse.json()
      const chamandoData = await chamandoResponse.json()

      if (statsData.success) {
        setStats({
          normal_aguardando: statsData.data.normal_aguardando || 0,
          preferencial_aguardando: statsData.data.preferencial_aguardando || 0,
          sendo_chamadas: statsData.data.guiches_ativos || 0,
          atendidas_hoje: statsData.data.senhas_atendidas_hoje || 0,
        })
      }

      if (chamandoData.success) {
        setSenhasChamando(chamandoData.data.filter((senha: Senha) => senha.status === "chamada"))
      }

      setError(null)
    } catch (error) {
      console.error("[v0] Erro ao carregar dados:", error)
      setError("Erro ao carregar dados")
    }
  }

  const chamarProxima = async () => {
    if (guicheSelecionado < 1 || guicheSelecionado > 10) {
      setError("Número de guichê inválido (1-10)")
      return
    }

    setLoading(true)
    setError(null)
    try {
      const senhasResponse = await fetch("/api/senhas")

      if (!senhasResponse.ok) {
        throw new Error("Erro ao buscar senhas")
      }

      const senhasData = await senhasResponse.json()

      if (senhasData.success) {
        const senhasAguardando = senhasData.data.filter((s: Senha) => s.status === "aguardando")
        const preferencial = senhasAguardando.find((s: Senha) => s.tipo === "preferencial")
        const normal = senhasAguardando.find((s: Senha) => s.tipo === "normal")
        const proximaSenha = preferencial || normal

        if (proximaSenha) {
          const response = await fetch("/api/senhas", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              action: "chamar",
              id: proximaSenha.id,
              guiche: guicheSelecionado,
            }),
          })

          if (!response.ok) {
            throw new Error("Erro ao chamar senha")
          }

          const data = await response.json()
          if (data.success) {
            carregarDados()
            if (typeof Audio !== "undefined") {
              const audio = new Audio("/notification.mp3")
              audio.play().catch(() => {})
            }
          } else {
            setError(data.error || "Erro ao chamar senha")
          }
        } else {
          setError("Nenhuma senha na fila")
        }
      }
    } catch (error) {
      console.error("[v0] Erro ao chamar próxima senha:", error)
      setError("Erro de conexão. Verifique sua internet.")
    } finally {
      setLoading(false)
    }
  }

  const finalizarAtendimento = async (id: number) => {
    try {
      const response = await fetch("/api/senhas", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "atender",
          id: id,
        }),
      })

      if (!response.ok) {
        throw new Error("Erro ao finalizar atendimento")
      }

      const data = await response.json()
      if (data.success) {
        carregarDados()
        setError(null)
      } else {
        setError(data.error || "Erro ao finalizar atendimento")
      }
    } catch (error) {
      console.error("[v0] Erro ao finalizar atendimento:", error)
      setError("Erro de conexão")
    }
  }

  const handleLogout = () => {
    logout()
    setAuthenticated(false)
  }

  const handleLoginSuccess = () => {
    setAuthenticated(true)
  }

  const formatSessionTime = (ms: number) => {
    const hours = Math.floor(ms / (1000 * 60 * 60))
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60))
    return `${hours}h ${minutes}m`
  }

  const gerarRelatorioExcel = async () => {
    setLoadingRelatorio(true)
    setError(null)
    try {
      const response = await fetch("/api/relatorio-excel")

      if (!response.ok) {
        throw new Error("Erro ao gerar relatório")
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      const dataAtual = new Date().toLocaleDateString("pt-BR").replace(/\//g, "-")
      a.download = `relatorio-senhas-${dataAtual}.csv`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      setRelatorioGeradoHoje(true)
      setError(null)
    } catch (error) {
      console.error("[v0] Erro ao gerar relatório:", error)
      setError("Erro ao gerar relatório")
    } finally {
      setLoadingRelatorio(false)
    }
  }

  const resetarSenhas = async () => {
    if (!relatorioGeradoHoje) {
      setError("Você precisa gerar o relatório antes de resetar as senhas")
      return
    }

    const confirmacao = window.confirm(
      "Tem certeza que deseja resetar todas as senhas? Esta ação não pode ser desfeita.",
    )

    if (!confirmacao) return

    setLoadingReset(true)
    setError(null)
    try {
      const response = await fetch("/api/resetar-senhas", {
        method: "POST",
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Erro ao resetar senhas")
      }

      if (data.success) {
        setRelatorioGeradoHoje(false)
        carregarDados()
        setError(null)
        alert("Senhas resetadas com sucesso!")
      } else {
        setError(data.error || "Erro ao resetar senhas")
      }
    } catch (error: any) {
      console.error("[v0] Erro ao resetar senhas:", error)
      setError(error.message || "Erro ao resetar senhas")
    } finally {
      setLoadingReset(false)
    }
  }

  if (!authenticated) {
    return <LoginForm onLoginSuccess={handleLoginSuccess} />
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/20">
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-center items-center mb-8">
          <Image src="/senac-logo.png" alt="SENAC Logo" width={200} height={80} className="object-contain" priority />
        </div>

        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="outline" size="sm">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Voltar
              </Button>
            </Link>
            <div>
              <h1 className="text-3xl font-bold text-foreground">Painel Administrativo</h1>
              <p className="text-muted-foreground">Gerencie o atendimento e chame as senhas</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-sm text-muted-foreground">Sessão: {formatSessionTime(sessionTime)}</div>
            <Button onClick={carregarDados} variant="outline" size="sm">
              <RefreshCw className="w-4 h-4 mr-2" />
              Atualizar
            </Button>
            <Button onClick={handleLogout} variant="destructive" size="sm">
              <LogOut className="w-4 h-4 mr-2" />
              Sair
            </Button>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-2 border-primary/20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Phone className="w-5 h-5" />
                  Chamar Próxima Senha
                </CardTitle>
                <CardDescription>Selecione o guichê e chame a próxima senha da fila</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="flex-1">
                    <Label htmlFor="guiche">Guichê</Label>
                    <Input
                      id="guiche"
                      type="number"
                      min="1"
                      max="10"
                      value={guicheSelecionado}
                      onChange={(e) => {
                        const valor = Number.parseInt(e.target.value) || 1
                        setGuicheSelecionado(Math.max(1, Math.min(10, valor)))
                      }}
                      className="w-full"
                      aria-label="Número do guichê"
                    />
                  </div>
                  <Button onClick={chamarProxima} disabled={loading} size="lg" className="px-8">
                    <Phone className="w-4 h-4 mr-2" />
                    {loading ? "Chamando..." : "Chamar Próxima"}
                  </Button>
                </div>
                <div className="text-sm text-muted-foreground">
                  Prioridade: Senhas preferenciais são chamadas primeiro
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Senhas Sendo Chamadas
                </CardTitle>
                <CardDescription>Senhas atualmente em atendimento nos guichês</CardDescription>
              </CardHeader>
              <CardContent>
                {senhasChamando.length > 0 ? (
                  <div className="space-y-4">
                    {senhasChamando.map((senha) => (
                      <div key={senha.id} className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                        <div className="flex items-center gap-4">
                          <div className="text-2xl font-bold text-primary">{senha.numero}</div>
                          <div>
                            <Badge variant={senha.tipo === "preferencial" ? "default" : "secondary"}>
                              {senha.tipo === "preferencial" ? "Preferencial" : "Normal"}
                            </Badge>
                            <p className="text-sm text-muted-foreground mt-1">
                              Guichê {senha.guiche} • Chamada:{" "}
                              {senha.called_at ? new Date(senha.called_at).toLocaleTimeString("pt-BR") : "N/A"}
                            </p>
                          </div>
                        </div>
                        <Button onClick={() => finalizarAtendimento(senha.id)} variant="outline" size="sm">
                          <CheckCircle className="w-4 h-4 mr-2" />
                          Finalizar
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">Nenhuma senha sendo chamada no momento</div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5" />
                  Estatísticas da Fila
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {stats ? (
                  <>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Normal aguardando:</span>
                        <Badge variant="secondary" className="text-lg px-3 py-1">
                          {stats.normal_aguardando}
                        </Badge>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Preferencial aguardando:</span>
                        <Badge variant="default" className="text-lg px-3 py-1">
                          {stats.preferencial_aguardando}
                        </Badge>
                      </div>
                    </div>
                    <Separator />
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Em atendimento:</span>
                        <Badge variant="outline" className="text-lg px-3 py-1 text-green-600 border-green-600">
                          {stats.sendo_chamadas}
                        </Badge>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Atendidas hoje:</span>
                        <Badge variant="outline" className="text-lg px-3 py-1">
                          {stats.atendidas_hoje}
                        </Badge>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center text-muted-foreground">Carregando estatísticas...</div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="w-5 h-5" />
                  Ações Rápidas
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link href="/display" className="block">
                  <Button variant="outline" className="w-full justify-start bg-transparent">
                    <Clock className="w-4 h-4 mr-2" />
                    Ver Display Público
                  </Button>
                </Link>
                <Link href="/relatorios" className="block">
                  <Button variant="outline" className="w-full justify-start bg-transparent">
                    <BarChart3 className="w-4 h-4 mr-2" />
                    Ver Relatórios
                  </Button>
                </Link>
                <Link href="/gerar-senha" className="block">
                  <Button variant="outline" className="w-full justify-start bg-transparent">
                    <Users className="w-4 h-4 mr-2" />
                    Gerar Senha Manual
                  </Button>
                </Link>
              </CardContent>
            </Card>

            <Card className="bg-muted/50">
              <CardHeader>
                <CardTitle className="text-lg">Instruções de Uso</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                  <p>Selecione o guichê e clique em "Chamar Próxima" para chamar a próxima senha</p>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                  <p>Senhas preferenciais têm prioridade automática</p>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                  <p>Finalize o atendimento quando o cliente for atendido</p>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                  <p>O display público é atualizado automaticamente</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-primary/20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileDown className="w-5 h-5" />
                  Gerenciamento Diário
                </CardTitle>
                <CardDescription>Gere relatórios e resete o sistema</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button onClick={gerarRelatorioExcel} disabled={loadingRelatorio} className="w-full" variant="default">
                  <FileDown className="w-4 h-4 mr-2" />
                  {loadingRelatorio ? "Gerando..." : "Gerar Relatório Excel"}
                </Button>
                <Button
                  onClick={resetarSenhas}
                  disabled={!relatorioGeradoHoje || loadingReset}
                  className="w-full"
                  variant="destructive"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  {loadingReset ? "Resetando..." : "Resetar Senhas"}
                </Button>
                {!relatorioGeradoHoje && (
                  <p className="text-xs text-muted-foreground text-center">
                    Gere o relatório antes de resetar as senhas
                  </p>
                )}
                {relatorioGeradoHoje && (
                  <p className="text-xs text-green-600 text-center font-medium">
                    ✓ Relatório gerado - Reset disponível
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {error && (
          <Card className="border-2 border-destructive/50 bg-destructive/10 mb-6">
            <CardContent className="pt-6">
              <p className="text-center text-destructive font-medium">{error}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

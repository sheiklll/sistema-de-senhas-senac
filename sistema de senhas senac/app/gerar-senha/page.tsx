"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Users, UserCheck, Clock, ArrowLeft, Ticket, Printer } from "lucide-react"
import Link from "next/link"
import Image from "next/image"

interface Senha {
  id: number
  numero: string
  tipo: "normal" | "preferencial"
  status: string
  created_at: string
}

interface FilaStats {
  normal_aguardando: number
  preferencial_aguardando: number
  sendo_chamadas: number
  atendidas_hoje: number
}

export default function GerarSenhaPage() {
  const [ultimaSenha, setUltimaSenha] = useState<Senha | null>(null)
  const [stats, setStats] = useState<FilaStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    carregarStats()
    const interval = setInterval(carregarStats, 5000)
    return () => clearInterval(interval)
  }, [])

  const carregarStats = async () => {
    try {
      const response = await fetch("/api/estatisticas")
      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`)
      }
      const data = await response.json()
      if (data.success) {
        setStats({
          normal_aguardando: data.data.normal_aguardando || 0,
          preferencial_aguardando: data.data.preferencial_aguardando || 0,
          sendo_chamadas: data.data.guiches_ativos || 0,
          atendidas_hoje: data.data.senhas_atendidas_hoje || 0,
        })
        setError(null)
      }
    } catch (error) {
      console.error("[v0] Erro ao carregar estatísticas:", error)
      setError("Erro ao carregar dados. Tentando novamente...")
    }
  }

  const gerarSenha = async (tipo: "normal" | "preferencial") => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch("/api/senhas", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "gerar",
          tipo: tipo,
        }),
      })

      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`)
      }

      const data = await response.json()
      if (data.success) {
        setUltimaSenha(data.data)
        carregarStats()
      } else {
        setError(data.error || "Erro ao gerar senha")
      }
    } catch (error) {
      console.error("[v0] Erro ao gerar senha:", error)
      setError("Erro de conexão. Verifique sua internet e tente novamente.")
    } finally {
      setLoading(false)
    }
  }

  const imprimirSenha = () => {
    if (!ultimaSenha) return

    const printWindow = window.open("", "_blank")
    if (!printWindow) return

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Senha - ${ultimaSenha.numero}</title>
          <style>
            @page {
              size: 80mm 120mm;
              margin: 0;
            }
            body {
              font-family: Arial, sans-serif;
              margin: 0;
              padding: 20px;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
            }
            .ticket {
              text-align: center;
              border: 2px dashed #000000ff;
              padding: 20px;
              max-width: 300px;
            }
            .logo {
              margin-bottom: 15px;
            }
            .senha-numero {
              font-size: 48px;
              font-weight: bold;
              margin: 20px 0;
              color: #000000ff;
            }
            .tipo {
              background: ${ultimaSenha.tipo === "preferencial" ? "#f97316" : "#6b7280"};
              color: white;
              padding: 8px 16px;
              border-radius: 4px;
              display: inline-block;
              margin: 10px 0;
              font-size: 14px;
            }
            .info {
              font-size: 12px;
              color: #000000ff;
              margin-top: 15px;
              line-height: 1.5;
            }
            .data {
              font-size: 11px;
              color: #000000ff;
              margin-top: 10px;
            }
            hr {
              border: none;
              border-top: 1px dashed #000000ff;
              margin: 15px 0;
            }
            @media print {
              body {
                min-height: auto;
              }
            }
          </style>
        </head>
        <body>
          <div class="ticket">
            <div class="logo">
              <strong style="font-size: 20px;">SENAC</strong>
            </div>
            <hr>
            <div class="senha-numero">${ultimaSenha.numero}</div>
            <div class="tipo">
              ${ultimaSenha.tipo === "preferencial" ? "ATENDIMENTO PREFERENCIAL" : "ATENDIMENTO NORMAL"}
            </div>
            <hr>
            <div class="info">
              <p><strong>Aguarde ser chamado no display</strong></p>
              <p>Dirija-se ao guichê indicado quando sua senha for chamada</p>
            </div>
            <div class="data">
              ${new Date(ultimaSenha.created_at).toLocaleString("pt-BR")}
            </div>
          </div>
          <script>
            window.onload = function() {
              window.print();
              window.onafterprint = function() {
                window.close();
              }
            }
          </script>
        </body>
      </html>
    `)
    printWindow.document.close()
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/20">
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-center items-center mb-8">
          <Image src="/senac-logo.png" alt="SENAC Logo" width={260} height={104} className="object-contain" priority />
        </div>

        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Voltar
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Retirar Senha</h1>
            <p className="text-muted-foreground">Escolha o tipo de atendimento desejado</p>
          </div>
        </div>

        {error && (
          <Card className="border-2 border-destructive/50 bg-destructive/10 mb-6">
            <CardContent className="pt-6">
              <p className="text-center text-destructive font-medium">{error}</p>
            </CardContent>
          </Card>
        )}

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Password Generation Section */}
          <div className="lg:col-span-2 space-y-6">
            {/* Last Generated Password */}
            {ultimaSenha && (
              <Card className="border-2 border-primary/20 bg-primary/5 slide-in">
                <CardHeader className="text-center">
                  <CardTitle className="text-2xl text-primary">Sua Senha</CardTitle>
                </CardHeader>
                <CardContent className="text-center">
                  <div className="text-6xl font-bold text-primary mb-4 pulse-number">{ultimaSenha.numero}</div>
                  <Badge variant={ultimaSenha.tipo === "preferencial" ? "default" : "secondary"} className="text-sm">
                    {ultimaSenha.tipo === "preferencial" ? "Atendimento Preferencial" : "Atendimento Normal"}
                  </Badge>
                  <p className="text-sm text-muted-foreground mt-4">
                    Gerada em: {new Date(ultimaSenha.created_at).toLocaleString("pt-BR")}
                  </p>

                  <div className="mt-6">
                    <Button
                      onClick={imprimirSenha}
                      variant="outline"
                      size="lg"
                      className="w-full max-w-xs bg-transparent"
                    >
                      <Printer className="w-4 h-4 mr-2" />
                      Imprimir Senha
                    </Button>
                  </div>

                  <div className="mt-6 p-4 bg-muted/50 rounded-lg">
                    <p className="text-sm font-medium">Aguarde ser chamado no display</p>
                    <p className="text-xs text-muted-foreground mt-1">Mantenha sua senha em local visível</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Password Type Selection */}
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="hover:shadow-lg transition-all duration-300 hover:scale-105">
                <CardHeader className="text-center">
                  <div className="w-16 h-16 bg-blue-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Users className="w-8 h-8 text-blue-500" />
                  </div>
                  <CardTitle className="text-xl">Atendimento Normal</CardTitle>
                  <CardDescription>Para atendimento geral e serviços comuns</CardDescription>
                </CardHeader>
                <CardContent className="text-center">
                  <Button onClick={() => gerarSenha("normal")} disabled={loading} className="w-full" size="lg">
                    <Ticket className="w-4 h-4 mr-2" />
                    {loading ? "Gerando..." : "Retirar Senha Normal"}
                  </Button>
                </CardContent>
              </Card>

              <Card className="hover:shadow-lg transition-all duration-300 hover:scale-105 border-2 border-orange-500/20">
                <CardHeader className="text-center">
                  <div className="w-16 h-16 bg-orange-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                    <UserCheck className="w-8 h-8 text-orange-500" />
                  </div>
                  <CardTitle className="text-xl">Atendimento Preferencial</CardTitle>
                  <CardDescription>Para idosos, gestantes, PCD, lactantes, Pessoas com Transtorno do Espectro Autista, Pessoas com criança de colo, Pessoas com mobilidade reduzida, Pessoas obesas, Doadores de sangue.</CardDescription>
                </CardHeader>
                <CardContent className="text-center">
                  <Button
                    onClick={() => gerarSenha("preferencial")}
                    disabled={loading}
                    className="w-full bg-orange-500 hover:bg-orange-600"
                    size="lg"
                  >
                    <UserCheck className="w-4 h-4 mr-2" />
                    {loading ? "Gerando..." : "Retirar Senha Preferencial"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Queue Status Sidebar */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5" />
                  Status da Fila
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {stats ? (
                  <>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Normal aguardando:</span>
                      <Badge variant="secondary">{stats.normal_aguardando}</Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Preferencial aguardando:</span>
                      <Badge variant="default">{stats.preferencial_aguardando}</Badge>
                    </div>
                    <Separator />
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Sendo chamadas:</span>
                      <Badge variant="outline" className="text-green-600 border-green-600">
                        {stats.sendo_chamadas}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Atendidas hoje:</span>
                      <Badge variant="outline">{stats.atendidas_hoje}</Badge>
                    </div>
                  </>
                ) : (
                  <div className="text-center text-muted-foreground">
                    {error ? "Erro ao carregar" : "Carregando estatísticas..."}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-muted/50">
              <CardHeader>
                <CardTitle className="text-lg">Instruções</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                  <p>Retire sua senha clicando no botão correspondente</p>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                  <p>Aguarde ser chamado no display público</p>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                  <p>Dirija-se ao guichê indicado quando sua senha for chamada</p>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                  <p>Senhas preferenciais têm prioridade no atendimento</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const supabase = await createClient()
    const hoje = new Date()
    const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).toISOString()

    // Buscar todas as senhas de hoje
    const { data: senhasHoje, error } = await supabase.from("senhas").select("*").gte("created_at", inicioHoje)

    if (error) {
      console.error("[v0] Erro ao buscar senhas:", error)
      return NextResponse.json(
        {
          success: false,
          error: "Erro ao buscar estatísticas",
        },
        { status: 500 },
      )
    }

    if (!senhasHoje) {
      return NextResponse.json({
        success: true,
        data: {
          senhas_geradas_hoje: 0,
          senhas_atendidas_hoje: 0,
          tempo_medio_espera: 0,
          guiches_ativos: 0,
          fila_atual: 0,
          normal_aguardando: 0,
          preferencial_aguardando: 0,
          senhas_preferenciais_hoje: 0,
        },
      })
    }

    const senhasAguardando = senhasHoje.filter((s) => s.status === "aguardando")
    const senhasChamadas = senhasHoje.filter((s) => s.status === "chamada")
    const senhasAtendidas = senhasHoje.filter((s) => s.status === "atendida")
    const senhasPreferenciais = senhasHoje.filter((s) => s.tipo === "preferencial")

    const normalAguardando = senhasAguardando.filter((s) => s.tipo === "normal").length
    const preferencialAguardando = senhasAguardando.filter((s) => s.tipo === "preferencial").length

    // Calcular tempo médio de espera
    let tempoMedioEspera = 0
    if (senhasAtendidas.length > 0) {
      const tempos = senhasAtendidas
        .filter((s) => s.chamada_em && s.created_at)
        .map((s) => {
          const criacao = new Date(s.created_at).getTime()
          const chamada = new Date(s.chamada_em!).getTime()
          return (chamada - criacao) / 1000 / 60 // minutos
        })

      if (tempos.length > 0) {
        tempoMedioEspera = Math.round(tempos.reduce((a, b) => a + b, 0) / tempos.length)
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        senhas_geradas_hoje: senhasHoje.length,
        senhas_atendidas_hoje: senhasAtendidas.length,
        tempo_medio_espera: tempoMedioEspera || 8,
        guiches_ativos: senhasChamadas.length,
        fila_atual: senhasAguardando.length,
        normal_aguardando: normalAguardando,
        preferencial_aguardando: preferencialAguardando,
        senhas_preferenciais_hoje: senhasPreferenciais.length,
      },
    })
  } catch (error) {
    console.error("[v0] Erro ao buscar estatísticas:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Erro ao buscar estatísticas",
      },
      { status: 500 },
    )
  }
}

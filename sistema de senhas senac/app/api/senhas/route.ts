import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

function formatarNumeroSenha(numero: number, tipo: "normal" | "preferencial"): string {
  const prefixo = tipo === "preferencial" ? "P" : "N"
  return `${prefixo}${String(numero).padStart(3, "0")}`
}

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: senhas, error } = await supabase.from("senhas").select("*").order("created_at", { ascending: true })

    if (error) throw error

    const senhasFormatadas = senhas?.map((senha) => ({
      ...senha,
      numero: formatarNumeroSenha(senha.numero, senha.tipo),
      called_at: senha.chamada_em,
    }))

    return NextResponse.json({
      success: true,
      data: senhasFormatadas,
    })
  } catch (error) {
    console.error("[v0] Erro ao buscar senhas:", error)
    return NextResponse.json({ success: false, error: "Erro ao buscar senhas" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()
    const { action, tipo, id, guiche } = body

    if (!action) {
      return NextResponse.json({ success: false, error: "Ação não especificada" }, { status: 400 })
    }

    if (action === "gerar") {
      if (!tipo || !["normal", "preferencial"].includes(tipo)) {
        return NextResponse.json({ success: false, error: "Tipo de senha inválido" }, { status: 400 })
      }

      // Buscar o último número do tipo
      const { data: ultimaSenha } = await supabase
        .from("senhas")
        .select("numero")
        .eq("tipo", tipo)
        .order("numero", { ascending: false })
        .limit(1)
        .single()

      const proximoNumero = ultimaSenha ? ultimaSenha.numero + 1 : 1

      const { data: novaSenha, error } = await supabase
        .from("senhas")
        .insert({
          numero: proximoNumero,
          tipo,
          status: "aguardando",
        })
        .select()
        .single()

      if (error) throw error

      const numeroFormatado = formatarNumeroSenha(novaSenha.numero, tipo)

      return NextResponse.json({
        success: true,
        data: {
          ...novaSenha,
          numero: numeroFormatado,
          called_at: novaSenha.chamada_em,
        },
      })
    }

    if (action === "chamar") {
      if (!id) {
        return NextResponse.json({ success: false, error: "ID da senha inválido" }, { status: 400 })
      }

      if (!guiche || typeof guiche !== "number" || guiche < 1 || guiche > 10) {
        return NextResponse.json({ success: false, error: "Número de guichê inválido (1-10)" }, { status: 400 })
      }

      const { data: senha, error } = await supabase
        .from("senhas")
        .update({
          status: "chamada",
          chamada_em: new Date().toISOString(),
          guiche,
        })
        .eq("id", id)
        .select()
        .single()

      if (error) throw error

      const numeroFormatado = formatarNumeroSenha(senha.numero, senha.tipo)

      return NextResponse.json({
        success: true,
        data: {
          ...senha,
          numero: numeroFormatado,
          called_at: senha.chamada_em,
        },
      })
    }

    if (action === "atender") {
      if (!id) {
        return NextResponse.json({ success: false, error: "ID da senha inválido" }, { status: 400 })
      }

      const { data: senha, error } = await supabase
        .from("senhas")
        .update({
          status: "atendida",
          finalizada_em: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single()

      if (error) throw error

      const numeroFormatado = formatarNumeroSenha(senha.numero, senha.tipo)

      return NextResponse.json({
        success: true,
        data: {
          ...senha,
          numero: numeroFormatado,
          called_at: senha.chamada_em,
        },
      })
    }

    return NextResponse.json({ success: false, error: "Ação inválida" }, { status: 400 })
  } catch (error) {
    console.error("[v0] Erro ao processar requisição:", error)
    return NextResponse.json({ success: false, error: "Erro interno do servidor" }, { status: 500 })
  }
}

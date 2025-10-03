import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import * as XLSX from "xlsx"

export const dynamic = "force-dynamic"

function formatarNumeroSenha(numero: number, tipo: "normal" | "preferencial"): string {
  const prefixo = tipo === "preferencial" ? "P" : "N"
  return `${prefixo}${String(numero).padStart(3, "0")}`
}

export async function GET(request: NextRequest) {
  try {
    console.log("[v0] === VERSÃO XLSX v2.0 === Iniciando geração de relatório Excel")
    const supabase = await createClient()

    // Buscar todas as senhas do dia
    const hoje = new Date()
    hoje.setHours(0, 0, 0, 0)

    console.log("[v0] Buscando senhas desde:", hoje.toISOString())

    const { data: senhas, error } = await supabase
      .from("senhas")
      .select("*")
      .gte("created_at", hoje.toISOString())
      .order("created_at", { ascending: true })

    if (error) {
      console.error("[v0] Erro ao buscar senhas:", error)
      throw error
    }

    console.log("[v0] Senhas encontradas:", senhas?.length || 0)

    const dadosExcel =
      senhas?.map((senha) => ({
        Número: formatarNumeroSenha(senha.numero, senha.tipo),
        Tipo: senha.tipo === "preferencial" ? "Preferencial" : "Normal",
        Status: senha.status === "aguardando" ? "Aguardando" : senha.status === "chamada" ? "Chamada" : "Atendida",
        Guichê: senha.guiche || "-",
        "Gerada em": new Date(senha.created_at).toLocaleString("pt-BR"),
        "Chamada em": senha.chamada_em ? new Date(senha.chamada_em).toLocaleString("pt-BR") : "-",
        "Finalizada em": senha.finalizada_em ? new Date(senha.finalizada_em).toLocaleString("pt-BR") : "-",
      })) || []

    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.json_to_sheet(dadosExcel)

    const columnWidths = [
      { wch: 10 }, // Número
      { wch: 15 }, // Tipo
      { wch: 12 }, // Status
      { wch: 10 }, // Guichê
      { wch: 20 }, // Gerada em
      { wch: 20 }, // Chamada em
      { wch: 20 }, // Finalizada em
    ]
    worksheet["!cols"] = columnWidths

    XLSX.utils.book_append_sheet(workbook, worksheet, "Relatório do Dia")

    const excelBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    const dataAtual = new Date().toLocaleDateString("pt-BR").replace(/\//g, "-")

    console.log("[v0] Arquivo Excel gerado com sucesso, tamanho:", excelBuffer.length, "bytes")

    try {
      const { error: settingsError } = await supabase.from("settings").upsert(
        {
          key: "ultimo_relatorio",
          value: { data: new Date().toISOString(), senhas: senhas?.length || 0 },
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: "key",
        },
      )

      if (settingsError) {
        console.error("[v0] Erro ao registrar relatório:", settingsError.message)
      } else {
        console.log("[v0] Relatório registrado com sucesso na tabela settings")
      }
    } catch (settingsErr) {
      console.error("[v0] Exceção ao registrar relatório:", settingsErr)
      // Não falhar a requisição se apenas o registro falhar
    }

    return new NextResponse(excelBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="relatorio-senhas-${dataAtual}.xlsx"`,
        "Content-Length": excelBuffer.length.toString(),
      },
    })
  } catch (error) {
    console.error("[v0] Erro ao gerar relatório Excel:", error)
    return NextResponse.json({ success: false, error: "Erro ao gerar relatório Excel" }, { status: 500 })
  }
}

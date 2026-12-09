import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  FORMAS_PAGAMENTO_LABELS,
  FormaPagamento,
  SERVICOS_LABELS,
  STATUS_FINANCEIRO_LABELS,
  StatusFinanceiro,
} from '@/types/pedidoModulo'

export const brlMoney = (v: number | null | undefined): string =>
  (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function fmtDataBr(d?: string | null): string {
  if (!d) return '-'
  const clean = d.slice(0, 10)
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : d
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function numeroPedidoLabel(p: any): string {
  return p.numero_pedido || `#${String(p.id || 0).padStart(4, '0')}`
}

async function carregarImagemDataUrl(url?: string | null): Promise<string | null> {
  if (!url) return null
  try {
    const resp = await fetch(url)
    if (!resp.ok) return null
    const blob = await resp.blob()
    return await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null)
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

async function carregarLogoMarca(): Promise<string | null> {
  return (await carregarImagemDataUrl('/logo.png')) || null
}

function desenharCabecalho(doc: jsPDF, titulo: string, subtitulo: string, numero: string, dataTexto: string, logoData: string | null): void {
  doc.setFillColor(12, 12, 14)
  doc.rect(0, 0, 210, 30, 'F')

  if (logoData) {
    try {
      doc.addImage(logoData, 'PNG', 14, 5, 20, 20)
    } catch {
      // ignora se logo não carregar
    }
  }

  const xText = logoData ? 38 : 14
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text(titulo, xText, 13)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(255, 196, 0)
  doc.text(subtitulo, xText, 21)

  doc.setTextColor(228, 228, 231)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text(numero, 196, 13, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(180, 180, 190)
  doc.text(dataTexto, 196, 21, { align: 'right' })
}

function adicionarRodape(doc: jsPDF, textoEsquerda: string): void {
  const totalPages = doc.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    doc.setDrawColor(228, 228, 231)
    doc.line(14, 285, 196, 285)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(120, 120, 130)
    doc.text(textoEsquerda, 14, 290)
    doc.text(`Página ${i} de ${totalPages}`, 196, 290, { align: 'right' })
  }
}

export function gerarTextoWhatsappPedido(p: any): string {
  const nome = p.cliente_nome || p.nome_cliente || 'Cliente'
  const numero = numeroPedidoLabel(p)
  const itens = Array.isArray(p.itens) ? p.itens : []

  const blocosItens = itens.map((it: any, idx: number) => {
    const srv = SERVICOS_LABELS[it.servico] || it.servico || '-'
    const linhas = [
      `${idx + 1}. *${it.nome_produto || 'Produto personalizado'}*${it.referencia_catalogo ? ` (${it.referencia_catalogo})` : ''}`,
      `Serviço: ${srv}`,
    ]
    if (it.tecido) linhas.push(`Tecido: ${it.tecido}`)
    linhas.push(`Quantidade: ${it.quantidade} peça(s)`)
    linhas.push(`Valor unitário: ${brlMoney(it.valor_unitario)}`)
    linhas.push(`Subtotal: ${brlMoney(it.subtotal)}`)
    return linhas.join('\n')
  })

  if (blocosItens.length === 0) {
    blocosItens.push([
      `*${p.titulo || 'Pedido Personalizado'}*`,
      `Serviço: ${SERVICOS_LABELS[p.servico_principal] || p.tipo_impressao || '-'}`,
      `Quantidade: ${p.quantidade_total || 1} peça(s)`,
      `Valor unitário: ${brlMoney(p.valor)}`,
      `Subtotal: ${brlMoney(p.valor)}`,
    ].join('\n'))
  }

  const total = Number(p.valor) || 0
  const pago = Number(p.valor_pago) || 0
  const entrada = Number(p.entrada_valor) > 0 ? Number(p.entrada_valor) : total * 0.5
  const saldo = pago > 0 ? Math.max(0, total - pago) : Math.max(0, total - entrada)
  const prazo = p.prazo ? fmtDataBr(p.prazo) : 'A combinar'
  const obs = p.observacoes?.trim() || 'Sem observações adicionais'

  return [
    `*ORÇAMENTO — CAMISETA DESIGN*`,
    ``,
    `Olá, ${nome}!`,
    ``,
    `Segue seu orçamento:`,
    ``,
    `Pedido: ${numero}`,
    ``,
    blocosItens.join('\n\n'),
    ``,
    `Valor total: ${brlMoney(total)}`,
    `Entrada: ${brlMoney(entrada)}`,
    `Saldo restante: ${brlMoney(saldo)}`,
    ``,
    `Prazo de entrega: ${prazo}`,
    ``,
    `Observações: ${obs}`,
    ``,
    `Obrigado pela preferência!`,
  ].join('\n')
}

export function abrirWhatsappComTexto(telefone: string | null | undefined, texto: string): void {
  const digits = String(telefone || '').replace(/\D/g, '')
  const fone = digits ? (digits.startsWith('55') ? digits : `55${digits}`) : ''
  const encoded = encodeURIComponent(texto)
  const url = fone ? `https://wa.me/${fone}?text=${encoded}` : `https://wa.me/?text=${encoded}`
  window.open(url, '_blank', 'noopener,noreferrer')
}

export async function gerarPdfOrcamentoComercial(p: any): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const logo = await carregarLogoMarca()
  const num = numeroPedidoLabel(p)

  desenharCabecalho(
    doc,
    'ORÇAMENTO COMERCIAL',
    'Camiseta Design · Estamparia & Confecção Personalizada',
    num,
    `Emitido em ${fmtDataBr(p.created_at || new Date().toISOString())}`,
    logo
  )

  let y = 37
  doc.setDrawColor(228, 228, 231)
  doc.setFillColor(248, 248, 250)
  doc.roundedRect(14, y, 182, 24, 2, 2, 'FD')

  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(113, 113, 122)
  doc.text('CLIENTE', 18, y + 6)
  doc.text('WHATSAPP', 108, y + 6)
  doc.text('VALIDADE DO ORÇAMENTO', 152, y + 6)

  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(24, 24, 27)
  doc.text(p.cliente_nome || p.nome_cliente || '-', 18, y + 12, { maxWidth: 85 })
  doc.text(p.cliente_whatsapp || p.whatsapp_cliente || '-', 108, y + 12)
  doc.text(p.orcamento_validade ? fmtDataBr(p.orcamento_validade) : '7 dias', 152, y + 12)

  doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(113, 113, 122)
  doc.text(`CPF/CNPJ: ${p.cliente_cpf_cnpj || '-'}   ·   PRAZO DE ENTREGA: ${fmtDataBr(p.prazo)}`, 18, y + 20)

  y += 30

  const itens = Array.isArray(p.itens) ? p.itens : []
  const body = itens.map((it: any, idx: number) => {
    const detalhes = [
      SERVICOS_LABELS[it.servico] || it.servico,
      it.tecido ? `Tecido: ${it.tecido}` : null,
      it.modelo ? `Modelo: ${it.modelo}` : null,
      it.cor ? `Cor: ${it.cor}` : null,
    ].filter(Boolean).join(' · ')
    return [
      String(idx + 1),
      `${it.nome_produto || 'Item'}${it.referencia_catalogo ? ` (${it.referencia_catalogo})` : ''}\n${detalhes}`,
      `${it.quantidade} un`,
      brlMoney(it.valor_unitario),
      brlMoney(it.subtotal),
    ]
  })

  autoTable(doc, {
    startY: y,
    head: [['#', 'Produto / Especificação', 'Qtd', 'Unitário', 'Subtotal']],
    body: body.length ? body : [['1', p.titulo || 'Serviço personalizado', `${p.quantidade_total || 1} un`, brlMoney(p.valor), brlMoney(p.valor)]],
    theme: 'grid',
    headStyles: { fillColor: [20, 20, 22], textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 3 },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 28, halign: 'right' },
      4: { cellWidth: 30, halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  })

  y = ((doc as any).lastAutoTable?.finalY ?? y + 30) + 6

  // Quadro de valores e condições
  doc.setFillColor(250, 250, 250)
  doc.setDrawColor(228, 228, 231)
  doc.roundedRect(110, y, 86, 36, 2, 2, 'FD')
  doc.setFontSize(8.5); doc.setTextColor(82, 82, 91)
  doc.text('Subtotal Produtos:', 114, y + 7)
  doc.text(brlMoney(p.subtotal_produtos ?? p.valor), 192, y + 7, { align: 'right' })
  doc.text('Desconto:', 114, y + 13)
  doc.text(`- ${brlMoney(p.desconto_calculado ?? 0)}`, 192, y + 13, { align: 'right' })
  doc.text('Frete / Urgência / Acrésc.:', 114, y + 19)
  doc.text(brlMoney((Number(p.frete) || 0) + (Number(p.taxa_urgencia) || 0) + (Number(p.outros_acrescimos) || 0)), 192, y + 19, { align: 'right' })

  doc.setFillColor(255, 196, 0)
  doc.rect(110, y + 23, 86, 13, 'F')
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(10, 10, 10)
  doc.text('VALOR TOTAL', 114, y + 31)
  doc.text(brlMoney(p.valor), 192, y + 31, { align: 'right' })

  // Condições à esquerda
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(24, 24, 27)
  doc.text('CONDIÇÕES DE PAGAMENTO', 14, y + 7)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(82, 82, 91)
  const entrada = Number(p.entrada_valor) > 0 ? Number(p.entrada_valor) : (Number(p.valor) || 0) * 0.5
  const forma = FORMAS_PAGAMENTO_LABELS[(p.forma_pagamento || 'pix') as FormaPagamento] || 'A combinar'
  doc.text(`Forma: ${forma}`, 14, y + 13)
  doc.text(`Entrada sugerida: ${brlMoney(entrada)}`, 14, y + 19)
  doc.text(`Saldo na entrega: ${brlMoney(Math.max(0, (Number(p.valor) || 0) - entrada))}`, 14, y + 25)

  if (p.observacoes) {
    const obsY = y + 44
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(113, 113, 122)
    doc.text('OBSERVAÇÕES', 14, obsY)
    doc.setFont('helvetica', 'normal'); doc.setTextColor(24, 24, 27)
    doc.text(String(p.observacoes), 14, obsY + 6, { maxWidth: 182 })
  }

  adicionarRodape(doc, `Camiseta Design · Orçamento ${num}`)
  doc.save(`orcamento_${num}.pdf`)
}

export async function gerarPdfPedidoConfirmado(p: any): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const logo = await carregarLogoMarca()
  const num = numeroPedidoLabel(p)

  desenharCabecalho(
    doc,
    'PEDIDO CONFIRMADO',
    'Camiseta Design · Comprovante de Pedido',
    num,
    `Prazo: ${fmtDataBr(p.prazo)}${p.horario_entrega ? ` às ${p.horario_entrega}` : ''}`,
    logo
  )

  let y = 37
  doc.setDrawColor(228, 228, 231); doc.setFillColor(248, 248, 250)
  doc.roundedRect(14, y, 182, 24, 2, 2, 'FD')
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(113, 113, 122)
  doc.text('CLIENTE', 18, y + 6)
  doc.text('WHATSAPP / CONTATO', 105, y + 6)
  doc.text('SITUAÇÃO FINANCEIRA', 152, y + 6)

  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(24, 24, 27)
  doc.text(p.cliente_nome || p.nome_cliente || '-', 18, y + 12, { maxWidth: 82 })
  doc.text(p.cliente_whatsapp || p.whatsapp_cliente || '-', 105, y + 12)
  doc.text(STATUS_FINANCEIRO_LABELS[(p.status_financeiro || 'aguardando_pagamento') as StatusFinanceiro] || '-', 152, y + 12)
  doc.setFontSize(8); doc.setTextColor(82, 82, 91)
  doc.text(`Total: ${brlMoney(p.valor)}   ·   Pago: ${brlMoney(p.valor_pago)}   ·   Saldo restante: ${brlMoney(p.saldo_restante ?? p.valor)}`, 18, y + 20)

  y += 30

  const itens = Array.isArray(p.itens) ? p.itens : []
  autoTable(doc, {
    startY: y,
    head: [['Produto', 'Serviço / Detalhes', 'Grade de Tamanhos', 'Qtd', 'Unit.', 'Subtotal']],
    body: itens.map((it: any) => {
      const gradeTxt = (it.grades || [])
        .map((g: any) => {
          const pares = Object.entries(g.tamanhos || {}).filter(([, q]) => Number(q) > 0).map(([t, q]) => `${t}:${q}`).join(' ')
          return pares ? `${g.modelo}: ${pares}` : null
        })
        .filter(Boolean)
        .join('\n') || '-'
      return [
        it.nome_produto || '-',
        [SERVICOS_LABELS[it.servico] || it.servico, it.tecido, it.cor].filter(Boolean).join(' · '),
        gradeTxt,
        `${it.quantidade}`,
        brlMoney(it.valor_unitario),
        brlMoney(it.subtotal),
      ]
    }),
    theme: 'grid',
    headStyles: { fillColor: [20, 20, 22], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2.5 },
    columnStyles: { 3: { halign: 'center', cellWidth: 14 }, 4: { halign: 'right', cellWidth: 22 }, 5: { halign: 'right', cellWidth: 24, fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  })

  y = ((doc as any).lastAutoTable?.finalY ?? y + 30) + 8

  const pagamentos = Array.isArray(p.pagamentos) ? p.pagamentos : []
  if (pagamentos.length > 0) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(24, 24, 27)
    doc.text('Histórico de Pagamentos', 14, y)
    autoTable(doc, {
      startY: y + 3,
      head: [['Data', 'Tipo', 'Forma', 'Valor', 'Observação']],
      body: pagamentos.map((pg: any) => [
        fmtDataBr(pg.data_pagamento),
        pg.tipo,
        FORMAS_PAGAMENTO_LABELS[pg.forma_pagamento as FormaPagamento] || pg.forma_pagamento,
        brlMoney(pg.valor),
        pg.observacao || '-',
      ]),
      theme: 'grid',
      headStyles: { fillColor: [55, 65, 81], textColor: 255, fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2 },
      margin: { left: 14, right: 14 },
    })
    y = ((doc as any).lastAutoTable?.finalY ?? y + 20) + 8
  }

  const pers = Array.isArray(p.personalizacoes) ? p.personalizacoes : []
  if (pers.length > 0) {
    if (y > 235) { doc.addPage(); y = 20 }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(24, 24, 27)
    doc.text(`Personalizações (${pers.length} registro(s))`, 14, y)
    autoTable(doc, {
      startY: y + 3,
      head: [['#', 'Nome', 'Nº', 'Tam.', 'Modelo', 'Qtd', 'Obs.']],
      body: pers.map((r: any, idx: number) => [String(idx + 1), r.nome || '-', r.numero || '-', r.tamanho || '-', r.modelo || '-', String(r.quantidade || 1), r.observacoes || '-']),
      theme: 'grid',
      headStyles: { fillColor: [24, 24, 27], textColor: 255, fontSize: 7.5 },
      styles: { fontSize: 7.5, cellPadding: 2 },
      margin: { left: 14, right: 14 },
    })
  }

  adicionarRodape(doc, `Camiseta Design · Pedido Confirmado ${num}`)
  doc.save(`pedido_${num}.pdf`)
}

export async function gerarPdfOrdemProducaoPedido(p: any, exibirValores = false): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const logo = await carregarLogoMarca()
  const num = numeroPedidoLabel(p)

  desenharCabecalho(
    doc,
    'ORDEM DE PRODUÇÃO INTERNA',
    `Pedido ${num} · Total: ${p.quantidade_total || 0} peça(s)`,
    (p.prioridade || 'normal').toUpperCase(),
    `Prazo: ${fmtDataBr(p.prazo)}${p.horario_entrega ? ` ${p.horario_entrega}` : ''}`,
    logo
  )

  let y = 37
  doc.setDrawColor(228, 228, 231); doc.setFillColor(248, 248, 250)
  doc.roundedRect(14, y, 182, 22, 2, 2, 'FD')
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(113, 113, 122)
  doc.text('CLIENTE', 18, y + 6)
  doc.text('SERVIÇO PRINCIPAL', 95, y + 6)
  doc.text('RESPONSÁVEL / ATENDENTE', 148, y + 6)

  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(24, 24, 27)
  doc.text(p.cliente_nome || p.nome_cliente || '-', 18, y + 13, { maxWidth: 74 })
  doc.text(SERVICOS_LABELS[p.servico_principal] || p.tipo_impressao || '-', 95, y + 13, { maxWidth: 48 })
  doc.text(p.atendente_nome || '-', 148, y + 13, { maxWidth: 44 })
  y += 28

  const itens = Array.isArray(p.itens) ? p.itens : []
  const head = exibirValores
    ? [['Produto', 'Tecido / Cor', 'Modelo / Gola / Manga', 'Grade de Tamanhos', 'Qtd', 'Valor']]
    : [['Produto', 'Tecido / Cor', 'Modelo / Gola / Manga', 'Grade de Tamanhos', 'Qtd']]

  const body = itens.map((it: any) => {
    const gradeTxt = (it.grades || [])
      .map((g: any) => {
        const pares = Object.entries(g.tamanhos || {}).filter(([, q]) => Number(q) > 0).map(([t, q]) => `${t}:${q}`).join('  ')
        return pares ? `${g.modelo}: ${pares}` : null
      })
      .filter(Boolean)
      .join('\n') || '-'
    const row = [
      `${it.nome_produto || '-'}\n(${SERVICOS_LABELS[it.servico] || it.servico})`,
      [it.tecido, it.cor].filter(Boolean).join(' / ') || '-',
      [it.modelo, it.gola, it.manga].filter(Boolean).join(' · ') || '-',
      gradeTxt,
      String(it.quantidade),
    ]
    if (exibirValores) row.push(brlMoney(it.subtotal))
    return row
  })

  autoTable(doc, {
    startY: y,
    head,
    body,
    theme: 'grid',
    headStyles: { fillColor: [24, 24, 27], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2.5 },
    margin: { left: 14, right: 14 },
  })

  y = ((doc as any).lastAutoTable?.finalY ?? y + 30) + 6

  // Arte aprovada preview se houver
  const arteUrl = p.arte_ativa?.preview_url || p.arte_ativa?.arquivo_url || p.capa_url
  if (arteUrl) {
    const imgData = await carregarImagemDataUrl(arteUrl)
    if (imgData) {
      if (y > 220) { doc.addPage(); y = 20 }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(24, 24, 27)
      doc.text(`Arte de Referência / Aprovada (${p.status_arte || 'aguardando'})`, 14, y)
      try {
        doc.addImage(imgData, 'JPEG', 14, y + 3, 45, 45)
        y += 52
      } catch {
        y += 8
      }
    }
  }

  if (p.observacoes) {
    if (y > 250) { doc.addPage(); y = 20 }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(24, 24, 27)
    doc.text('Observações Técnicas:', 14, y)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5)
    doc.text(String(p.observacoes), 14, y + 5, { maxWidth: 182 })
    y += 16
  }

  const pers = Array.isArray(p.personalizacoes) ? p.personalizacoes : []
  if (pers.length > 0) {
    if (y > 220) { doc.addPage(); y = 20 }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(24, 24, 27)
    doc.text('Lista de Nomes e Números para Produção', 14, y)
    autoTable(doc, {
      startY: y + 3,
      head: [['#', 'Nome', 'Número', 'Tamanho', 'Modelo', 'Qtd', 'Observações']],
      body: pers.map((r: any, idx: number) => [String(idx + 1), r.nome || '-', r.numero || '-', r.tamanho || '-', r.modelo || '-', String(r.quantidade || 1), r.observacoes || '-']),
      theme: 'grid',
      headStyles: { fillColor: [24, 24, 27], textColor: 255, fontSize: 7.5 },
      styles: { fontSize: 7.5, cellPadding: 2 },
      margin: { left: 14, right: 14 },
    })
  }

  adicionarRodape(doc, `Camiseta Design · Ordem de Produção Interna · ${num}`)
  doc.save(`ordem_producao_${num}.pdf`)
}

export async function gerarPdfFichaEmbalagem(pedidos: any[], conferidoPor = '', mostrarPagamento = true): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const lista = Array.isArray(pedidos) ? pedidos : [pedidos]

  lista.forEach((p, idx) => {
    if (idx > 0 && idx % 2 === 0) doc.addPage()
    const topY = (idx % 2) === 0 ? 14 : 154
    const num = numeroPedidoLabel(p)

    doc.setDrawColor(40, 40, 45)
    doc.setFillColor(252, 252, 253)
    doc.roundedRect(14, topY, 182, 126, 3, 3, 'FD')

    doc.setFillColor(18, 18, 20)
    doc.rect(14, topY, 182, 16, 'F')
    doc.setTextColor(255, 196, 0)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11)
    doc.text(`FICHA DE EMBALAGEM · ${num}`, 19, topY + 10)
    doc.setTextColor(255, 255, 255); doc.setFontSize(9.5)
    doc.text(`ENTREGA: ${fmtDataBr(p.prazo)}`, 191, topY + 10, { align: 'right' })

    doc.setTextColor(24, 24, 27); doc.setFontSize(10)
    doc.text(`Cliente: ${p.cliente_nome || p.nome_cliente || '-'}`, 19, topY + 24, { maxWidth: 120 })
    doc.setFont('helvetica', 'bold')
    doc.text(`TOTAL: ${p.quantidade_total || 0} PEÇAS`, 191, topY + 24, { align: 'right' })

    // Resumo de grade compacta
    const gradeMapa: Record<string, number> = {}
    ;(p.itens || []).forEach((it: any) => {
      ;(it.grades || []).forEach((g: any) => {
        Object.entries(g.tamanhos || {}).forEach(([tam, q]) => {
          const n = Number(q) || 0
          if (n > 0) gradeMapa[tam] = (gradeMapa[tam] || 0) + n
        })
      })
    })
    const gradeResumo = Object.entries(gradeMapa).map(([t, q]) => `${t}: ${q}`).join('   |   ') || `Qtd total: ${p.quantidade_total || 0}`

    doc.setFillColor(244, 244, 245)
    doc.rect(19, topY + 30, 172, 26, 'F')
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(113, 113, 122)
    doc.text('GRADE DE TAMANHOS', 22, topY + 36)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(24, 24, 27)
    doc.text(gradeResumo, 22, topY + 44, { maxWidth: 165 })

    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(63, 63, 70)
    doc.text(`Conferido por: ${conferidoPor || '___________________________'}`, 19, topY + 72)

    if (mostrarPagamento) {
      const sit = STATUS_FINANCEIRO_LABELS[(p.status_financeiro || 'aguardando_pagamento') as StatusFinanceiro] || 'Aguardando pagamento'
      const saldo = Number(p.saldo_restante ?? p.valor ?? 0)
      doc.setFont('helvetica', 'bold'); doc.setTextColor(24, 24, 27)
      doc.text(`Pagamento: ${sit}${saldo > 0 ? ` (Saldo restante: ${brlMoney(saldo)})` : ' (Quitado)'}`, 19, topY + 82)
    }

    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(113, 113, 122)
    doc.text(`Produto(s): ${(p.itens || []).map((i: any) => i.nome_produto).join(', ') || p.titulo || '-'}`, 19, topY + 96, { maxWidth: 172 })
    doc.text('Camiseta Design · Obrigado pela preferência!', 19, topY + 118)
  })

  const nomeArq = lista.length === 1 ? `ficha_embalagem_${numeroPedidoLabel(lista[0])}.pdf` : `fichas_embalagem_lote_${lista.length}.pdf`
  doc.save(nomeArq)
}

export function exportarPedidosCsv(pedidos: any[]): void {
  const cabecalho = ['Numero', 'Tipo', 'Cliente', 'Telefone', 'Servico', 'Qtd Pecas', 'Valor Total', 'Valor Pago', 'Saldo Restante', 'Data Pedido', 'Prazo Entrega', 'Status Financeiro', 'Status Producao']
  const linhas = pedidos.map((p) => [
    numeroPedidoLabel(p),
    p.tipo_registro === 'orcamento' ? 'Orçamento' : 'Pedido',
    p.cliente_nome || p.nome_cliente || '',
    p.cliente_whatsapp || p.whatsapp_cliente || '',
    SERVICOS_LABELS[p.servico_principal] || p.tipo_impressao || '',
    String(p.quantidade_total || 0),
    (Number(p.valor) || 0).toFixed(2).replace('.', ','),
    (Number(p.valor_pago) || 0).toFixed(2).replace('.', ','),
    (Number(p.saldo_restante ?? p.valor) || 0).toFixed(2).replace('.', ','),
    fmtDataBr(p.created_at),
    fmtDataBr(p.prazo),
    STATUS_FINANCEIRO_LABELS[(p.status_financeiro || 'aguardando_pagamento') as StatusFinanceiro] || '',
    p.status_producao || p.status || '',
  ])

  const csv = [cabecalho, ...linhas]
    .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';'))
    .join('\n')

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `relatorio_pedidos_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

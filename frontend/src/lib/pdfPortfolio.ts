import jsPDF from 'jspdf'
import QRCode from 'qrcode'
import { PortfolioItem } from '@/services/api'
import { formatarReferenciaProjeto } from '@/lib/portfolioConfig'
import { resolveMediaUrl } from '@/lib/url'

export interface DadosContatoPdf {
  empresaNome?: string
  whatsapp?: string
  instagram?: string
  email?: string
  site?: string
  mensagem?: string
}

export interface OpcoesCatalogoPdf {
  itens: PortfolioItem[]
  titulo?: string
  subtitulo?: string
  capaSelo?: string
  capaApresentacao?: string
  logoUrl?: string
  projetosPorPagina?: 1 | 2 | 4
  incluirQrCode?: boolean
  contato?: DadosContatoPdf
  onProgresso?: (porcentagem: number, mensagem: string) => void
}

export interface ImagemCarregada {
  base64: string
  width: number
  height: number
  format: 'JPEG' | 'PNG'
}

function hexParaRgb(hex: string): [number, number, number] {
  if (!hex || typeof hex !== 'string') return [255, 196, 0]
  const clean = hex.replace('#', '').trim()
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 0
    const g = parseInt(clean[1] + clean[1], 16) || 0
    const b = parseInt(clean[2] + clean[2], 16) || 0
    return [r, g, b]
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.substring(0, 2), 16) || 0
    const g = parseInt(clean.substring(2, 4), 16) || 0
    const b = parseInt(clean.substring(4, 6), 16) || 0
    return [r, g, b]
  }
  return [255, 196, 0]
}

async function carregarImagemComDimensoes(
  url: string,
  preferPng = false
): Promise<ImagemCarregada | null> {
  if (!url) return null
  const resolved = resolveMediaUrl(url)

  return new Promise<ImagemCarregada | null>((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const origW = img.naturalWidth || img.width || 800
        const origH = img.naturalHeight || img.height || 600
        const maxDim = 1400
        let w = origW
        let h = origH

        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w)
            w = maxDim
          } else {
            w = Math.round((w * maxDim) / h)
            h = maxDim
          }
        }

        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve(null)

        if (!preferPng) {
          ctx.fillStyle = '#0B0B0E'
          ctx.fillRect(0, 0, w, h)
        }
        ctx.drawImage(img, 0, 0, w, h)

        const format = preferPng ? 'PNG' : 'JPEG'
        const base64 = preferPng
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', 0.9)

        resolve({ base64, width: origW, height: origH, format })
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => {
      fetch(resolved, { mode: 'cors' })
        .then((res) => res.blob())
        .then((blob) => {
          const reader = new FileReader()
          reader.onloadend = () => {
            const b64 = reader.result as string
            const fallbackImg = new Image()
            fallbackImg.onload = () => {
              resolve({
                base64: b64,
                width: fallbackImg.naturalWidth || 800,
                height: fallbackImg.naturalHeight || 600,
                format: preferPng ? 'PNG' : 'JPEG',
              })
            }
            fallbackImg.onerror = () => resolve(null)
            fallbackImg.src = b64
          }
          reader.onerror = () => resolve(null)
          reader.readAsDataURL(blob)
        })
        .catch(() => resolve(null))
    }
    img.src = resolved
  })
}

async function gerarQrDataUrl(url: string): Promise<string | null> {
  if (!url) return null
  try {
    return await QRCode.toDataURL(url, {
      width: 240,
      margin: 1,
      color: {
        dark: '#080808',
        light: '#FFFFFF',
      },
    })
  } catch {
    return null
  }
}

function desenharImagemContida(
  doc: jsPDF,
  img: ImagemCarregada,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
) {
  const imgRatio = img.width / img.height
  const boxRatio = boxW / boxH

  let renderW = boxW
  let renderH = boxH

  if (imgRatio > boxRatio) {
    renderW = boxW
    renderH = boxW / imgRatio
  } else {
    renderH = boxH
    renderW = boxH * imgRatio
  }

  const renderX = boxX + (boxW - renderW) / 2
  const renderY = boxY + (boxH - renderH) / 2

  doc.addImage(img.base64, img.format, renderX, renderY, renderW, renderH, undefined, 'FAST')
}

function desenharCabecalhoInterno(
  doc: jsPDF,
  tituloSecao: string,
  empresaNome: string,
  logoImg?: ImagemCarregada | null
) {
  doc.setFillColor(12, 12, 14)
  doc.rect(0, 0, 210, 16, 'F')

  doc.setFillColor(255, 196, 0)
  doc.rect(0, 15.4, 210, 0.6, 'F')

  let textX = 12
  if (logoImg) {
    try {
      desenharImagemContida(doc, logoImg, 12, 3, 14, 10)
      textX = 28
    } catch {
      textX = 12
    }
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(255, 196, 0)
  doc.text(empresaNome.toUpperCase(), textX, 10.2)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(161, 161, 170)
  doc.text(tituloSecao, 198, 10.2, { align: 'right' })
}

function desenharRodapeInterno(
  doc: jsPDF,
  paginaAtual: number,
  totalPaginas: number,
  whatsapp?: string,
  site?: string
) {
  const y = 285

  doc.setDrawColor(38, 38, 44)
  doc.setLineWidth(0.3)
  doc.line(12, y, 198, y)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(255, 196, 0)
  const parts = []
  if (whatsapp) parts.push(`WHATSAPP: ${whatsapp}`)
  if (site) parts.push(site.replace(/^https?:\/\//, ''))
  const contatoTexto =
    parts.length > 0
      ? parts.join('   •   ')
      : 'PORTFÓLIO CRIATIVO — ARTES PROFISSIONAIS PRONTAS PARA PRODUÇÃO'
  doc.text(contatoTexto, 12, y + 6)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(113, 113, 122)
  doc.text(`Página ${paginaAtual} de ${totalPaginas}`, 198, y + 6, { align: 'right' })
}

/**
 * Gera um PDF Premium do Portfólio (SEM preços comerciais), com capa personalizável,
 * logomarca, projetos por página configurável (1, 2 ou 4) e QR Code para o site.
 */
export async function gerarPdfCatalogo(opcoes: OpcoesCatalogoPdf): Promise<jsPDF> {
  const {
    itens,
    titulo = 'Portfólio Oficial de Projetos & Estampas',
    subtitulo = 'Design especializado para uniformes esportivos, fardamentos, abadás e coleções',
    capaSelo = 'PORTFÓLIO CRIATIVO • CAMISETA DESIGN',
    capaApresentacao = 'Desenvolvemos estampas profissionais com identidade visual exclusiva, simulação realista e fechamento técnico em curvas (CMYK 300 DPI) prontos para produção em sublimação, serigrafia, DTF e bordado.',
    logoUrl = '/logo.svg',
    projetosPorPagina = 2,
    incluirQrCode = true,
    contato = {},
    onProgresso,
  } = opcoes

  const empresaNome = contato.empresaNome || 'Camiseta Design'
  const whatsappNum = contato.whatsapp || ''
  const siteUrl = contato.site || `${window.location.origin}/portfolio`

  onProgresso?.(5, 'Preparando logomarca e QR Code...')

  const [logoImg, qrDataUrl] = await Promise.all([
    carregarImagemComDimensoes(logoUrl, true),
    incluirQrCode ? gerarQrDataUrl(siteUrl) : Promise.resolve(null),
  ])

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  // ── 1. CAPA PRINCIPAL ───────────────────────────────────────────────────────
  doc.setFillColor(8, 8, 8)
  doc.rect(0, 0, 210, 297, 'F')

  doc.setDrawColor(255, 196, 0)
  doc.setLineWidth(0.5)
  doc.roundedRect(8, 8, 194, 281, 3, 3, 'D')

  doc.setDrawColor(32, 32, 38)
  doc.setLineWidth(0.25)
  doc.roundedRect(10, 10, 190, 277, 2, 2, 'D')

  // Logo na capa
  let yCapa = 26
  if (logoImg) {
    try {
      desenharImagemContida(doc, logoImg, 20, 20, 32, 22)
      yCapa = 50
    } catch {
      yCapa = 26
    }
  }

  // Barra amarela esportiva
  doc.setFillColor(255, 196, 0)
  doc.rect(20, yCapa, 46, 1.5, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(255, 196, 0)
  doc.text(capaSelo.toUpperCase(), 20, yCapa + 8)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(26)
  doc.setTextColor(255, 255, 255)
  doc.text(empresaNome.toUpperCase(), 20, yCapa + 21)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.setTextColor(228, 228, 231)
  doc.text(titulo, 20, yCapa + 33, { maxWidth: 170 })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(161, 161, 170)
  doc.text(subtitulo, 20, yCapa + 46, { maxWidth: 170 })

  // 3 Blocos de Posicionamento (sem preços!)
  const yStats = yCapa + 62
  const wCard = 53
  const hCard = 23

  const statsBoxes = [
    { val: `${itens.length}`, desc: 'Projetos Selecionados' },
    { val: '100% Curvas', desc: 'Pronto para Produção' },
    { val: 'Estúdio B2B', desc: 'Para Marcas & Confecções' },
  ]
  statsBoxes.forEach((sb, idx) => {
    const x = 20 + idx * 58.5
    doc.setFillColor(18, 18, 22)
    doc.setDrawColor(38, 38, 44)
    doc.roundedRect(x, yStats, wCard, hCard, 2, 2, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.setTextColor(255, 196, 0)
    doc.text(sb.val, x + 5, yStats + 10)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(212, 212, 216)
    doc.text(sb.desc, x + 5, yStats + 17)
  })

  // Bloco Apresentação
  const yCentral = yStats + 31
  doc.setFillColor(16, 16, 20)
  doc.setDrawColor(40, 40, 46)
  doc.roundedRect(20, yCentral, 170, 48, 3, 3, 'FD')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(255, 255, 255)
  doc.text('CRIATIVIDADE QUE VESTE IDENTIDADE', 28, yCentral + 12)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(180, 180, 188)
  doc.text(capaApresentacao, 28, yCentral + 21, { maxWidth: 154, lineHeightFactor: 1.45 })

  // Caixa de Contato + QR Code na Capa
  const yContato = 212
  doc.setFillColor(18, 18, 22)
  doc.setDrawColor(255, 196, 0)
  doc.roundedRect(20, yContato, 170, 52, 3, 3, 'FD')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(255, 196, 0)
  doc.text('CONTATO & PARCERIAS PARA CONFECÇÕES', 28, yContato + 11)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(244, 244, 245)
  let yInfo = yContato + 20
  if (whatsappNum) {
    doc.text(`WhatsApp: ${whatsappNum}`, 28, yInfo)
    yInfo += 6.5
  }
  if (contato.instagram) {
    doc.text(`Instagram: @${contato.instagram.replace('@', '')}`, 28, yInfo)
    yInfo += 6.5
  }
  if (contato.email) {
    doc.text(`E-mail: ${contato.email}`, 28, yInfo)
    yInfo += 6.5
  }
  if (siteUrl) {
    doc.setTextColor(255, 196, 0)
    doc.text(siteUrl.replace(/^https?:\/\//, ''), 28, yInfo, { maxWidth: 112 })
    doc.link(28, yInfo - 4, 110, 6, { url: siteUrl })
  }

  if (qrDataUrl) {
    doc.setFillColor(255, 255, 255)
    doc.roundedRect(150, yContato + 7, 32, 32, 2, 2, 'F')
    doc.addImage(qrDataUrl, 'PNG', 151.5, yContato + 8.5, 29, 29)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.5)
    doc.setTextColor(200, 200, 205)
    doc.text('ACESSE O SITE', 166, yContato + 45, { align: 'center' })
    doc.link(150, yContato + 7, 32, 38, { url: siteUrl })
  }

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(100, 100, 110)
  doc.text(
    `Emitido em ${new Date().toLocaleDateString('pt-BR')} • ${empresaNome}`,
    105,
    277,
    { align: 'center' }
  )

  // ── 2. CARREGAMENTO DAS IMAGENS DOS PROJETOS ───────────────────────────────
  onProgresso?.(18, 'Carregando imagens dos projetos em alta definição...')
  const imagensCarregadas: (ImagemCarregada | null)[] = []

  for (let i = 0; i < itens.length; i++) {
    const item = itens[i]
    const url = item.imagem_principal || item.galeria?.[0] || ''
    const imgObj = await carregarImagemComDimensoes(url)
    imagensCarregadas.push(imgObj)
    const progressoAtual = Math.round(18 + ((i + 1) / itens.length) * 52)
    onProgresso?.(progressoAtual, `Processando projeto ${i + 1} de ${itens.length}...`)
  }

  // ── 3. PÁGINAS DE PROJETOS (1, 2 ou 4 por página — SEM PREÇOS) ─────────────
  const perPage = [1, 2, 4].includes(projetosPorPagina) ? projetosPorPagina : 2
  const totalPaginasProjetos = Math.ceil(itens.length / perPage)
  const totalPaginasFinal = 1 + totalPaginasProjetos + 1

  for (let p = 0; p < totalPaginasProjetos; p++) {
    doc.addPage('a4', 'portrait')
    const paginaNumero = p + 2

    doc.setFillColor(8, 8, 8)
    doc.rect(0, 0, 210, 297, 'F')

    desenharCabecalhoInterno(doc, 'PORTFÓLIO DE PROJETOS', empresaNome, logoImg)
    desenharRodapeInterno(doc, paginaNumero, totalPaginasFinal, whatsappNum, siteUrl)

    const itensDaPagina = itens.slice(p * perPage, (p + 1) * perPage)

    if (perPage === 1) {
      const item = itensDaPagina[0]
      const imgObj = imagensCarregadas[p]
      const refCode = formatarReferenciaProjeto(item)

      // Card grande único
      doc.setFillColor(20, 20, 24)
      doc.setDrawColor(40, 40, 46)
      doc.roundedRect(12, 22, 186, 255, 3, 3, 'FD')

      doc.setFillColor(10, 10, 12)
      doc.roundedRect(16, 26, 178, 152, 2, 2, 'F')
      if (imgObj) {
        desenharImagemContida(doc, imgObj, 18, 28, 174, 148)
      }

      // Badge Referência
      doc.setFillColor(255, 196, 0)
      doc.roundedRect(18, 28, 26, 6.5, 1, 1, 'F')
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.setTextColor(0, 0, 0)
      doc.text(refCode, 31, 32.5, { align: 'center' })

      let curY = 188
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.setTextColor(255, 196, 0)
      doc.text(
        `${item.categoria.toUpperCase()}  •  ${(item.servico || 'DESIGN PERSONALIZADO').toUpperCase()}`,
        18,
        curY
      )
      curY += 8

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(16)
      doc.setTextColor(255, 255, 255)
      doc.text(item.titulo, 18, curY, { maxWidth: 174 })
      curY += 8

      if (item.subtitulo) {
        doc.setFont('helvetica', 'italic')
        doc.setFontSize(9.5)
        doc.setTextColor(180, 180, 188)
        doc.text(item.subtitulo, 18, curY, { maxWidth: 174 })
        curY += 9
      }

      if (item.descricao) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8.5)
        doc.setTextColor(161, 161, 170)
        const desc = item.descricao.length > 340 ? item.descricao.substring(0, 337) + '...' : item.descricao
        doc.text(desc, 18, curY, { maxWidth: 174, lineHeightFactor: 1.4 })
        curY += 22
      }

      // Ficha técnica resumida
      const specs = [
        item.tecnica ? `Técnica: ${item.tecnica}` : null,
        item.tecido ? `Tecido: ${item.tecido}` : null,
        item.data_projeto || item.ano ? `Data: ${item.data_projeto || item.ano}` : null,
      ].filter(Boolean) as string[]

      if (specs.length > 0) {
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8)
        doc.setTextColor(228, 228, 231)
        doc.text(specs.join('   |   '), 18, 267, { maxWidth: 174 })
      }
    } else if (perPage === 2) {
      itensDaPagina.forEach((item, idxNaPagina) => {
        const idxGlobal = p * 2 + idxNaPagina
        const imagemObj = imagensCarregadas[idxGlobal]
        const refCode = formatarReferenciaProjeto(item)

        const cardY = 22 + idxNaPagina * 130
        const cardW = 186
        const cardH = 124

        doc.setFillColor(20, 20, 24)
        doc.setDrawColor(40, 40, 46)
        doc.setLineWidth(0.4)
        doc.roundedRect(12, cardY, cardW, cardH, 3, 3, 'FD')

        doc.setFillColor(255, 196, 0)
        doc.roundedRect(12, cardY, 2.5, cardH, 1, 1, 'F')

        const imgBoxX = 17
        const imgBoxY = cardY + 6
        const imgBoxW = 90
        const imgBoxH = 112

        doc.setFillColor(10, 10, 12)
        doc.setDrawColor(32, 32, 38)
        doc.roundedRect(imgBoxX, imgBoxY, imgBoxW, imgBoxH, 2, 2, 'FD')

        if (imagemObj) {
          desenharImagemContida(doc, imagemObj, imgBoxX + 2, imgBoxY + 2, imgBoxW - 4, imgBoxH - 4)
        }

        doc.setFillColor(255, 196, 0)
        doc.roundedRect(imgBoxX + 2, imgBoxY + 2, 22, 5.5, 1, 1, 'F')
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(7)
        doc.setTextColor(0, 0, 0)
        doc.text(refCode, imgBoxX + 13, imgBoxY + 5.8, { align: 'center' })

        const infoX = 112
        const infoW = 82
        let curY = cardY + 12

        doc.setFont('helvetica', 'bold')
        doc.setFontSize(7)
        doc.setTextColor(255, 196, 0)
        doc.text(
          `${(item.categoria || 'PROJETO').toUpperCase()}  •  ${(item.servico || 'DESIGN').toUpperCase()}`,
          infoX,
          curY,
          { maxWidth: infoW }
        )
        curY += 7

        doc.setFont('helvetica', 'bold')
        doc.setFontSize(12)
        doc.setTextColor(255, 255, 255)
        doc.text(item.titulo, infoX, curY, { maxWidth: infoW })
        curY += 9

        if (item.subtitulo) {
          doc.setFont('helvetica', 'italic')
          doc.setFontSize(7.5)
          doc.setTextColor(180, 180, 188)
          doc.text(item.subtitulo, infoX, curY, { maxWidth: infoW, lineHeightFactor: 1.25 })
          curY += 9
        }

        if (item.descricao) {
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(7)
          doc.setTextColor(150, 150, 158)
          const descTexto = item.descricao.length > 150 ? item.descricao.substring(0, 147) + '...' : item.descricao
          doc.text(descTexto, infoX, curY, { maxWidth: infoW, lineHeightFactor: 1.3 })
          curY += 16
        }

        // Especificações técnicas sem preço
        const fBoxW = 39
        const fBoxH = 11
        if (item.tecido || item.tecnica) {
          doc.setFillColor(26, 26, 32)
          doc.setDrawColor(42, 42, 48)
          doc.roundedRect(infoX, curY, fBoxW, fBoxH, 1.5, 1.5, 'FD')
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(5.5)
          doc.setTextColor(130, 130, 140)
          doc.text('TECIDO', infoX + 2.5, curY + 3.8)
          doc.setFontSize(6.8)
          doc.setTextColor(244, 244, 245)
          doc.text(item.tecido || 'Sob consulta', infoX + 2.5, curY + 8.5, { maxWidth: 34 })

          doc.setFillColor(26, 26, 32)
          doc.setDrawColor(42, 42, 48)
          doc.roundedRect(infoX + 43, curY, fBoxW, fBoxH, 1.5, 1.5, 'FD')
          doc.setFontSize(5.5)
          doc.setTextColor(130, 130, 140)
          doc.text('TÉCNICA', infoX + 45.5, curY + 3.8)
          doc.setFontSize(6.8)
          doc.setTextColor(244, 244, 245)
          doc.text(item.tecnica || 'Personalizado', infoX + 45.5, curY + 8.5, { maxWidth: 34 })
          curY += 15
        }

        if (item.cores && item.cores.length > 0) {
          let colorX = infoX
          item.cores.slice(0, 4).forEach((corHex) => {
            const [r, g, b] = hexParaRgb(corHex)
            doc.setFillColor(r, g, b)
            doc.setDrawColor(255, 255, 255)
            doc.setLineWidth(0.2)
            doc.circle(colorX + 2.5, curY + 2, 2.5, 'FD')
            colorX += 7.5
          })
        }
      })
    } else {
      // 4 por página (Grade 2x2)
      itensDaPagina.forEach((item, idxNaPagina) => {
        const idxGlobal = p * 4 + idxNaPagina
        const imagemObj = imagensCarregadas[idxGlobal]
        const refCode = formatarReferenciaProjeto(item)

        const col = idxNaPagina % 2
        const row = Math.floor(idxNaPagina / 2)
        const cardX = 12 + col * 95
        const cardY = 22 + row * 130
        const cardW = 91
        const cardH = 125

        doc.setFillColor(20, 20, 24)
        doc.setDrawColor(40, 40, 46)
        doc.roundedRect(cardX, cardY, cardW, cardH, 2.5, 2.5, 'FD')

        doc.setFillColor(10, 10, 12)
        doc.roundedRect(cardX + 3, cardY + 3, cardW - 6, 82, 2, 2, 'F')

        if (imagemObj) {
          desenharImagemContida(doc, imagemObj, cardX + 4, cardY + 4, cardW - 8, 80)
        }

        doc.setFillColor(255, 196, 0)
        doc.roundedRect(cardX + 4, cardY + 4, 20, 5, 1, 1, 'F')
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(6.5)
        doc.setTextColor(0, 0, 0)
        doc.text(refCode, cardX + 14, cardY + 7.5, { align: 'center' })

        doc.setFont('helvetica', 'bold')
        doc.setFontSize(6.5)
        doc.setTextColor(255, 196, 0)
        doc.text(
          `${item.categoria.toUpperCase()} • ${(item.servico || 'DESIGN').toUpperCase()}`,
          cardX + 4,
          cardY + 92,
          { maxWidth: cardW - 8 }
        )

        doc.setFont('helvetica', 'bold')
        doc.setFontSize(10)
        doc.setTextColor(255, 255, 255)
        doc.text(item.titulo, cardX + 4, cardY + 99, { maxWidth: cardW - 8 })

        if (item.tecnica || item.tecido) {
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(7)
          doc.setTextColor(161, 161, 170)
          const metaStr = [item.tecnica, item.tecido].filter(Boolean).join(' · ')
          doc.text(metaStr, cardX + 4, cardY + 114, { maxWidth: cardW - 8 })
        }
      })
    }
  }

  // ── 4. CONTRACAPA (B2B Confecções + QR Code) ───────────────────────────────
  onProgresso?.(92, 'Finalizando contracapa e QR Code...')
  doc.addPage('a4', 'portrait')

  doc.setFillColor(8, 8, 8)
  doc.rect(0, 0, 210, 297, 'F')

  doc.setDrawColor(255, 196, 0)
  doc.setLineWidth(0.45)
  doc.roundedRect(8, 8, 194, 281, 3, 3, 'D')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.setTextColor(255, 255, 255)
  doc.text('VOCÊ PRODUZ.', 105, 42, { align: 'center' })
  doc.setTextColor(255, 196, 0)
  doc.text('A GENTE CRIA.', 105, 53, { align: 'center' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(180, 180, 188)
  doc.text(
    'Terceirize suas artes e tenha mais tempo para focar nas vendas e na produção. Desenvolvemos estampas personalizadas conforme a necessidade da sua confecção.',
    105,
    66,
    { align: 'center', maxWidth: 160 }
  )

  const servicosParceria = [
    'Criação de artes para sublimação total',
    'Desenvolvimento de uniformes esportivos e fardamentos',
    'Desenvolvimento de abadás e eventos',
    'Vetorização de logotipos e criação de mascotes',
  ]

  let ySrv = 86
  servicosParceria.forEach((srv, idx) => {
    doc.setFillColor(20, 20, 24)
    doc.setDrawColor(38, 38, 44)
    doc.roundedRect(25, ySrv, 160, 18, 2, 2, 'FD')
    doc.setFillColor(255, 196, 0)
    doc.roundedRect(25, ySrv, 14, 18, 2, 2, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(0, 0, 0)
    doc.text(`0${idx + 1}`, 32, ySrv + 11, { align: 'center' })

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.setTextColor(255, 255, 255)
    doc.text(srv, 45, ySrv + 11)
    ySrv += 23
  })

  // Bloco final com QR Code + WhatsApp
  const yFinalBox = 192
  doc.setFillColor(20, 20, 24)
  doc.setDrawColor(255, 196, 0)
  doc.roundedRect(25, yFinalBox, 160, 70, 3, 3, 'FD')

  if (qrDataUrl) {
    doc.setFillColor(255, 255, 255)
    doc.roundedRect(35, yFinalBox + 11, 44, 44, 2, 2, 'F')
    doc.addImage(qrDataUrl, 'PNG', 37, yFinalBox + 13, 40, 40)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.5)
    doc.setTextColor(200, 200, 205)
    doc.text('APONTAR CÂMERA', 57, yFinalBox + 62, { align: 'center' })
  }

  const xRight = qrDataUrl ? 88 : 105
  const alignRight = qrDataUrl ? 'left' : 'center'
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(255, 196, 0)
  doc.text('SOLICITE SUA ARTE OU PARCERIA', xRight, yFinalBox + 22, { align: alignRight })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(230, 230, 236)
  if (whatsappNum) {
    doc.text(`WhatsApp: ${whatsappNum}`, xRight, yFinalBox + 33, { align: alignRight })
  }
  if (contato.instagram) {
    doc.text(`Instagram: @${contato.instagram.replace('@', '')}`, xRight, yFinalBox + 41, { align: alignRight })
  }
  doc.setTextColor(255, 196, 0)
  doc.text(siteUrl.replace(/^https?:\/\//, ''), xRight, yFinalBox + 50, {
    align: alignRight,
    maxWidth: 90,
  })
  doc.link(xRight - (alignRight === 'center' ? 40 : 0), yFinalBox + 46, 88, 6, { url: siteUrl })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(113, 113, 122)
  doc.text(`${empresaNome} • Portfólio Oficial • ${new Date().getFullYear()}`, 105, 277, { align: 'center' })

  onProgresso?.(100, 'Portfólio PDF gerado com sucesso!')
  return doc
}

/**
 * Gera um PDF Especial para um Modelo Individual (sem preços comerciais)
 */
export async function gerarPdfModeloIndividual(
  item: PortfolioItem,
  contato: DadosContatoPdf = {},
  onProgresso?: (porcentagem: number, mensagem: string) => void
): Promise<jsPDF> {
  onProgresso?.(10, 'Carregando fotos do projeto...')
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const empresaNome = contato.empresaNome || 'Camiseta Design'
  const whatsappNum = contato.whatsapp || ''
  const refCode = formatarReferenciaProjeto(item)

  const imgObj = await carregarImagemComDimensoes(item.imagem_principal)
  onProgresso?.(50, 'Montando ficha técnica do projeto...')

  doc.setFillColor(8, 8, 8)
  doc.rect(0, 0, 210, 297, 'F')

  doc.setDrawColor(255, 196, 0)
  doc.setLineWidth(0.4)
  doc.roundedRect(8, 8, 194, 281, 3, 3, 'D')

  desenharCabecalhoInterno(doc, `PROJETO ${refCode}`, empresaNome)

  const imgX = 14
  const imgY = 22
  const imgW = 182
  const imgH = 120

  doc.setFillColor(12, 12, 14)
  doc.setDrawColor(38, 38, 46)
  doc.roundedRect(imgX, imgY, imgW, imgH, 3, 3, 'FD')

  if (imgObj) {
    desenharImagemContida(doc, imgObj, imgX + 2, imgY + 2, imgW - 4, imgH - 4)
  }

  let curY = 152
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(255, 196, 0)
  doc.text(
    `${refCode}  •  ${item.categoria.toUpperCase()}  •  ${(item.servico || 'DESIGN').toUpperCase()}`,
    16,
    curY
  )
  curY += 8

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.setTextColor(255, 255, 255)
  doc.text(item.titulo, 16, curY, { maxWidth: 178 })
  curY += 8

  if (item.subtitulo) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9.5)
    doc.setTextColor(180, 180, 188)
    doc.text(item.subtitulo, 16, curY, { maxWidth: 178 })
    curY += 9
  }

  const specs = [
    { label: 'REFERÊNCIA', val: refCode },
    { label: 'DATA', val: item.data_projeto || item.ano || String(new Date().getFullYear()) },
    { label: 'TECIDO', val: item.tecido || 'Sob especificação' },
    { label: 'TÉCNICA', val: item.tecnica || 'Personalizado' },
  ]

  const yGrid = curY + 2
  const colW = 43
  const colH = 14
  specs.forEach((s, i) => {
    const x = 16 + i * (colW + 2)
    doc.setFillColor(20, 20, 24)
    doc.setDrawColor(38, 38, 46)
    doc.roundedRect(x, yGrid, colW, colH, 1.5, 1.5, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6)
    doc.setTextColor(130, 130, 140)
    doc.text(s.label, x + 3, yGrid + 4.5)
    doc.setFontSize(8)
    doc.setTextColor(244, 244, 245)
    doc.text(s.val, x + 3, yGrid + 10, { maxWidth: colW - 6 })
  })

  curY = yGrid + colH + 8

  if (item.descricao) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(255, 196, 0)
    doc.text('SOBRE O PROJETO:', 16, curY)
    curY += 5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(212, 212, 216)
    doc.text(item.descricao, 16, curY, { maxWidth: 178, lineHeightFactor: 1.4 })
  }

  desenharRodapeInterno(doc, 1, 1, whatsappNum, contato.site)

  onProgresso?.(100, 'Ficha do projeto gerada com sucesso!')
  return doc
}

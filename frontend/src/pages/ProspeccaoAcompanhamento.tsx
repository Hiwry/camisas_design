import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, Trash2, Copy, Download, Loader2, ChevronDown, Save } from 'lucide-react'
import { acompanhamentoService } from '@/services/api'

type Canal = 'whatsapp' | 'instagram' | 'outro'
type Status = 'frio' | 'conversando' | 'reuniao' | 'cliente'
type SimNao = 'sim' | 'nao' | null
interface Linha {
  id: number; contato: string; marca: string | null; canal: Canal; data_primeiro_envio: string | null; versao: 'A' | 'B' | null
  lido: SimNao; respondeu: SimNao; followup1_em: string | null; followup2_em: string | null; status: Status; observacoes: string | null
}

const card = { background: '#121213', border: '1px solid #222225' }
const input = 'w-full rounded-lg px-2.5 py-1.5 text-sm text-white bg-[#0B0B0C] border border-[#2a2a2e] focus:outline-none focus:border-[#E7B32C]'
const sel = 'rounded-md px-1.5 py-1 text-xs text-white bg-[#0B0B0C] border border-[#2a2a2e] focus:outline-none focus:border-[#E7B32C]'
const STATUS: Record<Status, { label: string; cor: string }> = {
  frio: { label: 'Frio', cor: '#60a5fa' }, conversando: { label: 'Conversando', cor: '#E7B32C' },
  reuniao: { label: 'Reunião', cor: '#fb923c' }, cliente: { label: 'Cliente', cor: '#45DB92' },
}
const CANAL: Record<Canal, string> = { whatsapp: 'WhatsApp', instagram: 'Instagram', outro: 'Outro' }

// Textos prontos (do documento de prospecção). [nome] e [marca] são trocados ao copiar.
const MODELOS: { chave: string; nome: string; texto: string }[] = [
  { chave: 'A', nome: 'Versão A · pergunta direta', texto: 'Oi, [nome]! Vi a [marca] no Instagram e curti as peças. Quem cuida da arte das estampas de vocês hoje?' },
  { chave: 'B', nome: 'Versão B · prova primeiro (anexe o mockup)', texto: 'Oi, [nome]! Fiz um exemplo de como ficaria uma arte da [marca] pronta pra gráfica, com cor e medida certas. Posso te mandar?' },
  { chave: 'FU1', nome: 'Follow-up 1 (2 a 3 dias depois)', texto: '[nome], uma dica rápida: arquivo com resolução baixa é o que mais faz a estampa voltar errada da gráfica. Se quiser, confiro uma arte sua sem custo.' },
  { chave: 'FU2', nome: 'Follow-up 2 (encerrando)', texto: 'Vou parar de te incomodar por aqui. Se um dia precisar de arte finalizada, é só me chamar. Abraço!' },
]

const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const dias = (de: string) => Math.floor((new Date(hoje() + 'T00:00:00').getTime() - new Date(de + 'T00:00:00').getTime()) / 86400000)
const fmtData = (d: string | null) => (d ? d.split('-').reverse().join('/') : '')
const pct = (n: number) => `${String(n).replace('.', ',')}%`
const primeiroNome = (s: string) => (s || '').trim().split(/\s+/)[0] || ''
/* eslint-disable @typescript-eslint/no-explicit-any */
const msgErro = (e: any, p: string) => e?.response?.data?.message || Object.values(e?.response?.data?.errors ?? {})[0]?.toString() || p

/** Lembrete calculado (igual ao da planilha). Não envia nada. */
function proximoPasso(l: Linha): { texto: string; cor: string } {
  if (l.status === 'cliente' || l.status === 'reuniao') return { texto: 'Acompanhar / fechar', cor: '#45DB92' }
  if (l.respondeu === 'sim') return { texto: 'Responder (conversando)', cor: '#E7B32C' }
  if (!l.data_primeiro_envio) return { texto: 'Falta a data do 1º envio', cor: '#909098' }
  if (!l.followup1_em) {
    const d = dias(l.data_primeiro_envio)
    return d >= 2 ? { texto: 'Mandar follow-up 1', cor: '#fb923c' } : { texto: `Aguardar (follow-up 1 em ${2 - d} dia(s))`, cor: '#909098' }
  }
  if (!l.followup2_em) {
    const d = dias(l.followup1_em)
    return d >= 3 ? { texto: 'Mandar follow-up 2 (encerramento)', cor: '#fb923c' } : { texto: `Aguardar (follow-up 2 em ${3 - d} dia(s))`, cor: '#909098' }
  }
  return { texto: 'Parar de chamar', cor: '#f87171' }
}

export default function ProspeccaoAcompanhamento() {
  const qc = useQueryClient()
  const [filtro, setFiltro] = useState<'todos' | Status>('todos')
  const [versao, setVersao] = useState<'todas' | 'A' | 'B'>('todas')
  const [busca, setBusca] = useState('')
  const [novo, setNovo] = useState({ contato: '', marca: '', canal: 'whatsapp' as Canal, data_primeiro_envio: hoje(), versao: 'A' as 'A' | 'B' | '' })
  const [menuMsg, setMenuMsg] = useState<number | null>(null)
  const [verModelos, setVerModelos] = useState(false)

  const { data: lista = [], isLoading } = useQuery<Linha[]>({ queryKey: ['acomp'], queryFn: acompanhamentoService.listar })
  const { data: resumo } = useQuery({ queryKey: ['acomp-resumo'], queryFn: acompanhamentoService.resumo })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['acomp'] }); qc.invalidateQueries({ queryKey: ['acomp-resumo'] }) }

  const criar = useMutation({
    mutationFn: () => acompanhamentoService.criar({
      contato: novo.contato.trim(), marca: novo.marca.trim() || null, canal: novo.canal,
      data_primeiro_envio: novo.data_primeiro_envio || null, versao: novo.versao || null,
    }),
    onSuccess: () => { toast.success('Contato registrado'); setNovo({ ...novo, contato: '', marca: '' }); refresh() },
    onError: (e) => toast.error(msgErro(e, 'Não consegui registrar.')),
  })
  const atualizar = useMutation({
    mutationFn: ({ id, dados }: { id: number; dados: Partial<Linha> }) => acompanhamentoService.atualizar(id, dados),
    onSuccess: () => refresh(),
    onError: (e) => toast.error(msgErro(e, 'Não consegui salvar.')),
  })
  const excluir = useMutation({
    mutationFn: (id: number) => acompanhamentoService.excluir(id),
    onSuccess: () => { toast.success('Excluído'); refresh() },
    onError: (e) => toast.error(msgErro(e, 'Não consegui excluir.')),
  })
  const mudar = (l: Linha, dados: Partial<Linha>) => atualizar.mutate({ id: l.id, dados })

  const visiveis = useMemo(() => lista.filter((l) =>
    (filtro === 'todos' || l.status === filtro) &&
    (versao === 'todas' || l.versao === versao) &&
    (!busca.trim() || `${l.contato} ${l.marca ?? ''}`.toLowerCase().includes(busca.toLowerCase())),
  ), [lista, filtro, versao, busca])

  async function copiar(l: Linha, texto: string) {
    const msg = texto.replace(/\[nome\]/g, primeiroNome(l.contato)).replace(/\[marca\]/g, l.marca || 'sua marca')
    try { await navigator.clipboard.writeText(msg); toast.success('Mensagem copiada. Cole no WhatsApp/Instagram.') } catch { toast.error('Não consegui copiar.') }
    setMenuMsg(null)
  }

  function exportarCsv() {
    const cab = ['Contato', 'Marca', 'Canal', 'Data do 1º envio', 'Versão', 'Lido', 'Respondeu', 'Follow-up 1', 'Follow-up 2', 'Status', 'Observações']
    const aspas = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const sn = (v: SimNao) => (v === 'sim' ? 'Sim' : v === 'nao' ? 'Não' : '')
    const linhas = lista.map((l) => [l.contato, l.marca, CANAL[l.canal], fmtData(l.data_primeiro_envio), l.versao, sn(l.lido), sn(l.respondeu), fmtData(l.followup1_em), fmtData(l.followup2_em), STATUS[l.status].label, l.observacoes].map(aspas).join(';'))
    const blob = new Blob(['﻿' + [cab.map(aspas).join(';'), ...linhas].join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'acompanhamento_prospeccao.csv'; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }

  const V = resumo?.versoes

  return (
    <div className="space-y-4">
      <div className="rounded-xl px-4 py-3 text-xs text-zinc-300" style={{ ...card, borderColor: '#E7B32C55' }}>
        <b className="text-white">Acompanhamento manual.</b> Aqui você anota quem abordou (WhatsApp/Instagram), qual versão da mensagem usou e quem respondeu.
        Esta aba <b>não envia nada</b>; é o controle do que você manda manualmente. O envio automático da fila fica nas outras abas.
      </div>

      {/* Resumo A/B */}
      <section className="rounded-xl p-4" style={card}>
        <h3 className="text-xs font-bold uppercase tracking-wider mb-3 text-zinc-500">Taxa de resposta por versão</h3>
        {!V ? <div className="text-xs text-zinc-500"><Loader2 className="w-4 h-4 animate-spin inline" /> Carregando…</div> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-center">
                <thead><tr className="text-[11px] text-zinc-500">
                  {['Versão', 'Envios', 'Lidos', 'Responderam', 'Taxa de leitura', 'Taxa de resposta', 'Reuniões', 'Clientes', `Falta p/ ${resumo.meta_por_versao}`].map((h) => <th key={h} className="py-1.5 px-2 font-medium">{h}</th>)}
                </tr></thead>
                <tbody>
                  {(['A', 'B'] as const).map((k) => (
                    <tr key={k} className="border-t" style={{ borderColor: '#222225' }}>
                      <td className="py-2 font-bold" style={{ color: '#E7B32C' }}>{k}</td>
                      <td>{V[k].envios}</td><td>{V[k].lidos}</td><td>{V[k].responderam}</td>
                      <td>{pct(V[k].taxa_leitura)}</td><td className="font-bold text-white">{pct(V[k].taxa_resposta)}</td>
                      <td>{V[k].reunioes}</td><td>{V[k].clientes}</td><td className="text-zinc-400">{V[k].falta_meta}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs mt-3" style={{ color: resumo.melhor_versao.versao ? '#45DB92' : '#a1a1aa' }}>
              <b>{resumo.melhor_versao.versao ? '🏆 ' : ''}{resumo.melhor_versao.texto}</b>{' '}
              <span className="text-zinc-500">A comparação só vale com ~{resumo.meta_por_versao} envios em cada versão, mudando uma variável por vez.</span>
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              {(Object.keys(STATUS) as Status[]).map((s) => (
                <span key={s} className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ color: STATUS[s].cor, background: STATUS[s].cor + '1f' }}>{STATUS[s].label}: {resumo.funil[s] ?? 0}</span>
              ))}
              {(Object.keys(CANAL) as Canal[]).map((c) => resumo.canais[c].envios > 0 && (
                <span key={c} className="rounded-full px-2.5 py-1 text-[11px] text-zinc-300 border" style={{ borderColor: '#2a2a2e' }}>{CANAL[c]}: {resumo.canais[c].envios} envio(s) · {pct(resumo.canais[c].taxa_resposta)} resp.</span>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Novo contato */}
      <section className="rounded-xl p-4" style={card}>
        <h3 className="text-xs font-bold uppercase tracking-wider mb-3 text-zinc-500">Registrar abordagem</h3>
        <form className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.3fr_1.3fr_120px_140px_90px_auto]" onSubmit={(e) => { e.preventDefault(); if (!novo.contato.trim()) return toast.error('Informe o contato.'); criar.mutate() }}>
          <input className={input} placeholder="Contato (nome, telefone ou @)" value={novo.contato} onChange={(e) => setNovo({ ...novo, contato: e.target.value })} />
          <input className={input} placeholder="Marca" value={novo.marca} onChange={(e) => setNovo({ ...novo, marca: e.target.value })} />
          <select className={input} value={novo.canal} onChange={(e) => setNovo({ ...novo, canal: e.target.value as Canal })}>
            {(Object.keys(CANAL) as Canal[]).map((c) => <option key={c} value={c}>{CANAL[c]}</option>)}
          </select>
          <input className={input} type="date" title="Data do 1º envio" value={novo.data_primeiro_envio} onChange={(e) => setNovo({ ...novo, data_primeiro_envio: e.target.value })} />
          <select className={input} value={novo.versao} onChange={(e) => setNovo({ ...novo, versao: e.target.value as 'A' | 'B' | '' })} title="Versão da mensagem">
            <option value="A">Versão A</option><option value="B">Versão B</option><option value="">Sem versão</option>
          </select>
          <button type="submit" disabled={criar.isPending} className="flex items-center justify-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-bold disabled:opacity-60" style={{ background: '#E7B32C', color: '#0B0B0C' }}>
            {criar.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Adicionar
          </button>
        </form>
      </section>

      {/* Tabela */}
      <section className="rounded-xl p-4" style={card}>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {(['todos', ...Object.keys(STATUS)] as ('todos' | Status)[]).map((s) => (
            <button key={s} type="button" onClick={() => setFiltro(s)} className="rounded-full border px-3 py-1 text-xs font-semibold"
              style={filtro === s ? { background: s === 'todos' ? '#E7B32C' : STATUS[s].cor, color: '#0B0B0C', borderColor: 'transparent' } : { borderColor: '#2a2a2e', color: '#a1a1aa' }}>
              {s === 'todos' ? `Todos (${lista.length})` : STATUS[s].label}
            </button>
          ))}
          <select className={sel + ' ml-1'} value={versao} onChange={(e) => setVersao(e.target.value as 'todas' | 'A' | 'B')}>
            <option value="todas">Todas as versões</option><option value="A">Versão A</option><option value="B">Versão B</option>
          </select>
          <input className={input + ' !w-52 ml-auto'} placeholder="Buscar contato ou marca" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <button type="button" onClick={exportarCsv} disabled={!lista.length} className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold text-zinc-200 disabled:opacity-50" style={{ borderColor: '#2a2a2e' }}><Download className="w-3.5 h-3.5" /> CSV</button>
        </div>

        {isLoading ? <div className="text-xs text-zinc-500">Carregando…</div> : visiveis.length === 0 ? (
          <p className="text-sm text-zinc-500 py-6 text-center">{lista.length ? 'Nenhum contato neste filtro.' : 'Nenhum contato ainda. Registre a primeira abordagem acima.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-left text-zinc-500">
                {['Contato / marca', 'Canal', '1º envio', 'Vers.', 'Lido', 'Respondeu', 'Follow-up 1', 'Follow-up 2', 'Status', 'Próximo passo', ''].map((h) => <th key={h} className="py-1.5 pr-2 font-medium whitespace-nowrap">{h}</th>)}
              </tr></thead>
              <tbody>
                {visiveis.map((l) => {
                  const pp = proximoPasso(l)
                  return (
                    <tr key={l.id} className="border-t align-top" style={{ borderColor: '#222225' }}>
                      <td className="py-2 pr-2 min-w-[150px]">
                        <div className="text-sm text-white font-medium">{l.contato}</div>
                        <div className="text-[11px] text-zinc-500">{l.marca || '—'}</div>
                        <input className={sel + ' mt-1 w-full'} placeholder="Observações" defaultValue={l.observacoes ?? ''} onBlur={(e) => { if (e.target.value !== (l.observacoes ?? '')) mudar(l, { observacoes: e.target.value || null }) }} />
                      </td>
                      <td className="pr-2">
                        <select className={sel} value={l.canal} onChange={(e) => mudar(l, { canal: e.target.value as Canal })}>{(Object.keys(CANAL) as Canal[]).map((c) => <option key={c} value={c}>{CANAL[c]}</option>)}</select>
                      </td>
                      <td className="pr-2"><input type="date" className={sel} value={l.data_primeiro_envio ?? ''} onChange={(e) => mudar(l, { data_primeiro_envio: e.target.value || null })} /></td>
                      <td className="pr-2">
                        <select className={sel} value={l.versao ?? ''} onChange={(e) => mudar(l, { versao: (e.target.value || null) as 'A' | 'B' | null })}><option value="">—</option><option value="A">A</option><option value="B">B</option></select>
                      </td>
                      {(['lido', 'respondeu'] as const).map((campo) => (
                        <td key={campo} className="pr-2">
                          <select className={sel} value={l[campo] ?? ''} onChange={(e) => mudar(l, { [campo]: (e.target.value || null) } as Partial<Linha>)}>
                            <option value="">—</option><option value="sim">Sim</option><option value="nao">Não</option>
                          </select>
                        </td>
                      ))}
                      <td className="pr-2"><input type="date" className={sel} value={l.followup1_em ?? ''} onChange={(e) => mudar(l, { followup1_em: e.target.value || null })} /></td>
                      <td className="pr-2"><input type="date" className={sel} value={l.followup2_em ?? ''} onChange={(e) => mudar(l, { followup2_em: e.target.value || null })} /></td>
                      <td className="pr-2">
                        <select className={sel} style={{ color: STATUS[l.status].cor, fontWeight: 700 }} value={l.status} onChange={(e) => mudar(l, { status: e.target.value as Status })}>
                          {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
                        </select>
                      </td>
                      <td className="pr-2 font-semibold min-w-[150px]" style={{ color: pp.cor }}>{pp.texto}</td>
                      <td className="whitespace-nowrap text-right relative">
                        <button type="button" title="Copiar mensagem pronta" onClick={() => setMenuMsg(menuMsg === l.id ? null : l.id)} className="p-1.5 text-zinc-400 hover:text-white"><Copy className="w-3.5 h-3.5" /></button>
                        <button type="button" title="Excluir" onClick={() => { if (window.confirm(`Excluir "${l.contato}"?`)) excluir.mutate(l.id) }} className="p-1.5 text-zinc-500 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                        {menuMsg === l.id && (
                          <div className="absolute right-0 z-20 mt-1 w-64 rounded-lg border shadow-xl text-left" style={{ background: '#1D1D1F', borderColor: '#2a2a2e' }}>
                            {MODELOS.map((m) => (
                              <button key={m.chave} type="button" onClick={() => copiar(l, m.texto)} className="block w-full px-3 py-2 text-xs text-zinc-200 hover:bg-white/5 border-b last:border-0 text-left" style={{ borderColor: '#2a2a2e' }}>{m.nome}</button>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {atualizar.isPending && <div className="text-[11px] text-zinc-500 mt-2 flex items-center gap-1"><Save className="w-3 h-3" /> salvando…</div>}
      </section>

      {/* Mensagens e regras */}
      <section className="rounded-xl p-4" style={card}>
        <button type="button" onClick={() => setVerModelos((v) => !v)} className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
          <ChevronDown className={`w-4 h-4 transition-transform ${verModelos ? 'rotate-180' : ''}`} /> Mensagens prontas e regras
        </button>
        {verModelos && (
          <div className="mt-3 space-y-3 text-xs text-zinc-300">
            {MODELOS.map((m) => (
              <div key={m.chave}><div className="font-semibold text-white">{m.nome}</div><div className="text-zinc-400 mt-0.5">{m.texto}</div></div>
            ))}
            <ul className="list-disc pl-5 space-y-1 text-zinc-400">
              <li>Primeira mensagem curta: 2 a 3 linhas e uma única pergunta. A oferta só vem depois da resposta.</li>
              <li>Teste uma variável por vez: 2 versões com ~30 envios cada e compare a taxa de resposta.</li>
              <li>Follow-ups espaçados (2 a 3 dias), no máximo 2 ou 3, cada um com algo novo. Evite sábado e fim de dia.</li>
              <li>Número novo: comece com 10 a 15 contatos por dia e suba aos poucos. Varie o texto e pare de insistir em quem não responde.</li>
            </ul>
          </div>
        )}
      </section>
    </div>
  )
}

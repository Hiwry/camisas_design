import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { orcamentoService } from '@/services/api'

const FIELD = { background: '#1D1D1F', borderColor: '#303034' }
const fieldCls = 'w-full rounded-lg border px-2.5 py-2 text-sm text-zinc-100 outline-none focus:border-[#E7B32C] disabled:opacity-60'

export interface ClienteSug { nome: string; whatsapp: string; orcamentos: number; pedidos: number; ultimo: string | null }

/** Campo de cliente com busca entre quem já teve orçamento ou pedido; aceita digitar um cliente novo. */
export default function ClienteBusca({ value, onTexto, onEscolher, placeholder }: {
  value: string
  onTexto: (t: string) => void
  onEscolher: (c: ClienteSug) => void
  placeholder?: string
}) {
  const [aberto, setAberto] = useState(false)
  const [q, setQ] = useState('')
  // espera o usuário parar de digitar antes de buscar
  useEffect(() => { const t = setTimeout(() => setQ(value.trim()), 250); return () => clearTimeout(t) }, [value])

  const { data = [], isFetching } = useQuery<ClienteSug[]>({
    queryKey: ['orc-clientes', q],
    queryFn: () => orcamentoService.clientes(q),
    enabled: aberto,
    staleTime: 30_000,
  })
  const sugestoes = data.filter((c) => !(c.nome.toLowerCase() === value.trim().toLowerCase() && !!value.trim()))

  return (
    <div className="relative">
      <input
        className={fieldCls} style={FIELD} placeholder={placeholder ?? 'Digite para buscar ou cadastrar novo'} autoComplete="off"
        value={value}
        onChange={(e) => { onTexto(e.target.value); setAberto(true) }}
        onFocus={() => setAberto(true)}
        onBlur={() => setTimeout(() => setAberto(false), 150)}
      />
      {aberto && (sugestoes.length > 0 || isFetching) && (
        <div className="absolute z-30 left-0 right-0 mt-1 rounded-lg border shadow-xl max-h-64 overflow-auto" style={{ background: '#1D1D1F', borderColor: '#303034' }}>
          {sugestoes.length === 0 && <div className="px-3 py-2 text-xs" style={{ color: '#909098' }}>Buscando…</div>}
          {sugestoes.map((c, i) => (
            <button
              key={`${c.nome}-${c.whatsapp}-${i}`} type="button"
              onMouseDown={(e) => { e.preventDefault(); onEscolher(c); setAberto(false) }}
              className="w-full text-left px-3 py-2 hover:bg-white/5 border-b last:border-0" style={{ borderColor: '#303034' }}
            >
              <div className="text-sm text-zinc-100 font-medium">{c.nome || 'Sem nome'}</div>
              <div className="text-[11px]" style={{ color: '#909098' }}>
                {c.whatsapp || 'sem WhatsApp'} · {c.orcamentos} orçamento(s) · {c.pedidos} pedido(s)
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

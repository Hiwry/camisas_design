import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import api from '@/services/api'

interface Alerta { chave: string; rotulo: string; state: string; desde: string | null; checado_em: string | null; onde: string }

const hora = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return isNaN(d.getTime()) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

/** Faixa vermelha (só admin) quando o WhatsApp do bot ou da prospecção não está conectado. */
export default function WhatsAppAlerta() {
  const qc = useQueryClient()
  const primeira = useRef(true)

  const { data = [], isFetching } = useQuery<Alerta[]>({
    queryKey: ['wpp-alertas'],
    // na 1ª abertura confere na hora; depois só lê o estado do monitor (atualizado a cada 5 min)
    queryFn: async () => {
      const agora = primeira.current
      primeira.current = false
      return (await api.get('/whatsapp/alertas', { params: agora ? { agora: 1 } : {} })).data
    },
    refetchInterval: 60_000,
    retry: false,
  })

  async function verificarAgora() {
    const r = await api.get('/whatsapp/alertas', { params: { agora: 1 } })
    qc.setQueryData(['wpp-alertas'], r.data)
  }

  const fora = data.filter((a) => a.state !== 'open')
  if (fora.length === 0) return null

  return (
    <div className="flex-shrink-0 border-b px-4 py-2.5" style={{ background: 'rgba(239,68,68,0.12)', borderColor: 'rgba(239,68,68,0.4)' }} role="alert">
      {fora.map((a) => (
        <div key={a.chave} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-red-200">
          <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
          <span>
            <b>{a.rotulo} está desconectado</b>
            {a.desde ? ` desde ${hora(a.desde)}` : ''}. {a.chave === 'principal' ? 'O bot não está respondendo.' : 'A prospecção não está enviando.'}
          </span>
          <Link to={a.onde} className="rounded-md px-2.5 py-1 text-xs font-bold" style={{ background: '#E7B32C', color: '#0B0B0C' }}>Reconectar</Link>
          <button type="button" onClick={verificarAgora} disabled={isFetching} className="inline-flex items-center gap-1 text-xs text-red-300 hover:text-white">
            <RefreshCw className="w-3 h-3" /> Verificar agora
          </button>
        </div>
      ))}
    </div>
  )
}

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { clientesService } from '@/services/api'
import { ClienteRegistro, TipoCliente } from '@/types/pedidoModulo'
import toast from 'react-hot-toast'
import { UserPlus, X } from 'lucide-react'

interface Props {
  onClose: () => void
  onCreated?: (cliente: ClienteRegistro) => void
  initialName?: string
  initialWhatsapp?: string
}

export default function ModalCadastroRapidoCliente({ onClose, onCreated, initialName = '', initialWhatsapp = '' }: Props) {
  const qc = useQueryClient()
  const [nome, setNome] = useState(initialName)
  const [whatsapp, setWhatsapp] = useState(initialWhatsapp)
  const [cpfCnpj, setCpfCnpj] = useState('')
  const [endereco, setEndereco] = useState('')
  const [email, setEmail] = useState('')
  const [tipoCliente, setTipoCliente] = useState<TipoCliente>('consumidor_final')

  const salvarMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => clientesService.criar(payload),
    onSuccess: (data) => {
      toast.success('Cliente salvo com sucesso!')
      qc.invalidateQueries({ queryKey: ['clientes-busca'] })
      onCreated?.({
        id: data.id,
        nome: data.nome,
        whatsapp: data.whatsapp ?? '',
        cpf_cnpj: data.cpf_cnpj ?? '',
        endereco: data.endereco ?? '',
        email: data.email ?? '',
        tipo_cliente: data.tipo_cliente ?? tipoCliente,
        confeccao_id: data.confeccao_id ?? null,
        fonte: 'clientes',
      })
      onClose()
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Erro ao salvar cliente.')
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!nome.trim()) {
      toast.error('Informe o nome ou razão social.')
      return
    }
    salvarMutation.mutate({
      nome: nome.trim(),
      whatsapp: whatsapp.trim() || null,
      cpf_cnpj: cpfCnpj.trim() || null,
      endereco: endereco.trim() || null,
      email: email.trim() || null,
      tipo_cliente: tipoCliente,
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-md rounded-2xl border border-[#262626] bg-[#171717] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#262626]">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#FFC400]" />
            <h3 className="text-sm font-bold text-white">Cadastro Rápido de Cliente</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-[#222]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
              Nome ou Razão Social *
            </label>
            <input
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: Atlético Centro / Maria Silva"
              className="w-full rounded-lg border border-[#2c2c2c] bg-[#0f0f0f] px-3 py-2 text-sm text-white outline-none focus:border-[#FFC400]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                WhatsApp
              </label>
              <input
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="(61) 99999-0000"
                className="w-full rounded-lg border border-[#2c2c2c] bg-[#0f0f0f] px-3 py-2 text-sm text-white outline-none focus:border-[#FFC400]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                Tipo de Cliente
              </label>
              <select
                value={tipoCliente}
                onChange={(e) => setTipoCliente(e.target.value as TipoCliente)}
                className="w-full rounded-lg border border-[#2c2c2c] bg-[#0f0f0f] px-3 py-2 text-sm text-white outline-none focus:border-[#FFC400]"
              >
                <option value="consumidor_final">Consumidor final</option>
                <option value="empresa">Empresa</option>
                <option value="confeccao_parceira">Confecção parceira</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                CPF ou CNPJ (opcional)
              </label>
              <input
                value={cpfCnpj}
                onChange={(e) => setCpfCnpj(e.target.value)}
                placeholder="000.000.000-00"
                className="w-full rounded-lg border border-[#2c2c2c] bg-[#0f0f0f] px-3 py-2 text-sm text-white outline-none focus:border-[#FFC400]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                E-mail (opcional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="cliente@email.com"
                className="w-full rounded-lg border border-[#2c2c2c] bg-[#0f0f0f] px-3 py-2 text-sm text-white outline-none focus:border-[#FFC400]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
              Endereço (opcional)
            </label>
            <input
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              placeholder="Rua, número, bairro, cidade"
              className="w-full rounded-lg border border-[#2c2c2c] bg-[#0f0f0f] px-3 py-2 text-sm text-white outline-none focus:border-[#FFC400]"
            />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-[#2c2c2c] bg-[#1f1f1f] py-2 text-xs font-semibold text-zinc-300 hover:bg-[#272727]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvarMutation.isPending}
              className="flex-1 rounded-lg bg-[#FFC400] py-2 text-xs font-bold text-[#080808] hover:bg-[#ffd033] disabled:opacity-50"
            >
              {salvarMutation.isPending ? 'Salvando...' : 'Salvar Cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

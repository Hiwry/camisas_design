<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class Pedido extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'numero_pedido',
        'confeccao_id',
        'tipo_registro',
        'orcamento_status',
        'orcamento_validade',
        'orcamento_id',
        'cliente_id',
        'titulo',
        'capa_url',
        'tipo_impressao',
        'servico_principal',
        'quantidade_total',
        'subtotal_produtos',
        'desconto_tipo',
        'desconto_valor',
        'desconto_calculado',
        'taxa_urgencia',
        'frete',
        'outros_acrescimos',
        'status',
        'status_producao',
        'fluxo_producao',
        'status_arte',
        'arte_aprovada_em',
        'arte_aprovada_por',
        'observacoes',
        'referencias',
        'prazo',
        'horario_entrega',
        'prioridade',
        'origem',
        'atendente_id',
        'atendente_nome',
        'valor',
        'custo_total',
        'despesas_adicionais',
        'entrada_sugerida_percentual',
        'entrada_valor',
        'valor_pago',
        'saldo_restante',
        'forma_pagamento',
        'pagamento_status',
        'status_financeiro',
        'pix_txid',
        'orcamento_enviado_em',
        'pago_em',
        'token_aprovacao',
        'cliente_nome',
        'cliente_email',
        'cliente_whatsapp',
        'cliente_cpf_cnpj',
        'cliente_endereco',
        'tipo_cliente',
        'nome_cliente',
        'email_cliente',
        'whatsapp_cliente',
        'catalogo_solicitacao_id',
        'origem_pedido_duplicado_id',
        'confirmado_em',
        'finalizado_em',
        'cancelado_em',
        'motivo_cancelamento',
        'estoque_reservado',
        'estoque_baixado',
    ];

    protected $casts = [
        'prazo'                       => 'date',
        'orcamento_validade'          => 'date',
        'referencias'                 => 'array',
        'fluxo_producao'              => 'array',
        'quantidade_total'            => 'integer',
        'subtotal_produtos'           => 'float',
        'desconto_valor'              => 'float',
        'desconto_calculado'          => 'float',
        'taxa_urgencia'               => 'float',
        'frete'                       => 'float',
        'outros_acrescimos'           => 'float',
        'valor'                       => 'float',
        'custo_total'                 => 'float',
        'despesas_adicionais'         => 'float',
        'entrada_sugerida_percentual' => 'float',
        'entrada_valor'               => 'float',
        'valor_pago'                  => 'float',
        'saldo_restante'              => 'float',
        'orcamento_enviado_em'        => 'datetime',
        'pago_em'                     => 'datetime',
        'arte_aprovada_em'            => 'datetime',
        'confirmado_em'               => 'datetime',
        'finalizado_em'               => 'datetime',
        'cancelado_em'                => 'datetime',
        'estoque_reservado'           => 'boolean',
        'estoque_baixado'             => 'boolean',
    ];

    protected $appends = [
        'cliente_nome',
        'cliente_whatsapp',
        'cliente_email',
        'nome_cliente',
        'whatsapp_cliente',
        'email_cliente',
    ];

    // Status disponíveis
    const STATUS = [
        'aguardando_briefing',
        'em_producao',
        'aguardando_aprovacao',
        'aprovado',
        'finalizado',
        'cancelado',
    ];

    const STATUS_LABELS = [
        'aguardando_briefing'  => 'Aguardando Briefing',
        'em_producao'          => 'Em Produção',
        'aguardando_aprovacao' => 'Aguardando Aprovação',
        'aprovado'             => 'Aprovado',
        'finalizado'           => 'Finalizado',
        'cancelado'            => 'Cancelado',
    ];

    const STATUS_OCULTOS_KANBAN = ['finalizado', 'cancelado'];

    const STATUS_FINANCEIROS = [
        'aguardando_pagamento' => 'Aguardando pagamento',
        'entrada_recebida'     => 'Entrada recebida',
        'parcialmente_pago'    => 'Parcialmente pago',
        'pago_integralmente'   => 'Pago integralmente',
        'reembolsado'          => 'Reembolsado',
    ];

    const ORCAMENTO_STATUS = [
        'rascunho'            => 'Rascunho',
        'enviado'             => 'Enviado',
        'aguardando_resposta' => 'Aguardando resposta',
        'aprovado'            => 'Aprovado',
        'recusado'            => 'Recusado',
        'expirado'            => 'Expirado',
    ];

    const FLUXOS_PRODUCAO_PADRAO = [
        'sublimacao_total' => [
            ['codigo' => 'pedido_confirmado',     'label' => 'Pedido confirmado'],
            ['codigo' => 'criacao_arte',          'label' => 'Criação da arte'],
            ['codigo' => 'aprovacao_arte',        'label' => 'Aprovação da arte'],
            ['codigo' => 'preparacao_impressao',  'label' => 'Preparação para impressão'],
            ['codigo' => 'impressao',             'label' => 'Impressão'],
            ['codigo' => 'sublimacao_corte',      'label' => 'Sublimação e corte'],
            ['codigo' => 'conferencia_partes',    'label' => 'Conferência das partes'],
            ['codigo' => 'enviado_costura',       'label' => 'Enviado para costura'],
            ['codigo' => 'recebido_costura',      'label' => 'Recebido da costura'],
            ['codigo' => 'conferencia_final',     'label' => 'Conferência final'],
            ['codigo' => 'embalagem',             'label' => 'Embalagem'],
            ['codigo' => 'pronto_entrega',        'label' => 'Pronto para entrega'],
            ['codigo' => 'entregue',              'label' => 'Entregue'],
        ],
        'sublimacao_localizada' => [
            ['codigo' => 'pedido_confirmado',     'label' => 'Pedido confirmado'],
            ['codigo' => 'separacao_camisas',     'label' => 'Separação das camisas'],
            ['codigo' => 'criacao_aprovacao_arte','label' => 'Criação e aprovação da arte'],
            ['codigo' => 'preparacao_estampa',    'label' => 'Impressão / preparação da estampa'],
            ['codigo' => 'aplicacao',             'label' => 'Aplicação'],
            ['codigo' => 'conferencia',           'label' => 'Conferência'],
            ['codigo' => 'embalagem',             'label' => 'Embalagem'],
            ['codigo' => 'entregue',              'label' => 'Entrega'],
        ],
        'dtf' => [
            ['codigo' => 'pedido_confirmado',     'label' => 'Pedido confirmado'],
            ['codigo' => 'separacao_camisas',     'label' => 'Separação das camisas'],
            ['codigo' => 'criacao_aprovacao_arte','label' => 'Criação e aprovação da arte'],
            ['codigo' => 'preparacao_estampa',    'label' => 'Impressão / preparação da estampa'],
            ['codigo' => 'aplicacao',             'label' => 'Aplicação'],
            ['codigo' => 'conferencia',           'label' => 'Conferência'],
            ['codigo' => 'embalagem',             'label' => 'Embalagem'],
            ['codigo' => 'entregue',              'label' => 'Entrega'],
        ],
        'serigrafia' => [
            ['codigo' => 'pedido_confirmado',     'label' => 'Pedido confirmado'],
            ['codigo' => 'separacao_camisas',     'label' => 'Separação das camisas'],
            ['codigo' => 'aprovacao_arte',        'label' => 'Aprovação da arte'],
            ['codigo' => 'preparacao_telas',      'label' => 'Preparação das telas'],
            ['codigo' => 'estamparia',            'label' => 'Estamparia'],
            ['codigo' => 'conferencia',           'label' => 'Conferência'],
            ['codigo' => 'embalagem',             'label' => 'Embalagem'],
            ['codigo' => 'entregue',              'label' => 'Entrega'],
        ],
    ];

    // Gera token único ao criar, gera numero_pedido automático e sincroniza campos de cliente
    protected static function booted(): void
    {
        static::creating(function (Pedido $pedido) {
            if (empty($pedido->token_aprovacao)) {
                $pedido->token_aprovacao = Str::random(64);
            }
        });

        static::created(function (Pedido $pedido) {
            // Garante numero_pedido único baseado no ID real após o insert
            try {
                if (Schema::hasColumn('pedidos', 'numero_pedido') && empty($pedido->numero_pedido)) {
                    $prefix = ($pedido->tipo_registro ?? 'pedido') === 'orcamento' ? 'ORC' : 'PED';
                    $numero = $prefix . '-' . now()->format('Y') . '-' . str_pad((string) $pedido->id, 4, '0', STR_PAD_LEFT);
                    if (static::withTrashed()->where('numero_pedido', $numero)->exists()) {
                        $numero .= '-' . Str::upper(Str::random(3));
                    }
                    $pedido->numero_pedido = $numero;
                    $pedido->saveQuietly();
                }
            } catch (\Throwable $e) {}
        });

        static::saving(function (Pedido $pedido) {
            if (empty($pedido->attributes['whatsapp_cliente']) && !empty($pedido->attributes['cliente_whatsapp'])) {
                $pedido->attributes['whatsapp_cliente'] = $pedido->attributes['cliente_whatsapp'];
            }
            if (empty($pedido->attributes['cliente_whatsapp']) && !empty($pedido->attributes['whatsapp_cliente'])) {
                $pedido->attributes['cliente_whatsapp'] = $pedido->attributes['whatsapp_cliente'];
            }
            if (empty($pedido->attributes['nome_cliente']) && !empty($pedido->attributes['cliente_nome'])) {
                $pedido->attributes['nome_cliente'] = $pedido->attributes['cliente_nome'];
            }
            if (empty($pedido->attributes['cliente_nome']) && !empty($pedido->attributes['nome_cliente'])) {
                $pedido->attributes['cliente_nome'] = $pedido->attributes['nome_cliente'];
            }
            if (empty($pedido->attributes['email_cliente']) && !empty($pedido->attributes['cliente_email'])) {
                $pedido->attributes['email_cliente'] = $pedido->attributes['cliente_email'];
            }
            if (empty($pedido->attributes['cliente_email']) && !empty($pedido->attributes['email_cliente'])) {
                $pedido->attributes['cliente_email'] = $pedido->attributes['email_cliente'];
            }
        });
    }

    // Relacionamentos
    public function confeccao()
    {
        return $this->belongsTo(Confeccao::class);
    }

    public function cliente()
    {
        return $this->belongsTo(Cliente::class, 'cliente_id');
    }

    public function atendente()
    {
        return $this->belongsTo(User::class, 'atendente_id');
    }

    public function orcamento()
    {
        return $this->belongsTo(Orcamento::class, 'orcamento_id');
    }

    public function itens()
    {
        return $this->hasMany(PedidoItem::class, 'pedido_id')->orderBy('ordem')->orderBy('id');
    }

    public function personalizacoes()
    {
        return $this->hasMany(PedidoPersonalizacao::class, 'pedido_id')->orderBy('id');
    }

    public function pagamentos()
    {
        return $this->hasMany(PedidoPagamento::class, 'pedido_id')->orderByDesc('data_pagamento')->orderByDesc('id');
    }

    public function costuras()
    {
        return $this->hasMany(PedidoCostura::class, 'pedido_id')->orderByDesc('id');
    }

    public function conferencias()
    {
        return $this->hasMany(PedidoConferencia::class, 'pedido_id')->orderBy('id');
    }

    public function producaoLogs()
    {
        return $this->hasMany(PedidoProducaoLog::class, 'pedido_id')->orderByDesc('registrado_em')->orderByDesc('id');
    }

    public function auditorias()
    {
        return $this->hasMany(PedidoAuditoria::class, 'pedido_id')->orderByDesc('created_at')->orderByDesc('id');
    }

    public function artes()
    {
        return $this->hasMany(Arte::class)->orderBy('versao', 'desc');
    }

    public function arteAtiva()
    {
        return $this->hasOne(Arte::class)->where('ativa', true)->latestOfMany('versao');
    }

    public function aprovacoes()
    {
        return $this->hasMany(Aprovacao::class)->latest();
    }

    public function ultimaAprovacao()
    {
        return $this->hasOne(Aprovacao::class)->latestOfMany();
    }

    // Acessores e Mutatores para compatibilidade total de nomenclatura (cliente_* e *_cliente)
    public function getWhatsappClienteAttribute(): ?string
    {
        return $this->attributes['whatsapp_cliente'] ?? $this->attributes['cliente_whatsapp'] ?? null;
    }

    public function setWhatsappClienteAttribute(?string $value): void
    {
        $this->attributes['whatsapp_cliente'] = $value;
        $this->attributes['cliente_whatsapp'] = $value;
    }

    public function getClienteWhatsappAttribute(): ?string
    {
        return $this->attributes['cliente_whatsapp'] ?? $this->attributes['whatsapp_cliente'] ?? null;
    }

    public function setClienteWhatsappAttribute(?string $value): void
    {
        $this->attributes['cliente_whatsapp'] = $value;
        try {
            if (Schema::hasColumn('pedidos', 'whatsapp_cliente')) {
                $this->attributes['whatsapp_cliente'] = $value;
            }
        } catch (\Throwable $e) {}
    }

    public function getEmailClienteAttribute(): ?string
    {
        return $this->attributes['email_cliente'] ?? $this->attributes['cliente_email'] ?? null;
    }

    public function setEmailClienteAttribute(?string $value): void
    {
        $this->attributes['cliente_email'] = $value;
        try {
            if (Schema::hasColumn('pedidos', 'email_cliente')) {
                $this->attributes['email_cliente'] = $value;
            }
        } catch (\Throwable $e) {}
    }

    public function getClienteEmailAttribute(): ?string
    {
        return $this->attributes['cliente_email'] ?? $this->attributes['email_cliente'] ?? null;
    }

    public function setClienteEmailAttribute(?string $value): void
    {
        $this->attributes['cliente_email'] = $value;
        try {
            if (Schema::hasColumn('pedidos', 'email_cliente')) {
                $this->attributes['email_cliente'] = $value;
            }
        } catch (\Throwable $e) {}
    }

    public function getNomeClienteAttribute(): ?string
    {
        return $this->attributes['nome_cliente'] ?? $this->attributes['cliente_nome'] ?? null;
    }

    public function setNomeClienteAttribute(?string $value): void
    {
        $this->attributes['cliente_nome'] = $value;
        try {
            if (Schema::hasColumn('pedidos', 'nome_cliente')) {
                $this->attributes['nome_cliente'] = $value;
            }
        } catch (\Throwable $e) {}
    }

    public function getClienteNomeAttribute(): ?string
    {
        return $this->attributes['cliente_nome'] ?? $this->attributes['nome_cliente'] ?? null;
    }

    public function setClienteNomeAttribute(?string $value): void
    {
        $this->attributes['cliente_nome'] = $value;
        try {
            if (Schema::hasColumn('pedidos', 'nome_cliente')) {
                $this->attributes['nome_cliente'] = $value;
            }
        } catch (\Throwable $e) {}
    }

    public function getReferenciasAttribute($value): array
    {
        if (!$value) {
            return [];
        }

        $data = is_array($value) ? $value : json_decode($value, true);
        if (!is_array($data)) {
            return [];
        }

        return array_values(array_filter(array_map(function ($item) {
            if (!is_array($item) || empty($item)) {
                return null;
            }

            // Normaliza a URL do arquivo caso aponte para o storage local
            if (!empty($item['url']) && is_string($item['url'])) {
                if (str_contains($item['url'], '/storage/')) {
                    $storagePath = substr($item['url'], strpos($item['url'], '/storage/'));
                    if (request()) {
                        $item['url'] = url($storagePath);
                    } else {
                        $item['url'] = $storagePath;
                    }
                }
            }

            return $item;
        }, $data)));
    }

    // Helpers
    public function linkAprovacao(): string
    {
        $frontendUrl = rtrim(config('app.frontend_url') ?? env('FRONTEND_URL') ?? 'http://localhost:5173', '/');
        return "{$frontendUrl}/aprovar/{$this->token_aprovacao}";
    }

    public function estaAprovado(): bool
    {
        return $this->status === 'aprovado';
    }

    public function aguardandoAprovacao(): bool
    {
        return $this->status === 'aguardando_aprovacao';
    }

    public function estaAtrasado(): bool
    {
        if (!$this->prazo) {
            return false;
        }

        if (in_array($this->status, ['aprovado', 'finalizado', 'cancelado'])) {
            return false;
        }

        return now()->isAfter($this->prazo->endOfDay());
    }
}

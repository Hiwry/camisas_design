<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CatalogoSolicitacao;
use App\Models\Confeccao;
use App\Models\EstoqueCamisa;
use App\Models\Orcamento;
use App\Models\Pedido;
use App\Models\PedidoCostura;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class DashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user && !$user->isAdmin()) {
            return $this->dashboardConfeccao($user);
        }

        return $this->dashboardAdmin();
    }

    private function dashboardAdmin(): JsonResponse
    {
        // Total de pedidos por status
        $porStatus = Pedido::select('status', DB::raw('count(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status')
            ->toArray();

        // Preencher statuses sem pedidos com 0
        $statusZerados = array_fill_keys(Pedido::STATUS, 0);
        $porStatus = array_merge($statusZerados, $porStatus);

        // Pedidos por confecção (top 10)
        $porConfeccao = Pedido::select('confeccao_id', DB::raw('count(*) as total'))
            ->with('confeccao:id,nome')
            ->groupBy('confeccao_id')
            ->orderByDesc('total')
            ->limit(10)
            ->get()
            ->map(fn($p) => [
                'confeccao' => $p->confeccao?->nome ?? 'N/A',
                'total'     => $p->total,
            ]);

        // Uso de plano por confecção
        $usoPorPlano = Confeccao::select('id', 'nome', 'plano', 'limite_mensal', 'artes_usadas_mes')
            ->where('ativo', true)
            ->orderBy('nome')
            ->get()
            ->map(fn($c) => [
                'id'             => $c->id,
                'nome'           => $c->nome,
                'plano'          => $c->plano,
                'limite_mensal'  => $c->limite_mensal,
                'artes_usadas'   => $c->artes_usadas_mes,
                'percentual_uso' => $c->limite_mensal > 0
                    ? round(($c->artes_usadas_mes / $c->limite_mensal) * 100)
                    : 0,
            ]);

        // Pedidos recentes (últimos 7 dias)
        $pedidosRecentes = Pedido::with('confeccao:id,nome')
            ->where('created_at', '>=', now()->subDays(7))
            ->count();

        // Pedidos atrasados (excluir cancelados e finalizados)
        $atrasados = Pedido::whereNotNull('prazo')
            ->where('prazo', '<', now()->toDateString())
            ->whereNotIn('status', ['aprovado', 'finalizado', 'cancelado'])
            ->count();

        // Total excluindo cancelados (pedidos "ativos")
        $totalAtivos = array_sum(array_diff_key($porStatus, ['cancelado' => 0]));

        // ── Indicadores Operacionais Reais (ERP Camiseta Design) ──
        $hoje = now()->toDateString();
        $limiteProximas = now()->addDays(3)->toDateString();
        $inicioMes = now()->startOfMonth();

        $pedidosReais = Pedido::with('confeccao:id,nome')
            ->where(function ($q) {
                $q->whereNull('tipo_registro')->orWhere('tipo_registro', 'pedido');
            })
            ->where('status', '!=', 'cancelado')
            ->get();

        $abertos = $pedidosReais->filter(fn (Pedido $p) => $p->status !== 'finalizado');

        $pedidosEmAberto = $abertos->count();
        $entregasHojeLista = $abertos->filter(fn (Pedido $p) => $p->prazo && $p->prazo->toDateString() === $hoje)->values();
        $entregasProximasLista = $abertos->filter(function (Pedido $p) use ($hoje, $limiteProximas) {
            if (!$p->prazo) return false;
            $d = $p->prazo->toDateString();
            return $d > $hoje && $d <= $limiteProximas;
        })->sortBy(fn (Pedido $p) => $p->prazo?->toDateString())->values();
        $atrasadosLista = $abertos->filter(fn (Pedido $p) => $p->prazo && $p->prazo->toDateString() < $hoje)
            ->sortBy(fn (Pedido $p) => $p->prazo?->toDateString())->values();

        $aguardandoArteLista = $abertos->filter(function (Pedido $p) {
            return $p->status === 'aguardando_aprovacao' || ($p->status_arte ?? null) === 'aguardando_aprovacao';
        })->values();

        $pecasEmProducao = (int) $abertos->sum(fn (Pedido $p) => (int) ($p->quantidade_total ?? 0));

        $pecasComCostureiras = 0;
        $costurasPendentesLista = collect();
        if (Schema::hasTable('pedido_costuras')) {
            $costurasAbertas = PedidoCostura::with(['pedido:id,numero_pedido,titulo,cliente_nome', 'costureira:id,nome'])
                ->whereRaw('quantidade_enviada > COALESCE(quantidade_recebida, 0)')
                ->orderBy('previsao_retorno')
                ->get();
            $pecasComCostureiras = (int) $costurasAbertas->sum(fn (PedidoCostura $c) => max(0, (int) $c->quantidade_enviada - (int) $c->quantidade_recebida));
            $costurasPendentesLista = $costurasAbertas->take(6)->map(fn (PedidoCostura $c) => [
                'id'                  => $c->id,
                'pedido_id'           => $c->pedido_id,
                'numero_pedido'       => $c->pedido?->numero_pedido ?? ('#' . $c->pedido_id),
                'pedido_titulo'       => $c->pedido?->titulo ?? 'Pedido',
                'costureira_nome'     => $c->costureira?->nome ?? $c->costureira_nome ?? 'Costureira',
                'quantidade_pendente' => max(0, (int) $c->quantidade_enviada - (int) $c->quantidade_recebida),
                'previsao_retorno'    => $c->previsao_retorno?->toDateString(),
            ])->values();
        }

        $valoresAReceber = round((float) $pedidosReais->sum(function (Pedido $p) {
            $total = (float) ($p->valor ?? 0);
            if ($total <= 0) return 0;
            $pago = $p->pagamento_status === 'pago'
                ? max((float) ($p->valor_pago ?? 0), $total)
                : (float) ($p->valor_pago ?? 0);
            return max(0, $total - $pago);
        }), 2);

        $faturamentoMensal = round((float) $pedidosReais
            ->filter(fn (Pedido $p) => $p->created_at && $p->created_at->greaterThanOrEqualTo($inicioMes))
            ->sum('valor'), 2);

        $estoqueBaixoCount = 0;
        $estoqueBaixoLista = collect();
        if (Schema::hasTable('estoque_camisas')) {
            $itensBaixos = EstoqueCamisa::where('ativo', true)
                ->whereRaw('(quantidade_disponivel - quantidade_reservada) <= estoque_minimo')
                ->orderByRaw('(quantidade_disponivel - quantidade_reservada) asc')
                ->get();
            $estoqueBaixoCount = $itensBaixos->count();
            $estoqueBaixoLista = $itensBaixos->take(6)->map(fn (EstoqueCamisa $e) => [
                'id'             => $e->id,
                'tecido'         => $e->tecido,
                'cor'            => $e->cor,
                'modelo'         => $e->modelo,
                'tamanho'        => $e->tamanho,
                'saldo_livre'    => $e->saldo_livre,
                'estoque_minimo' => $e->estoque_minimo,
            ])->values();
        }

        $orcamentosConfeccaoPendentes = Pedido::where('tipo_registro', 'orcamento')
            ->whereIn('orcamento_status', ['rascunho', 'enviado', 'aguardando_resposta'])
            ->count();
        $orcamentosArtesAbertos = Schema::hasTable('orcamentos')
            ? Orcamento::where('status', 'aberto')->count()
            : 0;
        $solicitacoesCatalogo = Schema::hasTable('catalogo_solicitacoes')
            ? CatalogoSolicitacao::where('status', 'pendente')->count()
            : 0;

        $mapPedidoMini = fn (Pedido $p) => [
            'id'            => $p->id,
            'numero_pedido' => $p->numero_pedido ?: ('#' . $p->id),
            'titulo'        => $p->titulo,
            'cliente_nome'  => $p->cliente_nome ?: $p->confeccao?->nome ?: 'Cliente',
            'prazo'         => $p->prazo?->toDateString(),
            'status'        => $p->status,
            'quantidade'    => (int) ($p->quantidade_total ?? 0),
        ];

        return response()->json([
            'por_status'       => $porStatus,
            'por_confeccao'    => $porConfeccao,
            'uso_por_plano'    => $usoPorPlano,
            'pedidos_recentes' => $pedidosRecentes,
            'atrasados'        => $atrasados,
            'cancelados'       => $porStatus['cancelado'] ?? 0,
            'total_geral'      => array_sum($porStatus),
            'total_ativos'     => $totalAtivos,
            'total_pedidos'    => array_sum($porStatus),
            'pedidos_hoje'     => Pedido::whereDate('created_at', today())->count(),
            'total_confeccoes' => Confeccao::where('ativo', true)->count(),
            'operacional'      => [
                'pedidos_em_aberto'          => $pedidosEmAberto,
                'entregas_hoje'              => $entregasHojeLista->count(),
                'entregas_proximas'          => $entregasProximasLista->count(),
                'pedidos_atrasados'          => $atrasadosLista->count(),
                'aguardando_aprovacao_arte'  => $aguardandoArteLista->count(),
                'pecas_em_producao'          => $pecasEmProducao,
                'pecas_com_costureiras'      => $pecasComCostureiras,
                'valores_a_receber'          => $valoresAReceber,
                'faturamento_mensal'         => $faturamentoMensal,
                'estoque_baixo'              => $estoqueBaixoCount,
                'orcamentos_pendentes'       => $orcamentosConfeccaoPendentes + $orcamentosArtesAbertos,
                'solicitacoes_catalogo'      => $solicitacoesCatalogo,
            ],
            'pendencias' => [
                'atrasados'         => $atrasadosLista->take(6)->map($mapPedidoMini)->values(),
                'entregas_hoje'     => $entregasHojeLista->take(6)->map($mapPedidoMini)->values(),
                'entregas_proximas' => $entregasProximasLista->take(6)->map($mapPedidoMini)->values(),
                'aprovacao_arte'    => $aguardandoArteLista->take(6)->map($mapPedidoMini)->values(),
                'estoque_baixo'     => $estoqueBaixoLista,
                'costuras_abertas'  => $costurasPendentesLista,
            ],
        ]);
    }

    private function dashboardConfeccao($user): JsonResponse
    {
        $confeccao = $user->confeccao;

        $porStatus = Pedido::where('confeccao_id', $confeccao?->id ?? 0)
            ->select('status', DB::raw('count(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status')
            ->toArray();

        $statusZerados = array_fill_keys(Pedido::STATUS, 0);
        $porStatus = array_merge($statusZerados, $porStatus);

        $totalGeral = array_sum($porStatus);
        $totalAtivos = array_sum(array_diff_key($porStatus, ['cancelado' => 0]));

        return response()->json([
            'por_status'       => $porStatus,
            'por_confeccao'    => $confeccao ? [['confeccao' => $confeccao->nome, 'total' => $totalGeral]] : [],
            'uso_por_plano'    => $confeccao ? [[
                'id'             => $confeccao->id,
                'nome'           => $confeccao->nome,
                'plano'          => $confeccao->plano,
                'limite_mensal'  => $confeccao->limite_mensal,
                'artes_usadas'   => $confeccao->artes_usadas_mes,
                'percentual_uso' => $confeccao->limite_mensal > 0
                    ? round(($confeccao->artes_usadas_mes / $confeccao->limite_mensal) * 100)
                    : 0,
            ]] : [],
            'pedidos_recentes' => Pedido::where('confeccao_id', $confeccao?->id ?? 0)
                ->where('created_at', '>=', now()->subDays(7))->count(),
            'atrasados'        => Pedido::where('confeccao_id', $confeccao?->id ?? 0)
                ->whereNotNull('prazo')
                ->where('prazo', '<', now()->toDateString())
                ->whereNotIn('status', ['aprovado', 'finalizado', 'cancelado'])
                ->count(),
            'cancelados'       => $porStatus['cancelado'] ?? 0,
            'total_geral'      => $totalGeral,
            'total_ativos'     => $totalAtivos,
            'confeccao'        => $confeccao?->nome,
            'plano'            => $confeccao?->plano,
            'artes_usadas'     => $confeccao?->artes_usadas_mes ?? 0,
            'limite_mensal'    => $confeccao?->limite_mensal ?? 0,
            'artes_disponiveis'=> $confeccao ? $confeccao->artesDisponiveis() : 0,
        ]);
    }
}

<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\Confeccao;
use App\Models\Orcamento;
use App\Models\Pedido;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class ClientesController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $busca = trim((string) $request->query('q', ''));
        $completo = $request->boolean('completo');
        $tipoFiltro = trim((string) $request->query('tipo', ''));
        $buscaMin = mb_strtolower($busca);
        $buscaDig = preg_replace('/\D/', '', $busca);

        // 1. Clientes cadastrados formalmente na tabela `clientes`
        $clientesQuery = Cliente::query()->withCount('pedidos')->orderBy('nome');
        if ($tipoFiltro !== '') {
            $clientesQuery->where('tipo_cliente', $tipoFiltro);
        }
        if ($busca !== '') {
            $clientesQuery->where(function ($q) use ($busca, $buscaDig) {
                $q->where('nome', 'like', "%{$busca}%")
                  ->orWhere('cpf_cnpj', 'like', "%{$busca}%")
                  ->orWhere('whatsapp', 'like', "%{$busca}%");
                if (strlen($buscaDig) >= 3) {
                    $q->orWhere('whatsapp_normalizado', 'like', "%{$buscaDig}%");
                }
            });
        }

        $mapa = [];
        foreach ($clientesQuery->limit($completo ? 500 : 50)->get() as $c) {
            $chave = $c->whatsapp_normalizado
                ? 'w:' . substr($c->whatsapp_normalizado, -8)
                : 'c:' . $c->id;
            $mapa[$chave] = [
                'id'           => $c->id,
                'nome'         => $c->nome,
                'whatsapp'     => $c->whatsapp ?? '',
                'cpf_cnpj'     => $c->cpf_cnpj ?? '',
                'endereco'     => $c->endereco ?? '',
                'email'        => $c->email ?? '',
                'tipo_cliente' => $c->tipo_cliente,
                'confeccao_id' => $c->confeccao_id,
                'observacoes'  => $c->observacoes ?? '',
                'pedidos_count'=> $c->pedidos_count ?? 0,
                'created_at'   => $c->created_at?->toIso8601String(),
                'fonte'        => 'clientes',
            ];
        }

        if ($completo) {
            return response()->json(array_values($mapa));
        }

        // 2. Confecções parceiras
        foreach (Confeccao::where('ativo', true)->orderBy('nome')->limit(100)->get() as $conf) {
            $tel = $conf->whatsapp ?: $conf->telefone ?: '';
            $norm = Cliente::normalizarTelefone($tel);
            $chave = $norm ? 'w:' . substr($norm, -8) : 'conf:' . $conf->id;
            if (!isset($mapa[$chave])) {
                $mapa[$chave] = [
                    'id'           => null,
                    'nome'         => $conf->nome,
                    'whatsapp'     => $tel,
                    'cpf_cnpj'     => '',
                    'endereco'     => '',
                    'email'        => $conf->email ?? '',
                    'tipo_cliente' => 'confeccao_parceira',
                    'confeccao_id' => $conf->id,
                    'fonte'        => 'confeccao',
                ];
            }
        }

        // 3. Clientes de pedidos e orçamentos recentes
        $cols = array_values(array_filter(
            ['cliente_nome', 'nome_cliente', 'cliente_whatsapp', 'whatsapp_cliente', 'cliente_email', 'email_cliente', 'confeccao_id'],
            fn ($col) => Schema::hasColumn('pedidos', $col)
        ));
        foreach (Pedido::orderByDesc('id')->limit(300)->get($cols) as $p) {
            $a = $p->getAttributes();
            $nome = trim((string) ($a['cliente_nome'] ?? $a['nome_cliente'] ?? ''));
            $tel  = trim((string) ($a['cliente_whatsapp'] ?? $a['whatsapp_cliente'] ?? ''));
            if ($nome === '' && $tel === '') continue;
            $norm = Cliente::normalizarTelefone($tel);
            $chave = $norm ? 'w:' . substr($norm, -8) : 'n:' . mb_strtolower($nome);
            if (!isset($mapa[$chave])) {
                $mapa[$chave] = [
                    'id'           => null,
                    'nome'         => $nome ?: $tel,
                    'whatsapp'     => $tel,
                    'cpf_cnpj'     => '',
                    'endereco'     => '',
                    'email'        => $a['cliente_email'] ?? $a['email_cliente'] ?? '',
                    'tipo_cliente' => 'consumidor_final',
                    'confeccao_id' => $a['confeccao_id'] ?? null,
                    'fonte'        => 'pedido',
                ];
            }
        }

        foreach (Orcamento::orderByDesc('id')->limit(200)->get(['cliente_nome', 'cliente_whatsapp']) as $o) {
            $nome = trim((string) $o->cliente_nome);
            $tel  = trim((string) $o->cliente_whatsapp);
            if ($nome === '' && $tel === '') continue;
            $norm = Cliente::normalizarTelefone($tel);
            $chave = $norm ? 'w:' . substr($norm, -8) : 'n:' . mb_strtolower($nome);
            if (!isset($mapa[$chave])) {
                $mapa[$chave] = [
                    'id'           => null,
                    'nome'         => $nome ?: $tel,
                    'whatsapp'     => $tel,
                    'cpf_cnpj'     => '',
                    'endereco'     => '',
                    'email'        => '',
                    'tipo_cliente' => 'consumidor_final',
                    'confeccao_id' => null,
                    'fonte'        => 'orcamento',
                ];
            }
        }

        $lista = collect(array_values($mapa))
            ->filter(function ($c) use ($busca, $buscaMin, $buscaDig) {
                if ($busca === '') return true;
                $matchNome = str_contains(mb_strtolower($c['nome']), $buscaMin);
                $matchDoc  = $c['cpf_cnpj'] !== '' && str_contains(mb_strtolower($c['cpf_cnpj']), $buscaMin);
                $dig       = preg_replace('/\D/', '', $c['whatsapp']);
                $matchTel  = strlen($buscaDig) >= 3 && str_contains($dig, $buscaDig);
                return $matchNome || $matchDoc || $matchTel;
            })
            ->take(30)
            ->values();

        return response()->json($lista);
    }

    public function store(Request $request): JsonResponse
    {
        $v = $request->validate([
            'nome'         => 'required|string|max:255',
            'whatsapp'     => 'nullable|string|max:40',
            'cpf_cnpj'     => 'nullable|string|max:30',
            'endereco'     => 'nullable|string|max:255',
            'email'        => 'nullable|email|max:255',
            'tipo_cliente' => 'required|in:consumidor_final,empresa,confeccao_parceira',
            'confeccao_id' => 'nullable|exists:confeccoes,id',
            'observacoes'  => 'nullable|string|max:2000',
        ]);

        // Evita duplicar se já existe cliente com o mesmo WhatsApp normalizado
        $norm = Cliente::normalizarTelefone($v['whatsapp'] ?? '');
        if ($norm !== '') {
            $existente = Cliente::where('whatsapp_normalizado', $norm)->first();
            if ($existente) {
                $existente->update($v);
                return response()->json($existente->fresh(), 200);
            }
        }

        $cliente = Cliente::create($v);

        return response()->json($cliente, 201);
    }

    public function update(Request $request, Cliente $cliente): JsonResponse
    {
        $v = $request->validate([
            'nome'         => 'sometimes|required|string|max:255',
            'whatsapp'     => 'nullable|string|max:40',
            'cpf_cnpj'     => 'nullable|string|max:30',
            'endereco'     => 'nullable|string|max:255',
            'email'        => 'nullable|email|max:255',
            'tipo_cliente' => 'sometimes|required|in:consumidor_final,empresa,confeccao_parceira',
            'confeccao_id' => 'nullable|exists:confeccoes,id',
            'observacoes'  => 'nullable|string|max:2000',
        ]);

        $cliente->update($v);

        return response()->json($cliente->fresh());
    }
}

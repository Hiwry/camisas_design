<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LandingMedia;
use App\Models\LandingPage;
use App\Models\PortfolioCategoria;
use App\Models\PortfolioItem;
use App\Services\LandingPageConfigService;
use App\Services\PortfolioConfigService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use InvalidArgumentException;

class PortfolioController extends Controller
{
    private function limparCachePortfolio(): void
    {
        Cache::forget('portfolio_public_itens_v1');
        Cache::forget('portfolio_public_itens_portfolio_v1');
        Cache::forget('portfolio_public_itens_catalogo_v1');
        Cache::forget('portfolio_public_categorias_v1');
        Cache::forget('portfolio_page_config_public_v1');
    }

    private function resolveDisk(): string
    {
        return in_array(config('filesystems.default'), ['r2', 's3'], true)
            ? config('filesystems.default')
            : 'public';
    }

    private function storeUploadedImage($file): string
    {
        $disk = $this->resolveDisk();
        $path = $file->store('portfolio', $disk);
        return $disk === 'public'
            ? '/storage/' . ltrim($path, '/')
            : Storage::disk($disk)->url($path);
    }

    private function parseArrayField($value): ?array
    {
        if (is_array($value)) {
            return $value;
        }
        if (is_string($value)) {
            $decoded = json_decode($value, true);
            if (is_array($decoded)) {
                return $decoded;
            }
            $split = array_filter(array_map('trim', explode(',', $value)));
            return count($split) > 0 ? array_values($split) : [];
        }
        return null;
    }

    private function resolverAliasesCategoria(string $slug): array
    {
        $s = Str::lower(trim($slug));
        return match ($s) {
            'esportivos', 'esportivo' => ['esportivos', 'esportivo', 'futebol', 'basquete', 'ciclismo', 'interclasses', 'esports', 'atletica'],
            'empresas', 'fardamentos', 'fardamentos-empresariais', 'corporativo' => ['empresas', 'fardamentos', 'fardamentos-empresariais', 'fardamento', 'corporativo', 'uniforme'],
            'abadas', 'abada' => ['abadas', 'abada', 'carnaval', 'micareta'],
            'eventos', 'evento' => ['eventos', 'evento', 'festas', 'congressos', 'terceirao'],
            'religiosos', 'religioso' => ['religiosos', 'religioso', 'igreja', 'retiro', 'gospel', 'catolico'],
            'anime-geek', 'anime', 'geek' => ['anime-geek', 'anime', 'geek', 'manga', 'nerd'],
            'personalizados', 'personalizado' => ['personalizados', 'personalizado', 'exclusivos'],
            'identidade-visual' => ['identidade-visual', 'identidade', 'branding'],
            'logos-e-mascotes', 'logos-mascotes', 'logos' => ['logos-e-mascotes', 'logos-mascotes', 'logos', 'mascote', 'escudo'],
            default => [$s],
        };
    }

    private function resolverAliasesServico(string $slug): array
    {
        $s = Str::lower(trim($slug));
        return match ($s) {
            'sublimacao', 'sublimacao-total' => ['sublimacao', 'sublimacao-total'],
            'sublimacao-localizada' => ['sublimacao-localizada', 'localizada'],
            'serigrafia', 'silk' => ['serigrafia', 'silk', 'serigrafia-silk'],
            'dtf' => ['dtf', 'transfer-dtf'],
            'bordado', 'bordados' => ['bordado', 'bordados'],
            'design-estampas' => ['design-estampas', 'estampas', 'design'],
            'logos', 'criacao-logotipos' => ['logos', 'criacao-logotipos', 'logos-mascotes'],
            default => [$s],
        };
    }

    private function calcularMetricasEmMemoria($itensAtivos): array
    {
        return [
            'total'          => $itensAtivos->count(),
            'destaques'      => $itensAtivos->where('destaque', true)->count(),
            'total_curtidas' => $itensAtivos->sum('curtidas'),
            'has_real_views' => $itensAtivos->where('visualizacoes', '>', 0)->count() > 0,
            'categorias'     => $itensAtivos->groupBy('categoria')->map->count(),
            'servicos'       => $itensAtivos->groupBy('servico')->map->count(),
        ];
    }

    /**
     * Listar itens do portfólio ou catálogo (público e interno).
     */
    public function index(Request $request)
    {
        $user = auth('sanctum')->user();
        $isAdm = $user && $user->role === 'admin';
        $incluirInativos = $isAdm && $request->boolean('incluir_inativos');
        $escopo = $request->input('escopo', 'todos');
        $ordenacao = $request->input('ordenacao', 'recentes');

        $semFiltros = !$incluirInativos
            && (!$request->filled('categoria') || $request->categoria === 'todos')
            && (!$request->filled('servico') || $request->servico === 'todos')
            && !$request->boolean('destaque_only')
            && !$request->filled('busca')
            && $ordenacao === 'recentes'
            && in_array($escopo, ['todos', 'portfolio', 'catalogo'], true);

        if ($semFiltros) {
            $cacheKey = match ($escopo) {
                'portfolio' => 'portfolio_public_itens_portfolio_v1',
                'catalogo'  => 'portfolio_public_itens_catalogo_v1',
                default     => 'portfolio_public_itens_v1',
            };

            $payload = Cache::remember($cacheKey, 300, function () use ($escopo) {
                $q = PortfolioItem::where('ativo', true);
                if ($escopo === 'portfolio') {
                    $q->where('exibir_portfolio', true)
                        ->orderBy('destaque', 'desc');
                } elseif ($escopo === 'catalogo') {
                    $q->where('exibir_catalogo', true)
                        ->orderBy('destaque_catalogo', 'desc')
                        ->orderBy('destaque', 'desc');
                } else {
                    $q->orderBy('destaque', 'desc');
                }

                $itens = $q->orderBy('ordem', 'asc')
                    ->orderBy('id', 'desc')
                    ->get();

                return [
                    'itens'    => $itens,
                    'metricas' => $this->calcularMetricasEmMemoria($itens),
                ];
            });

            return response()->json($payload);
        }

        $query = PortfolioItem::query();
        if (!$incluirInativos) {
            $query->where('ativo', true);
            if ($escopo === 'portfolio') {
                $query->where('exibir_portfolio', true);
            } elseif ($escopo === 'catalogo') {
                $query->where('exibir_catalogo', true);
            }
        } elseif ($escopo === 'portfolio') {
            $query->where('exibir_portfolio', true);
        } elseif ($escopo === 'catalogo') {
            $query->where('exibir_catalogo', true);
        }

        if ($request->filled('categoria') && $request->categoria !== 'todos') {
            $aliases = $this->resolverAliasesCategoria((string) $request->categoria);
            $query->whereIn('categoria', $aliases);
        }

        if ($request->filled('servico') && $request->servico !== 'todos') {
            $aliases = $this->resolverAliasesServico((string) $request->servico);
            $query->whereIn('servico', $aliases);
        }

        if ($request->boolean('destaque_only')) {
            $query->where('destaque', true);
        }

        if ($request->filled('busca')) {
            $rawBusca = trim((string) $request->busca);
            $termo = '%' . $rawBusca . '%';
            $query->where(function ($q) use ($termo, $rawBusca) {
                $q->where('titulo', 'like', $termo)
                    ->orWhere('referencia', 'like', $termo)
                    ->orWhere('subtitulo', 'like', $termo)
                    ->orWhere('cliente', 'like', $termo)
                    ->orWhere('tecido', 'like', $termo)
                    ->orWhere('tecnica', 'like', $termo)
                    ->orWhere('descricao', 'like', $termo);

                if (preg_match('/^(?:cd-?)?(\d+)$/i', $rawBusca, $m)) {
                    $q->orWhere('id', (int) $m[1]);
                }
            });
        }

        if ($ordenacao === 'visualizacoes') {
            $query->orderBy('visualizacoes', 'desc')
                ->orderBy('destaque', 'desc')
                ->orderBy('id', 'desc');
        } elseif ($ordenacao === 'destaques') {
            $query->orderBy('destaque', 'desc')
                ->orderBy('ordem', 'asc')
                ->orderBy('id', 'desc');
        } else {
            $query->orderBy('destaque', 'desc')
                ->orderBy('ordem', 'asc')
                ->orderBy('id', 'desc');
        }

        $itens = $query->get();

        $baseMetricasQuery = PortfolioItem::where('ativo', true);
        if ($escopo === 'portfolio') {
            $baseMetricasQuery->where('exibir_portfolio', true);
        } elseif ($escopo === 'catalogo') {
            $baseMetricasQuery->where('exibir_catalogo', true);
        }
        $todosAtivos = $baseMetricasQuery->get(['categoria', 'servico', 'destaque', 'curtidas', 'visualizacoes']);

        return response()->json([
            'itens'    => $itens,
            'metricas' => $this->calcularMetricasEmMemoria($todosAtivos),
        ]);
    }

    /**
     * Exibir detalhes de um item do portfólio.
     */
    public function show(PortfolioItem $portfolio)
    {
        return response()->json($portfolio);
    }

    /**
     * Registrar visualização real de um projeto (público).
     */
    public function visualizar(PortfolioItem $portfolio)
    {
        $portfolio->increment('visualizacoes');
        $this->limparCachePortfolio();
        return response()->json([
            'success'       => true,
            'visualizacoes' => $portfolio->visualizacoes,
        ]);
    }

    /**
     * Incrementar curtidas no item do portfólio (público).
     */
    public function curtir(PortfolioItem $portfolio)
    {
        $portfolio->increment('curtidas');
        $this->limparCachePortfolio();
        return response()->json([
            'success'  => true,
            'curtidas' => $portfolio->curtidas,
        ]);
    }

    /**
     * Criar novo item no portfólio (somente Admin).
     */
    public function store(Request $request)
    {
        $request->validate([
            'referencia'                    => 'nullable|string|max:40',
            'titulo'                        => 'required|string|max:150',
            'categoria'                     => 'required|string|max:60',
            'servico'                       => 'nullable|string|max:60',
            'subtitulo'                     => 'nullable|string|max:180',
            'descricao'                     => 'nullable|string',
            'imagem_principal'              => 'nullable|string|max:500',
            'imagem_arquivo'                => 'nullable|image|max:15360',
            'galeria_arquivos.*'            => 'nullable|image|max:15360',
            'galeria_legendas'              => 'nullable',
            'cliente'                       => 'nullable|string|max:100',
            'ano'                           => 'nullable|string|max:10',
            'data_projeto'                  => 'nullable|string|max:40',
            'tecido'                        => 'nullable|string|max:100',
            'tecnica'                       => 'nullable|string|max:100',
            'cores'                         => 'nullable',
            'tags'                          => 'nullable',
            'destaque'                      => 'nullable|boolean',
            'destaque_catalogo'             => 'nullable|boolean',
            'ordem'                         => 'nullable|integer',
            'ativo'                         => 'nullable|boolean',
            'exibir_portfolio'              => 'nullable|boolean',
            'exibir_catalogo'               => 'nullable|boolean',
            'permitir_arte_semelhante'      => 'nullable|boolean',
            'permitir_camisa_personalizada' => 'nullable|boolean',
            'link_orcamento'                => 'nullable|string|max:500',
            'enquadramento'                 => 'nullable|in:contain,cover',
            'pos_x'                         => 'nullable|integer|min:0|max:100',
            'pos_y'                         => 'nullable|integer|min:0|max:100',
            'zoom'                          => 'nullable|integer|min:50|max:200',
            'fundo_padrao'                  => 'nullable|string|max:40',
            'marca_dagua'                   => 'nullable|boolean',
        ]);

        $imagemPrincipal = $request->imagem_principal;
        if ($request->hasFile('imagem_arquivo')) {
            $imagemPrincipal = $this->storeUploadedImage($request->file('imagem_arquivo'));
        }

        if (empty($imagemPrincipal)) {
            return response()->json([
                'message' => 'Forneça uma URL de imagem principal ou faça o upload de um arquivo.',
            ], 422);
        }

        $galeria = $this->parseArrayField($request->input('galeria')) ?? [];
        if ($request->hasFile('galeria_arquivos')) {
            foreach ($request->file('galeria_arquivos') as $gFile) {
                $galeria[] = $this->storeUploadedImage($gFile);
            }
        }

        if (!in_array($imagemPrincipal, $galeria, true)) {
            array_unshift($galeria, $imagemPrincipal);
        }
        $galeria = array_values(array_unique(array_filter($galeria)));
        if (empty($galeria)) {
            $galeria = [$imagemPrincipal];
        }

        $cores = $this->parseArrayField($request->input('cores'));
        $tags  = $this->parseArrayField($request->input('tags'));
        $galeriaLegendas = $this->parseArrayField($request->input('galeria_legendas'));

        $item = PortfolioItem::create([
            'referencia'                    => $request->filled('referencia') ? trim((string) $request->referencia) : null,
            'titulo'                        => trim((string) $request->titulo),
            'categoria'                     => $request->categoria,
            'servico'                       => $request->servico ?? 'sublimacao',
            'subtitulo'                     => $request->subtitulo,
            'descricao'                     => $request->descricao,
            'imagem_principal'              => $imagemPrincipal,
            'galeria'                       => $galeria,
            'galeria_legendas'              => $galeriaLegendas,
            'cliente'                       => $request->cliente ?? '',
            'ano'                           => $request->ano ?? date('Y'),
            'data_projeto'                  => $request->data_projeto ?: null,
            'tecido'                        => $request->tecido ?? '',
            'tecnica'                       => $request->tecnica ?? '',
            'cores'                         => $cores ?? ['#080808', '#FFC400', '#FFFFFF'],
            'tags'                          => $tags ?? [$request->categoria],
            'destaque'                      => $request->boolean('destaque'),
            'destaque_catalogo'             => $request->boolean('destaque_catalogo'),
            'ordem'                         => $request->ordem ?? 0,
            'ativo'                         => $request->has('ativo') ? $request->boolean('ativo') : true,
            'exibir_portfolio'              => $request->has('exibir_portfolio') ? $request->boolean('exibir_portfolio') : true,
            'exibir_catalogo'               => $request->has('exibir_catalogo') ? $request->boolean('exibir_catalogo') : true,
            'permitir_arte_semelhante'      => $request->has('permitir_arte_semelhante') ? $request->boolean('permitir_arte_semelhante') : true,
            'permitir_camisa_personalizada' => $request->has('permitir_camisa_personalizada') ? $request->boolean('permitir_camisa_personalizada') : true,
            'link_orcamento'                => $request->filled('link_orcamento') ? trim((string) $request->link_orcamento) : null,
            'enquadramento'                 => $request->input('enquadramento', 'contain'),
            'pos_x'                         => (int) $request->input('pos_x', 50),
            'pos_y'                         => (int) $request->input('pos_y', 50),
            'zoom'                          => (int) $request->input('zoom', 100),
            'fundo_padrao'                  => $request->input('fundo_padrao', 'studio_escuro'),
            'marca_dagua'                   => $request->boolean('marca_dagua'),
            'curtidas'                      => 0,
            'visualizacoes'                 => 0,
        ]);

        $this->limparCachePortfolio();

        return response()->json($item, 201);
    }

    /**
     * Atualizar item no portfólio (somente Admin).
     */
    public function update(Request $request, PortfolioItem $portfolio)
    {
        $request->validate([
            'referencia'                    => 'nullable|string|max:40',
            'titulo'                        => 'sometimes|required|string|max:150',
            'categoria'                     => 'sometimes|required|string|max:60',
            'servico'                       => 'nullable|string|max:60',
            'subtitulo'                     => 'nullable|string|max:180',
            'descricao'                     => 'nullable|string',
            'imagem_principal'              => 'nullable|string|max:500',
            'imagem_arquivo'                => 'nullable|image|max:15360',
            'galeria'                       => 'nullable',
            'galeria_arquivos.*'            => 'nullable|image|max:15360',
            'galeria_legendas'              => 'nullable',
            'cliente'                       => 'nullable|string|max:100',
            'ano'                           => 'nullable|string|max:10',
            'data_projeto'                  => 'nullable|string|max:40',
            'tecido'                        => 'nullable|string|max:100',
            'tecnica'                       => 'nullable|string|max:100',
            'cores'                         => 'nullable',
            'tags'                          => 'nullable',
            'destaque'                      => 'nullable|boolean',
            'destaque_catalogo'             => 'nullable|boolean',
            'ordem'                         => 'nullable|integer',
            'ativo'                         => 'nullable|boolean',
            'exibir_portfolio'              => 'nullable|boolean',
            'exibir_catalogo'               => 'nullable|boolean',
            'permitir_arte_semelhante'      => 'nullable|boolean',
            'permitir_camisa_personalizada' => 'nullable|boolean',
            'link_orcamento'                => 'nullable|string|max:500',
            'enquadramento'                 => 'nullable|in:contain,cover',
            'pos_x'                         => 'nullable|integer|min:0|max:100',
            'pos_y'                         => 'nullable|integer|min:0|max:100',
            'zoom'                          => 'nullable|integer|min:50|max:200',
            'fundo_padrao'                  => 'nullable|string|max:40',
            'marca_dagua'                   => 'nullable|boolean',
        ]);

        $data = $request->only([
            'referencia', 'titulo', 'categoria', 'servico', 'subtitulo', 'descricao', 'cliente',
            'ano', 'data_projeto', 'tecido', 'tecnica', 'ordem', 'link_orcamento',
            'enquadramento', 'pos_x', 'pos_y', 'zoom', 'fundo_padrao',
        ]);

        foreach (['tecido', 'tecnica', 'cliente', 'ano'] as $nonNullStr) {
            if (array_key_exists($nonNullStr, $data) && $data[$nonNullStr] === null) {
                $data[$nonNullStr] = '';
            }
        }

        foreach ([
            'destaque', 'destaque_catalogo', 'ativo', 'exibir_portfolio', 'exibir_catalogo',
            'permitir_arte_semelhante', 'permitir_camisa_personalizada', 'marca_dagua',
        ] as $boolField) {
            if ($request->has($boolField)) {
                $data[$boolField] = $request->boolean($boolField);
            }
        }

        if ($request->has('cores')) {
            $data['cores'] = $this->parseArrayField($request->input('cores')) ?? [];
        }
        if ($request->has('tags')) {
            $data['tags'] = $this->parseArrayField($request->input('tags')) ?? [];
        }
        if ($request->has('galeria_legendas')) {
            $data['galeria_legendas'] = $this->parseArrayField($request->input('galeria_legendas')) ?? [];
        }

        $imagemPrincipal = $portfolio->imagem_principal;
        if ($request->hasFile('imagem_arquivo')) {
            $imagemPrincipal = $this->storeUploadedImage($request->file('imagem_arquivo'));
            $data['imagem_principal'] = $imagemPrincipal;
        } elseif ($request->filled('imagem_principal')) {
            $imagemPrincipal = $request->imagem_principal;
            $data['imagem_principal'] = $imagemPrincipal;
        }

        $galeria = $request->has('galeria')
            ? ($this->parseArrayField($request->input('galeria')) ?? [])
            : (is_array($portfolio->galeria) ? $portfolio->galeria : [$imagemPrincipal]);

        if ($request->hasFile('galeria_arquivos')) {
            foreach ($request->file('galeria_arquivos') as $gFile) {
                $galeria[] = $this->storeUploadedImage($gFile);
            }
        }

        if (!empty($imagemPrincipal) && !in_array($imagemPrincipal, $galeria, true)) {
            array_unshift($galeria, $imagemPrincipal);
        }

        $galeria = array_values(array_unique(array_filter($galeria)));
        if (!empty($galeria)) {
            $data['galeria'] = $galeria;
        }

        $portfolio->update($data);
        $this->limparCachePortfolio();

        return response()->json($portfolio->fresh());
    }

    /**
     * Duplicar projeto existente (somente Admin).
     */
    public function duplicar(PortfolioItem $portfolio)
    {
        $copia = $portfolio->replicate(['curtidas', 'visualizacoes', 'created_at', 'updated_at']);
        $copia->titulo = mb_substr($portfolio->titulo . ' (Cópia)', 0, 150);
        $copia->referencia = null;
        $copia->curtidas = 0;
        $copia->visualizacoes = 0;
        $copia->ordem = ($portfolio->ordem ?? 0) + 1;
        $copia->save();

        $this->limparCachePortfolio();

        return response()->json($copia, 201);
    }

    /**
     * Importação em lote de múltiplos projetos a partir de imagens ou registros (somente Admin).
     */
    public function importarLote(Request $request)
    {
        $request->validate([
            'itens'                => 'required',
            'arquivos.*'           => 'nullable|image|max:15360',
        ]);

        $itensMeta = is_string($request->input('itens'))
            ? json_decode($request->input('itens'), true)
            : $request->input('itens');

        if (!is_array($itensMeta) || count($itensMeta) === 0) {
            return response()->json(['message' => 'Nenhum projeto informado para importação.'], 422);
        }

        $arquivos = $request->file('arquivos', []);
        $criados = [];

        foreach ($itensMeta as $idx => $meta) {
            if (!is_array($meta) || empty($meta['titulo'])) {
                continue;
            }

            $imgUrl = trim((string) ($meta['imagem_principal'] ?? ''));
            if (isset($arquivos[$idx]) && $arquivos[$idx]) {
                $imgUrl = $this->storeUploadedImage($arquivos[$idx]);
            }

            if ($imgUrl === '') {
                continue;
            }

            $criados[] = PortfolioItem::create([
                'referencia'                    => !empty($meta['referencia']) ? trim((string) $meta['referencia']) : null,
                'titulo'                        => mb_substr(trim((string) $meta['titulo']), 0, 150),
                'categoria'                     => $meta['categoria'] ?? 'esportivos',
                'servico'                       => $meta['servico'] ?? 'sublimacao',
                'subtitulo'                     => $meta['subtitulo'] ?? null,
                'descricao'                     => $meta['descricao'] ?? null,
                'imagem_principal'              => $imgUrl,
                'galeria'                       => [$imgUrl],
                'cliente'                       => $meta['cliente'] ?? '',
                'ano'                           => $meta['ano'] ?? date('Y'),
                'tecido'                        => $meta['tecido'] ?? '',
                'tecnica'                       => $meta['tecnica'] ?? '',
                'tags'                          => is_array($meta['tags'] ?? null) ? $meta['tags'] : [$meta['categoria'] ?? 'esportivos'],
                'destaque'                      => (bool) ($meta['destaque'] ?? false),
                'destaque_catalogo'             => (bool) ($meta['destaque_catalogo'] ?? false),
                'exibir_portfolio'              => isset($meta['exibir_portfolio']) ? (bool) $meta['exibir_portfolio'] : true,
                'exibir_catalogo'               => isset($meta['exibir_catalogo']) ? (bool) $meta['exibir_catalogo'] : true,
                'permitir_arte_semelhante'      => true,
                'permitir_camisa_personalizada' => true,
                'enquadramento'                 => $meta['enquadramento'] ?? 'contain',
                'fundo_padrao'                  => $meta['fundo_padrao'] ?? 'studio_escuro',
                'marca_dagua'                   => (bool) ($meta['marca_dagua'] ?? false),
                'ordem'                         => (int) ($meta['ordem'] ?? $idx),
                'ativo'                         => isset($meta['ativo']) ? (bool) $meta['ativo'] : true,
                'curtidas'                      => 0,
                'visualizacoes'                 => 0,
            ]);
        }

        $this->limparCachePortfolio();

        return response()->json([
            'message' => count($criados) . ' projeto(s) importado(s) com sucesso!',
            'itens'   => $criados,
        ], 201);
    }

    /**
     * Reordenar projetos em lote (somente Admin).
     */
    public function reordenar(Request $request)
    {
        $request->validate([
            'itens'         => 'required|array|min:1',
            'itens.*.id'    => 'required|integer|exists:portfolio_itens,id',
            'itens.*.ordem' => 'required|integer',
        ]);

        foreach ($request->input('itens') as $row) {
            PortfolioItem::where('id', $row['id'])->update(['ordem' => (int) $row['ordem']]);
        }

        $this->limparCachePortfolio();

        return response()->json(['success' => true]);
    }

    /**
     * Alternar qualquer flag booleana permitida do item (somente Admin).
     */
    public function toggleFlag(Request $request, PortfolioItem $portfolio)
    {
        $request->validate([
            'campo' => 'required|in:destaque,destaque_catalogo,ativo,exibir_portfolio,exibir_catalogo,marca_dagua,permitir_arte_semelhante,permitir_camisa_personalizada',
        ]);

        $campo = $request->input('campo');
        $novoValor = !$portfolio->{$campo};
        $portfolio->update([$campo => $novoValor]);
        $this->limparCachePortfolio();

        return response()->json([
            'success' => true,
            'campo'   => $campo,
            'valor'   => $novoValor,
            'item'    => $portfolio->fresh(),
        ]);
    }

    /**
     * Alternar destaque do item (compatibilidade legada).
     */
    public function toggleDestaque(PortfolioItem $portfolio)
    {
        $portfolio->update(['destaque' => !$portfolio->destaque]);
        $this->limparCachePortfolio();
        return response()->json([
            'success'  => true,
            'destaque' => $portfolio->destaque,
        ]);
    }

    /**
     * Alternar visibilidade/ativo (compatibilidade legada).
     */
    public function toggleAtivo(PortfolioItem $portfolio)
    {
        $portfolio->update(['ativo' => !$portfolio->ativo]);
        $this->limparCachePortfolio();
        return response()->json([
            'success' => true,
            'ativo'   => $portfolio->ativo,
        ]);
    }

    /**
     * Excluir item do portfólio (somente Admin).
     */
    public function destroy(PortfolioItem $portfolio)
    {
        $portfolio->delete();
        $this->limparCachePortfolio();
        return response()->json(['message' => 'Trabalho removido com sucesso.']);
    }

    // ═══════════════════════════════════════════════════════════
    // GESTÃO DE CATEGORIAS E SERVIÇOS DO PORTFÓLIO
    // ═══════════════════════════════════════════════════════════

    public function listarCategorias(Request $request)
    {
        $user = auth('sanctum')->user();
        $isAdm = $user && $user->role === 'admin';
        $incluirTodas = $isAdm || $request->boolean('todas');

        if (!$incluirTodas) {
            $payload = Cache::remember('portfolio_public_categorias_v1', 300, function () {
                $todas = PortfolioCategoria::where('ativo', true)
                    ->orderBy('ordem', 'asc')
                    ->orderBy('id', 'asc')
                    ->get();

                $itensAtivos = PortfolioItem::where('ativo', true)->get(['categoria', 'servico']);
                return $this->montarRespostaCategorias($todas, $itensAtivos);
            });

            return response()->json($payload);
        }

        $todas = PortfolioCategoria::query()->orderBy('ordem', 'asc')->orderBy('id', 'asc')->get();
        $itensTodos = PortfolioItem::get(['categoria', 'servico']);

        return response()->json($this->montarRespostaCategorias($todas, $itensTodos));
    }

    private function montarRespostaCategorias($todas, $itens): array
    {
        $categorias = $todas->where('tipo', 'segmento')->values()->map(function ($cat) use ($itens) {
            $aliases = $this->resolverAliasesCategoria($cat->slug);
            $cat->total_itens = $itens->filter(fn ($it) => in_array(Str::lower((string) $it->categoria), $aliases, true))->count();
            return $cat;
        });

        $servicos = $todas->where('tipo', 'servico')->values()->map(function ($srv) use ($itens) {
            $aliases = $this->resolverAliasesServico($srv->slug);
            $srv->total_itens = $itens->filter(fn ($it) => in_array(Str::lower((string) $it->servico), $aliases, true))->count();
            return $srv;
        });

        return [
            'categorias' => $categorias,
            'servicos'   => $servicos,
            'todas'      => $todas,
        ];
    }

    public function storeCategoria(Request $request)
    {
        $request->validate([
            'nome'      => 'required|string|max:100',
            'slug'      => 'nullable|string|max:100',
            'descricao' => 'nullable|string|max:255',
            'tipo'      => 'required|in:segmento,servico',
            'ordem'     => 'nullable|integer',
            'ativo'     => 'nullable|boolean',
        ]);

        $slug = !empty($request->slug)
            ? Str::slug($request->slug)
            : Str::slug($request->nome);

        $originalSlug = $slug;
        $counter = 1;
        while (PortfolioCategoria::where('slug', $slug)->exists()) {
            $slug = "{$originalSlug}-{$counter}";
            $counter++;
        }

        $maxOrdem = PortfolioCategoria::where('tipo', $request->tipo)->max('ordem') ?? 0;

        $categoria = PortfolioCategoria::create([
            'nome'      => trim($request->nome),
            'slug'      => $slug,
            'descricao' => $request->filled('descricao') ? trim((string) $request->descricao) : null,
            'tipo'      => $request->tipo,
            'ordem'     => $request->has('ordem') ? (int) $request->ordem : $maxOrdem + 1,
            'ativo'     => $request->has('ativo') ? $request->boolean('ativo') : true,
        ]);

        $this->limparCachePortfolio();

        return response()->json($categoria, 201);
    }

    public function updateCategoria(Request $request, PortfolioCategoria $categoria)
    {
        $request->validate([
            'nome'      => 'sometimes|required|string|max:100',
            'slug'      => 'nullable|string|max:100',
            'descricao' => 'nullable|string|max:255',
            'tipo'      => 'nullable|in:segmento,servico',
            'ordem'     => 'nullable|integer',
            'ativo'     => 'nullable|boolean',
        ]);

        $dados = [];
        if ($request->has('nome')) {
            $dados['nome'] = trim($request->nome);
        }
        if ($request->has('descricao')) {
            $dados['descricao'] = trim((string) $request->descricao) ?: null;
        }
        if ($request->filled('slug')) {
            $slug = Str::slug($request->slug);
            if ($slug !== $categoria->slug && PortfolioCategoria::where('slug', $slug)->where('id', '!=', $categoria->id)->exists()) {
                return response()->json(['message' => 'Este identificador (slug) já está em uso.'], 422);
            }
            $dados['slug'] = $slug;
        }
        if ($request->has('tipo')) {
            $dados['tipo'] = $request->tipo;
        }
        if ($request->has('ordem')) {
            $dados['ordem'] = (int) $request->ordem;
        }
        if ($request->has('ativo')) {
            $dados['ativo'] = $request->boolean('ativo');
        }

        $slugAntigo = $categoria->slug;
        $categoria->update($dados);

        if (!empty($dados['slug']) && $dados['slug'] !== $slugAntigo) {
            $campo = $categoria->tipo === 'segmento' ? 'categoria' : 'servico';
            PortfolioItem::where($campo, $slugAntigo)->update([$campo => $dados['slug']]);
        }

        $this->limparCachePortfolio();

        return response()->json($categoria);
    }

    public function destroyCategoria(PortfolioCategoria $categoria)
    {
        $campo = $categoria->tipo === 'segmento' ? 'categoria' : 'servico';
        $totalVinculados = PortfolioItem::where($campo, $categoria->slug)->count();

        if ($totalVinculados > 0 && !request()->boolean('forcar')) {
            return response()->json([
                'message'          => "Esta categoria possui {$totalVinculados} trabalho(s) vinculado(s). Confirme para desvincular ou excluir.",
                'total_vinculados' => $totalVinculados,
            ], 409);
        }

        $categoria->delete();
        $this->limparCachePortfolio();
        return response()->json(['message' => 'Categoria removida com sucesso.']);
    }

    // ═══════════════════════════════════════════════════════════
    // CONFIGURAÇÃO DA PÁGINA PÚBLICA DO PORTFÓLIO (CMS)
    // ═══════════════════════════════════════════════════════════

    private function getOrCreatePortfolioPage(): LandingPage
    {
        $page = LandingPage::where('slug', 'portfolio')->first();
        if ($page) {
            return $page;
        }

        $defaults = PortfolioConfigService::defaults();

        return LandingPage::create([
            'slug'             => 'portfolio',
            'draft_config'     => $defaults,
            'published_config' => $defaults,
            'published_at'     => now(),
            'draft_updated_at' => now(),
        ]);
    }

    public function publicConfig()
    {
        $payload = Cache::remember('portfolio_page_config_public_v1', 300, function () {
            $page = $this->getOrCreatePortfolioPage();
            $config = PortfolioConfigService::mergeWithDefaults($page->published_config);

            $mainPage = LandingPage::where('slug', 'main')->first();
            $mainConfig = LandingPageConfigService::mergeWithDefaults($mainPage?->published_config);

            return [
                'config'         => $config,
                'brand_geral'    => $mainConfig['geral'],
                'links_config'   => $mainConfig['links_config'],
                'published_at'   => $page->published_at?->toIso8601String(),
            ];
        });

        return response()->json($payload);
    }

    public function adminConfig()
    {
        $page = $this->getOrCreatePortfolioPage();
        $draft = PortfolioConfigService::mergeWithDefaults($page->draft_config ?? $page->published_config);
        $published = PortfolioConfigService::mergeWithDefaults($page->published_config);
        $midias = LandingMedia::orderByDesc('id')->get();

        $mainPage = LandingPage::where('slug', 'main')->first();
        $mainConfig = LandingPageConfigService::mergeWithDefaults($mainPage?->published_config);

        return response()->json([
            'draft_config'            => $draft,
            'published_config'        => $published,
            'brand_geral'             => $mainConfig['geral'],
            'links_config'            => $mainConfig['links_config'],
            'published_at'            => $page->published_at?->toIso8601String(),
            'draft_updated_at'        => $page->draft_updated_at?->toIso8601String(),
            'has_unpublished_changes' => json_encode($draft) !== json_encode($published),
            'midias'                  => $midias,
        ]);
    }

    public function saveConfigDraft(Request $request)
    {
        $page = $this->getOrCreatePortfolioPage();
        $rawConfig = $request->input('config');

        if (!is_array($rawConfig)) {
            return response()->json(['message' => 'Formato de configuração inválido.'], 422);
        }

        try {
            $sanitized = PortfolioConfigService::sanitizeAndValidate($rawConfig);
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $page->update([
            'draft_config'     => $sanitized,
            'draft_updated_at' => now(),
            'updated_by'       => $request->user()?->id,
        ]);

        $published = PortfolioConfigService::mergeWithDefaults($page->published_config);

        return response()->json([
            'message'                 => 'Rascunho do portfólio salvo com sucesso.',
            'draft_config'            => $sanitized,
            'has_unpublished_changes' => json_encode($sanitized) !== json_encode($published),
        ]);
    }

    public function publishConfig(Request $request)
    {
        $page = $this->getOrCreatePortfolioPage();

        try {
            $configToPublish = $request->has('config') && is_array($request->input('config'))
                ? PortfolioConfigService::sanitizeAndValidate($request->input('config'))
                : PortfolioConfigService::sanitizeAndValidate($page->draft_config ?? $page->published_config ?? []);
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $now = now();
        $page->update([
            'draft_config'     => $configToPublish,
            'published_config' => $configToPublish,
            'published_at'     => $now,
            'draft_updated_at' => $now,
            'updated_by'       => $request->user()?->id,
            'published_by'     => $request->user()?->id,
        ]);
        Cache::forget('portfolio_page_config_public_v1');

        return response()->json([
            'message'                 => 'Página de portfólio publicada com sucesso!',
            'draft_config'            => $configToPublish,
            'published_config'        => $configToPublish,
            'published_at'            => $now->toIso8601String(),
            'has_unpublished_changes' => false,
        ]);
    }

    public function restoreConfig(Request $request)
    {
        $page = $this->getOrCreatePortfolioPage();
        $published = PortfolioConfigService::mergeWithDefaults($page->published_config);

        $page->update([
            'draft_config'     => $published,
            'draft_updated_at' => now(),
            'updated_by'       => $request->user()?->id,
        ]);

        return response()->json([
            'message'                 => 'Rascunho restaurado para a versão publicada.',
            'draft_config'            => $published,
            'has_unpublished_changes' => false,
        ]);
    }
}

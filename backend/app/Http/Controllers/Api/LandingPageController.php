<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LandingMedia;
use App\Models\LandingPage;
use App\Models\LandingPageRevision;
use App\Services\LandingImageService;
use App\Services\LandingPageConfigService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use InvalidArgumentException;

class LandingPageController extends Controller
{
    public function __construct(
        private readonly LandingImageService $imageService
    ) {}

    /**
     * Retorna ou inicializa o registro principal da landing page.
     */
    private function getOrCreateMainPage(): LandingPage
    {
        $page = LandingPage::where('slug', 'main')->first();
        if ($page) {
            return $page;
        }

        $defaults = LandingPageConfigService::defaults();

        return LandingPage::create([
            'slug'             => 'main',
            'draft_config'     => $defaults,
            'published_config' => $defaults,
            'published_at'     => now(),
            'draft_updated_at' => now(),
        ]);
    }

    /**
     * Endpoint público: retorna apenas a versão publicada da landing page.
     */
    public function publicShow()
    {
        $payload = Cache::remember('landing_page_public_v1', 300, function () {
            $page = $this->getOrCreateMainPage();
            $config = LandingPageConfigService::mergeWithDefaults($page->published_config);

            return [
                'config'       => $config,
                'published_at' => $page->published_at?->toIso8601String(),
                'updated_at'   => $page->updated_at?->toIso8601String(),
            ];
        });

        return response()->json($payload);
    }

    /**
     * Endpoint admin: retorna rascunho, publicado, revisões e biblioteca de mídias.
     */
    public function adminShow()
    {
        $page = $this->getOrCreateMainPage();
        $draft = LandingPageConfigService::mergeWithDefaults($page->draft_config ?? $page->published_config);
        $published = LandingPageConfigService::mergeWithDefaults($page->published_config);

        $revisions = $page->revisions()
            ->with('creator:id,name')
            ->limit(20)
            ->get()
            ->map(fn ($rev) => [
                'id'         => $rev->id,
                'note'       => $rev->note,
                'created_at' => $rev->created_at?->toIso8601String(),
                'creator'    => $rev->creator?->name ?? 'Sistema',
            ]);

        $midias = LandingMedia::orderByDesc('id')->get();

        return response()->json([
            'draft_config'            => $draft,
            'published_config'        => $published,
            'published_at'            => $page->published_at?->toIso8601String(),
            'draft_updated_at'        => $page->draft_updated_at?->toIso8601String(),
            'has_unpublished_changes' => json_encode($draft) !== json_encode($published),
            'revisions'               => $revisions,
            'midias'                  => $midias,
        ]);
    }

    /**
     * Salva alterações no rascunho sem publicar no site ao vivo.
     */
    public function saveDraft(Request $request)
    {
        $page = $this->getOrCreateMainPage();
        $rawConfig = $request->input('config');

        if (!is_array($rawConfig)) {
            return response()->json(['message' => 'Formato de configuração inválido.'], 422);
        }

        try {
            $sanitized = LandingPageConfigService::sanitizeAndValidate($rawConfig);
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $page->update([
            'draft_config'     => $sanitized,
            'draft_updated_at' => now(),
            'updated_by'       => $request->user()?->id,
        ]);

        $published = LandingPageConfigService::mergeWithDefaults($page->published_config);

        return response()->json([
            'message'                 => 'Rascunho salvo com sucesso.',
            'draft_config'            => $sanitized,
            'published_at'            => $page->published_at?->toIso8601String(),
            'draft_updated_at'        => $page->draft_updated_at?->toIso8601String(),
            'has_unpublished_changes' => json_encode($sanitized) !== json_encode($published),
        ]);
    }

    /**
     * Publica o rascunho (ou a configuração enviada) para a versão pública ao vivo,
     * registrando snapshot no histórico de versões.
     */
    public function publish(Request $request)
    {
        $page = $this->getOrCreateMainPage();

        try {
            $configToPublish = $request->has('config') && is_array($request->input('config'))
                ? LandingPageConfigService::sanitizeAndValidate($request->input('config'))
                : LandingPageConfigService::sanitizeAndValidate($page->draft_config ?? $page->published_config ?? []);
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        // Salva snapshot da versão publicada anterior (se existir) para permitir restauração
        if (!empty($page->published_config)) {
            LandingPageRevision::create([
                'landing_page_id' => $page->id,
                'config'          => $page->published_config,
                'note'            => trim((string) $request->input('note', '')) ?: ('Publicação anterior (' . ($page->published_at?->format('d/m/Y H:i') ?? now()->format('d/m/Y H:i')) . ')'),
                'created_by'      => $request->user()?->id,
            ]);

            // Mantém no máximo as últimas 25 revisões
            $excessIds = $page->revisions()->skip(25)->take(100)->pluck('id');
            if ($excessIds->isNotEmpty()) {
                LandingPageRevision::whereIn('id', $excessIds)->delete();
            }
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
        Cache::forget('landing_page_public_v1');

        return response()->json([
            'message'                 => 'Landing page publicada com sucesso!',
            'draft_config'            => $configToPublish,
            'published_config'        => $configToPublish,
            'published_at'            => $now->toIso8601String(),
            'draft_updated_at'        => $now->toIso8601String(),
            'has_unpublished_changes' => false,
        ]);
    }

    /**
     * Restaura o rascunho para a última versão publicada atual (descarta alterações não publicadas),
     * ou restaura uma revisão histórica específica quando `revision_id` for informado.
     */
    public function restorePublished(Request $request)
    {
        $page = $this->getOrCreateMainPage();

        if ($request->filled('revision_id')) {
            $revision = LandingPageRevision::where('landing_page_id', $page->id)
                ->find($request->integer('revision_id'));

            if (!$revision) {
                return response()->json(['message' => 'Versão histórica não encontrada.'], 404);
            }

            $restored = LandingPageConfigService::mergeWithDefaults($revision->config);
            $page->update([
                'draft_config'     => $restored,
                'draft_updated_at' => now(),
                'updated_by'       => $request->user()?->id,
            ]);

            return response()->json([
                'message'                 => 'Versão anterior carregada no rascunho. Clique em "Publicar alterações" para colocá-la no ar.',
                'draft_config'            => $restored,
                'draft_updated_at'        => $page->draft_updated_at?->toIso8601String(),
                'has_unpublished_changes' => json_encode($restored) !== json_encode(LandingPageConfigService::mergeWithDefaults($page->published_config)),
            ]);
        }

        $published = LandingPageConfigService::mergeWithDefaults($page->published_config);

        $page->update([
            'draft_config'     => $published,
            'draft_updated_at' => now(),
            'updated_by'       => $request->user()?->id,
        ]);

        return response()->json([
            'message'                 => 'Rascunho restaurado para a última versão publicada.',
            'draft_config'            => $published,
            'draft_updated_at'        => $page->draft_updated_at?->toIso8601String(),
            'has_unpublished_changes' => false,
        ]);
    }

    /**
     * Lista imagens da biblioteca de mídia.
     */
    public function listMedia(Request $request)
    {
        $query = LandingMedia::orderByDesc('id');
        if ($request->filled('categoria') && $request->categoria !== 'todas') {
            $query->where('categoria', $request->categoria);
        }
        return response()->json($query->get());
    }

    /**
     * Faz upload e otimização automática de imagem (JPG, PNG, WebP) para a biblioteca.
     */
    public function uploadMedia(Request $request)
    {
        $request->validate([
            'arquivo'   => 'required|file|mimes:jpg,jpeg,png,webp|max:10240',
            'titulo'    => 'nullable|string|max:150',
            'categoria' => 'nullable|string|in:banner,categoria,branding,favicon,geral',
        ], [
            'arquivo.required' => 'Selecione uma imagem para enviar.',
            'arquivo.mimes'    => 'Formato inválido. Utilize apenas imagens JPG, PNG ou WebP.',
            'arquivo.max'      => 'A imagem deve ter no máximo 10 MB.',
        ]);

        $categoria = $request->input('categoria', 'geral');
        $file = $request->file('arquivo');

        try {
            $processed = $this->imageService->processAndStore($file, $categoria);
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $titulo = trim((string) $request->input('titulo', ''));
        if ($titulo === '') {
            $titulo = pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME) ?: 'Imagem';
        }

        $media = LandingMedia::create([
            'titulo'              => mb_substr($titulo, 0, 150),
            'filename'            => $processed['filename'],
            'path'                => $processed['path'],
            'url'                 => $processed['url'],
            'mime_type'           => $processed['mime_type'],
            'extension'           => $processed['extension'],
            'size_bytes'          => $processed['size_bytes'],
            'original_size_bytes' => $processed['original_size_bytes'],
            'width'               => $processed['width'],
            'height'              => $processed['height'],
            'categoria'           => $categoria,
            'uploaded_by'         => $request->user()?->id,
        ]);

        return response()->json($media, 201);
    }

    /**
     * Substitui o arquivo de uma imagem existente na biblioteca e atualiza referências na landing page.
     */
    public function replaceMedia(Request $request, LandingMedia $midia)
    {
        $request->validate([
            'arquivo' => 'required|file|mimes:jpg,jpeg,png,webp|max:10240',
            'titulo'  => 'nullable|string|max:150',
        ], [
            'arquivo.required' => 'Selecione a nova imagem para substituição.',
            'arquivo.mimes'    => 'Formato inválido. Utilize apenas JPG, PNG ou WebP.',
            'arquivo.max'      => 'A imagem deve ter no máximo 10 MB.',
        ]);

        try {
            $processed = $this->imageService->processAndStore($request->file('arquivo'), $midia->categoria ?? 'geral');
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $oldUrl = $midia->url;
        $oldPath = $midia->path;

        $midia->update([
            'titulo'              => $request->filled('titulo') ? mb_substr(trim((string) $request->titulo), 0, 150) : $midia->titulo,
            'filename'            => $processed['filename'],
            'path'                => $processed['path'],
            'url'                 => $processed['url'],
            'mime_type'           => $processed['mime_type'],
            'extension'           => $processed['extension'],
            'size_bytes'          => $processed['size_bytes'],
            'original_size_bytes' => $processed['original_size_bytes'],
            'width'               => $processed['width'],
            'height'              => $processed['height'],
        ]);

        $this->imageService->deletePath($oldPath);

        // Atualiza automaticamente referências na landing page (rascunho e publicado)
        $page = $this->getOrCreateMainPage();
        if ($oldUrl && $oldUrl !== $processed['url']) {
            $draft = is_array($page->draft_config)
                ? LandingPageConfigService::replaceUrlInConfig($page->draft_config, $oldUrl, $processed['url'])
                : $page->draft_config;
            $published = is_array($page->published_config)
                ? LandingPageConfigService::replaceUrlInConfig($page->published_config, $oldUrl, $processed['url'])
                : $page->published_config;

            $page->update([
                'draft_config'     => $draft,
                'published_config' => $published,
            ]);
            Cache::forget('landing_page_public_v1');
        }

        return response()->json($midia);
    }

    /**
     * Exclui uma imagem da biblioteca de mídia.
     */
    public function deleteMedia(LandingMedia $midia)
    {
        $this->imageService->deletePath($midia->path);
        $midia->delete();

        return response()->json(['message' => 'Imagem removida da biblioteca.']);
    }
}


<?php

use Illuminate\Support\Facades\Route;

// Fallback para servir arquivos do storage (quando o symlink público da hospedagem falhar ou não existir)
Route::get('/storage/{path}', function (string $path) {
    $path = ltrim(str_replace(chr(92), '/', rawurldecode($path)), '/');

    // Bloqueia path traversal, bytes nulos e arquivos ocultos (.env, .htaccess...)
    if ($path === '' || str_contains($path, '..') || str_contains($path, chr(0))
        || preg_match('#(^|/)\.#', $path)) {
        abort(403);
    }

    // Somente locais públicos (nunca storage/app/private nem a raiz de storage/app)
    $bases = array_filter([
        realpath(storage_path('app/public')),
        realpath(public_path('storage')),
    ]);

    foreach ($bases as $base) {
        $real = realpath($base . DIRECTORY_SEPARATOR . $path);
        if ($real === false || !is_file($real)) {
            continue;
        }
        // Garante que o arquivo resolvido continua dentro da pasta base
        if (!str_starts_with($real, $base . DIRECTORY_SEPARATOR)) {
            continue;
        }

        $ext = strtolower(pathinfo($real, PATHINFO_EXTENSION));
        $imagens = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'ico'];
        $headers = [
            'Access-Control-Allow-Origin'    => '*',
            'Cache-Control'                  => 'public, max-age=86400',
            'X-Content-Type-Options'         => 'nosniff',
            // Impede execução de scripts em qualquer arquivo enviado por usuários (SVG/HTML)
            'Content-Security-Policy'        => "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
        ];

        // Tudo que não é imagem raster/PDF/SVG inerte é forçado a download
        if (in_array($ext, ['html', 'htm', 'xhtml', 'xml', 'js', 'mjs', 'php', 'phtml', 'phar'], true)) {
            $headers['Content-Type'] = 'application/octet-stream';
            $headers['Content-Disposition'] = 'attachment';
        } elseif ($ext === 'svg') {
            $headers['Content-Type'] = 'image/svg+xml';
        } elseif (!in_array($ext, array_merge($imagens, ['pdf']), true)) {
            $headers['Content-Disposition'] = 'attachment';
        }

        return response()->file($real, $headers);
    }

    abort(404, 'Arquivo não encontrado no storage.');
})->where('path', '.*');

// Serve o frontend React SPA para qualquer rota web que não seja da API ou Storage
Route::get('/{any?}', function (\Illuminate\Http\Request $request, ?string $any = null) {
    $indexPath = public_path('index.html');
    if (file_exists($indexPath)) {
        $html = file_get_contents($indexPath);

        // Injeta SEO/Favicon dinâmicos da Landing Page publicada para crawlers e navegador
        try {
            if (\Illuminate\Support\Facades\Schema::hasTable('landing_pages')) {
                $page = \App\Models\LandingPage::where('slug', 'main')->first();
                if ($page && is_array($page->published_config)) {
                    $geral = $page->published_config['geral'] ?? [];
                    $seoTitle = trim((string) ($geral['seo_titulo'] ?? ''));
                    $seoDesc  = trim((string) ($geral['seo_descricao'] ?? ''));
                    $seoImg   = trim((string) ($geral['seo_imagem'] ?? ''));
                    $favicon  = trim((string) ($geral['favicon_url'] ?? ''));

                    if ($seoTitle !== '') {
                        $safeTitle = e($seoTitle);
                        $html = preg_replace('/<title>.*?<\/title>/is', "<title>{$safeTitle}</title>", $html, 1) ?? $html;
                        $html = preg_replace('/(<meta\s+property="og:title"\s+content=")[^"]*(")/i', '${1}' . $safeTitle . '${2}', $html, 1) ?? $html;
                    }
                    if ($seoDesc !== '') {
                        $safeDesc = e($seoDesc);
                        $html = preg_replace('/(<meta\s+property="og:description"\s+content=")[^"]*(")/i', '${1}' . $safeDesc . '${2}', $html, 1) ?? $html;
                        if (!str_contains($html, 'name="description"')) {
                            $html = str_replace('</head>', "    <meta name=\"description\" content=\"{$safeDesc}\" />\n  </head>", $html);
                        } else {
                            $html = preg_replace('/(<meta\s+name="description"\s+content=")[^"]*(")/i', '${1}' . $safeDesc . '${2}', $html, 1) ?? $html;
                        }
                    }
                    if ($seoImg !== '') {
                        $absImg = str_starts_with($seoImg, 'http') ? $seoImg : ($request->getSchemeAndHttpHost() . '/' . ltrim($seoImg, '/'));
                        $safeImg = e($absImg);
                        $html = preg_replace('/(<meta\s+property="og:image"\s+content=")[^"]*(")/i', '${1}' . $safeImg . '${2}', $html, 1) ?? $html;
                    }
                    if ($favicon !== '') {
                        $safeFav = e($favicon);
                        $html = preg_replace('/(<link\s+rel="icon"[^>]*href=")[^"]*(")/i', '${1}' . $safeFav . '${2}', $html, 1) ?? $html;
                    }
                }
            }

            // SEO & Open Graph dinâmicos para a página pública de Portfólio e projetos individuais
            $pathTrimmed = trim((string) ($any ?? ''), '/');
            $projetoId = null;
            if (preg_match('#^portfolio/projeto/(\d+)$#', $pathTrimmed, $m)) {
                $projetoId = (int) $m[1];
            } elseif ($pathTrimmed === 'portfolio' && ($request->filled('projeto') || $request->filled('item'))) {
                $projetoId = (int) ($request->query('projeto') ?? $request->query('item'));
            }

            if ($projetoId && \Illuminate\Support\Facades\Schema::hasTable('portfolio_itens')) {
                $item = \App\Models\PortfolioItem::where('id', $projetoId)->where('ativo', true)->first();
                if ($item) {
                    $ref = $item->referencia ?: ('CD-' . str_pad((string) $item->id, 4, '0', STR_PAD_LEFT));
                    $pTitle = e("{$item->titulo} ({$ref}) — Portfólio Camiseta Design");
                    $pDesc = e(mb_substr(trim((string) ($item->subtitulo ?: $item->descricao ?: 'Projeto desenvolvido pela Camiseta Design.')), 0, 220));
                    $rawImg = (string) ($item->imagem_principal ?: '/og-image.png');
                    $absImg = str_starts_with($rawImg, 'http') ? $rawImg : ($request->getSchemeAndHttpHost() . '/' . ltrim($rawImg, '/'));
                    $pImg = e($absImg);

                    $html = preg_replace('/<title>.*?<\/title>/is', "<title>{$pTitle}</title>", $html, 1) ?? $html;
                    $html = preg_replace('/(<meta\s+property="og:title"\s+content=")[^"]*(")/i', '${1}' . $pTitle . '${2}', $html, 1) ?? $html;
                    $html = preg_replace('/(<meta\s+property="og:description"\s+content=")[^"]*(")/i', '${1}' . $pDesc . '${2}', $html, 1) ?? $html;
                    $html = preg_replace('/(<meta\s+name="description"\s+content=")[^"]*(")/i', '${1}' . $pDesc . '${2}', $html, 1) ?? $html;
                    $html = preg_replace('/(<meta\s+property="og:image"\s+content=")[^"]*(")/i', '${1}' . $pImg . '${2}', $html, 1) ?? $html;
                }
            } elseif ($pathTrimmed === 'portfolio' && \Illuminate\Support\Facades\Schema::hasTable('landing_pages')) {
                $pPage = \App\Models\LandingPage::where('slug', 'portfolio')->first();
                if ($pPage && is_array($pPage->published_config)) {
                    $pGeral = $pPage->published_config['geral'] ?? [];
                    if (!empty($pGeral['seo_titulo'])) {
                        $safeT = e((string) $pGeral['seo_titulo']);
                        $html = preg_replace('/<title>.*?<\/title>/is', "<title>{$safeT}</title>", $html, 1) ?? $html;
                        $html = preg_replace('/(<meta\s+property="og:title"\s+content=")[^"]*(")/i', '${1}' . $safeT . '${2}', $html, 1) ?? $html;
                    }
                    if (!empty($pGeral['seo_descricao'])) {
                        $safeD = e((string) $pGeral['seo_descricao']);
                        $html = preg_replace('/(<meta\s+property="og:description"\s+content=")[^"]*(")/i', '${1}' . $safeD . '${2}', $html, 1) ?? $html;
                        $html = preg_replace('/(<meta\s+name="description"\s+content=")[^"]*(")/i', '${1}' . $safeD . '${2}', $html, 1) ?? $html;
                    }
                    if (!empty($pGeral['seo_imagem'])) {
                        $rawI = (string) $pGeral['seo_imagem'];
                        $absI = str_starts_with($rawI, 'http') ? $rawI : ($request->getSchemeAndHttpHost() . '/' . ltrim($rawI, '/'));
                        $html = preg_replace('/(<meta\s+property="og:image"\s+content=")[^"]*(")/i', '${1}' . e($absI) . '${2}', $html, 1) ?? $html;
                    }
                }
            }
        } catch (\Throwable) {
            // Silencioso: fallback para index.html padrão
        }

        return response($html, 200, [
            'Content-Type' => 'text/html; charset=UTF-8',
        ]);
    }
    return response()->json([
        'app'     => config('app.name'),
        'status'  => 'ok',
        'message' => 'Frontend build não encontrado em public/index.html. Execute npm run build.'
    ]);
})->where('any', '^(?!api|storage).*$');

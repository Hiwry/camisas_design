<?php

namespace App\Services;

use InvalidArgumentException;

class LandingPageConfigService
{
    public static function defaults(): array
    {
        return [
            'geral' => [
                'empresa_nome'         => 'Camiseta Design',
                'empresa_subtitulo'    => 'Personalizados',
                'logo_url'             => '/logo.svg',
                'logo_tamanho_desktop' => 76,
                'logo_tamanho_mobile'  => 56,
                'mostrar_texto_logo'   => true,
                'favicon_url'          => '/favicon.png',
                'cor_fundo'            => '#080808',
                'cor_primaria'         => '#FFC400',
                'cor_texto'            => '#FFFFFF',
                'cor_card'             => '#111113',
                'horario_atendimento'  => 'Seg a Sex: 08h às 18h | Sáb: 08h às 12h',
                'endereco_comercial'   => 'Maceió — Alagoas',
                'rodape_texto'         => 'Confecção personalizada, sublimação total, sublimação localizada e criação de artes para confecções.',
                'rodape_direitos'      => '© ' . date('Y') . ' Camiseta Design. Todos os direitos reservados.',
                'seo_titulo'           => 'Camiseta Design — Sua ideia. Sua camisa.',
                'seo_descricao'        => 'Personalização sem quantidade mínima. Confecção personalizada, sublimação total, sublimação localizada e criação de artes para confecções.',
                'seo_imagem'           => '/og-image.png',
            ],
            'hero' => [
                'titulo_linha_1'       => 'Sua ideia.',
                'titulo_destaque'      => 'Sua camisa.',
                'subtitulo'            => 'Personalização sem quantidade mínima.',
                'carrossel_ativo'      => false,
                'carrossel_intervalo_ms' => 5000,
                'banners'              => [
                    [
                        'id'             => 'banner-1',
                        'titulo_interno' => 'Camisa Destaque Principal',
                        'imagem_desktop' => '/landing/hero-camisa-destaque.jpg',
                        'imagem_mobile'  => '',
                        'alt'            => 'Camisa personalizada Camiseta Design',
                        'pos_x'                => 50,
                        'pos_y'                => 50,
                        'zoom'                 => 100,
                        'enquadramento'        => 'contain',
                        'pos_x_mobile'         => 50,
                        'pos_y_mobile'         => 50,
                        'zoom_mobile'          => 100,
                        'enquadramento_mobile' => 'contain',
                        'ordem'                => 0,
                        'ativo'                => true,
                    ],
                ],
            ],
            'diferenciais' => [
                ['id' => 'dif-1', 'icone' => 'zap',     'texto' => 'Produção rápida.',            'ordem' => 0, 'ativo' => true],
                ['id' => 'dif-2', 'icone' => 'award',   'texto' => 'Alta qualidade.',             'ordem' => 1, 'ativo' => true],
                ['id' => 'dif-3', 'icone' => 'palette', 'texto' => 'Arte profissional.',          'ordem' => 2, 'ativo' => true],
                ['id' => 'dif-4', 'icone' => 'package', 'texto' => 'Enviamos para todo o Brasil.', 'ordem' => 3, 'ativo' => true],
            ],
            'links_config' => [
                'whatsapp_numero'   => '',
                'whatsapp_mensagem' => 'Olá! Vim pela página da Camiseta Design e gostaria de fazer um orçamento.',
            ],
            'links' => [
                [
                    'id'                     => 'link-whatsapp',
                    'tipo'                   => 'whatsapp',
                    'titulo'                 => 'WhatsApp',
                    'descricao'              => 'Tire dúvidas e faça seu pedido.',
                    'url'                    => '',
                    'icone'                  => 'whatsapp',
                    'visivel'                => true,
                    'comportamento_sem_link' => 'em_breve',
                    'ordem'                  => 0,
                ],
                [
                    'id'                     => 'link-instagram',
                    'tipo'                   => 'instagram',
                    'titulo'                 => 'Instagram',
                    'descricao'              => 'Acompanhe novidades e lançamentos.',
                    'url'                    => 'https://www.instagram.com/camisetadesign_/',
                    'icone'                  => 'instagram',
                    'visivel'                => true,
                    'comportamento_sem_link' => 'em_breve',
                    'ordem'                  => 1,
                ],
                [
                    'id'                     => 'link-catalogo',
                    'tipo'                   => 'catalogo',
                    'titulo'                 => 'Ver catálogo',
                    'descricao'              => 'Conheça nossos modelos e artes.',
                    'url'                    => 'https://camisetadesign.com.br/portfolio',
                    'icone'                  => 'book',
                    'visivel'                => true,
                    'comportamento_sem_link' => 'em_breve',
                    'ordem'                  => 2,
                ],
                [
                    'id'                     => 'link-shopee',
                    'tipo'                   => 'shopee',
                    'titulo'                 => 'Loja Shopee',
                    'descricao'              => 'Compre online e receba em casa.',
                    'url'                    => '',
                    'icone'                  => 'bag',
                    'visivel'                => true,
                    'comportamento_sem_link' => 'em_breve',
                    'ordem'                  => 3,
                ],
            ],
            'categorias' => [
                [
                    'id'        => 'cat-1',
                    'titulo'    => 'Camisas personalizadas',
                    'descricao' => 'Fardamentos esportivos, eventos e peças exclusivas.',
                    'imagem'    => '/landing/cat-camisas-personalizadas.jpg',
                    'link'      => '/portfolio?categoria=esportivos',
                    'ordem'     => 0,
                    'ativo'     => true,
                ],
                [
                    'id'        => 'cat-2',
                    'titulo'    => 'Coleção anime',
                    'descricao' => 'Artes autorais e vibrantes em alta definição.',
                    'imagem'    => '/landing/cat-colecao-anime.jpg',
                    'link'      => '/portfolio?busca=anime',
                    'ordem'     => 1,
                    'ativo'     => true,
                ],
                [
                    'id'        => 'cat-3',
                    'titulo'    => 'Sublimação localizada',
                    'descricao' => 'Aplicações precisas com toque zero e acabamento premium.',
                    'imagem'    => '/landing/cat-sublimacao-localizada.svg',
                    'link'      => '/portfolio?servico=sublimacao',
                    'ordem'     => 2,
                    'ativo'     => true,
                ],
                [
                    'id'        => 'cat-4',
                    'titulo'    => 'Artes para confecções',
                    'descricao' => 'Criação profissional e arquivos prontos para produção.',
                    'imagem'    => '/landing/cat-artes-confeccoes.svg',
                    'link'      => '/portfolio?servico=logos',
                    'ordem'     => 3,
                    'ativo'     => true,
                ],
            ],
        ];
    }

    /**
     * Mescla com defaults garantindo todas as chaves esperadas.
     */
    public static function mergeWithDefaults(?array $config): array
    {
        $defaults = self::defaults();
        if (empty($config)) {
            return $defaults;
        }

        $merged = $defaults;
        $merged['geral'] = array_merge($defaults['geral'], $config['geral'] ?? []);
        $merged['hero'] = array_merge($defaults['hero'], $config['hero'] ?? []);
        $merged['links_config'] = array_merge($defaults['links_config'], $config['links_config'] ?? []);

        if (isset($config['hero']['banners']) && is_array($config['hero']['banners'])) {
            $merged['hero']['banners'] = array_map(function ($b) {
                if (!is_array($b)) {
                    return $b;
                }
                $posX = $b['pos_x'] ?? 50;
                $posY = $b['pos_y'] ?? 50;
                $zoom = $b['zoom'] ?? 100;
                $enq  = $b['enquadramento'] ?? 'contain';

                return array_merge([
                    'pos_x_mobile'         => $posX,
                    'pos_y_mobile'         => $posY,
                    'zoom_mobile'          => $zoom,
                    'enquadramento_mobile' => $enq,
                ], $b);
            }, array_values($config['hero']['banners']));
        }
        if (isset($config['diferenciais']) && is_array($config['diferenciais'])) {
            $merged['diferenciais'] = array_values($config['diferenciais']);
        }
        if (isset($config['links']) && is_array($config['links'])) {
            $merged['links'] = array_values($config['links']);
        }
        if (isset($config['categorias']) && is_array($config['categorias'])) {
            $merged['categorias'] = array_values($config['categorias']);
        }

        return $merged;
    }

    /**
     * Valida e sanitiza toda a estrutura da configuração enviada pelo painel admin.
     */
    public static function sanitizeAndValidate(array $input): array
    {
        $base = self::mergeWithDefaults($input);

        // Geral
        $geral = $base['geral'];
        $geral['empresa_nome']         = self::cleanText($geral['empresa_nome'] ?? 'Camiseta Design', 100);
        $geral['empresa_subtitulo']    = self::cleanText($geral['empresa_subtitulo'] ?? '', 100);
        $geral['logo_url']             = self::validateSafeUrl($geral['logo_url'] ?? '/logo.svg', 'URL da logomarca') ?: '/logo.svg';
        $geral['logo_tamanho_desktop'] = max(32, min(180, (int) ($geral['logo_tamanho_desktop'] ?? 76)));
        $geral['logo_tamanho_mobile']  = max(28, min(140, (int) ($geral['logo_tamanho_mobile'] ?? 56)));
        $geral['mostrar_texto_logo']   = (bool) ($geral['mostrar_texto_logo'] ?? true);
        $geral['favicon_url']          = self::validateSafeUrl($geral['favicon_url'] ?? '/favicon.png', 'URL do favicon') ?: '/favicon.png';
        $geral['cor_fundo']            = self::validateHex($geral['cor_fundo'] ?? '#080808', '#080808');
        $geral['cor_primaria']         = self::validateHex($geral['cor_primaria'] ?? '#FFC400', '#FFC400');
        $geral['cor_texto']            = self::validateHex($geral['cor_texto'] ?? '#FFFFFF', '#FFFFFF');
        $geral['cor_card']             = self::validateHex($geral['cor_card'] ?? '#111113', '#111113');
        $geral['horario_atendimento']  = self::cleanText($geral['horario_atendimento'] ?? '', 180);
        $geral['endereco_comercial']   = self::cleanText($geral['endereco_comercial'] ?? '', 180);
        $geral['rodape_texto']         = self::cleanText($geral['rodape_texto'] ?? '', 400);
        $geral['rodape_direitos']      = self::cleanText($geral['rodape_direitos'] ?? '', 200);
        $geral['seo_titulo']           = self::cleanText($geral['seo_titulo'] ?? '', 160);
        $geral['seo_descricao']        = self::cleanText($geral['seo_descricao'] ?? '', 320);
        $geral['seo_imagem']           = self::validateSafeUrl($geral['seo_imagem'] ?? '/og-image.png', 'Imagem SEO') ?: '/og-image.png';
        $base['geral'] = $geral;

        // Hero
        $hero = $base['hero'];
        $hero['titulo_linha_1']         = self::cleanText($hero['titulo_linha_1'] ?? '', 120);
        $hero['titulo_destaque']        = self::cleanText($hero['titulo_destaque'] ?? '', 120);
        $hero['subtitulo']              = self::cleanText($hero['subtitulo'] ?? '', 240);
        $hero['carrossel_ativo']        = (bool) ($hero['carrossel_ativo'] ?? false);
        $hero['carrossel_intervalo_ms'] = max(2000, min(15000, (int) ($hero['carrossel_intervalo_ms'] ?? 5000)));

        $banners = [];
        foreach (($hero['banners'] ?? []) as $idx => $b) {
            if (!is_array($b)) {
                continue;
            }
            $imgDesktop = self::validateSafeUrl($b['imagem_desktop'] ?? '', 'Imagem desktop do banner');
            $imgMobile  = self::validateSafeUrl($b['imagem_mobile'] ?? '', 'Imagem mobile do banner');
            $enq        = in_array($b['enquadramento'] ?? 'contain', ['contain', 'cover'], true) ? $b['enquadramento'] : 'contain';
            $posX       = max(0, min(100, (int) ($b['pos_x'] ?? 50)));
            $posY       = max(0, min(100, (int) ($b['pos_y'] ?? 50)));
            $zoom       = max(50, min(200, (int) ($b['zoom'] ?? 100)));
            $enqMobile  = in_array($b['enquadramento_mobile'] ?? $enq, ['contain', 'cover'], true) ? ($b['enquadramento_mobile'] ?? $enq) : $enq;
            $banners[] = [
                'id'                   => self::cleanId($b['id'] ?? ('banner-' . ($idx + 1))),
                'titulo_interno'       => self::cleanText($b['titulo_interno'] ?? ('Banner ' . ($idx + 1)), 120),
                'imagem_desktop'       => $imgDesktop,
                'imagem_mobile'        => $imgMobile,
                'alt'                  => self::cleanText($b['alt'] ?? 'Camisa personalizada', 160),
                'pos_x'                => $posX,
                'pos_y'                => $posY,
                'zoom'                 => $zoom,
                'enquadramento'        => $enq,
                'pos_x_mobile'         => max(0, min(100, (int) ($b['pos_x_mobile'] ?? $posX))),
                'pos_y_mobile'         => max(0, min(100, (int) ($b['pos_y_mobile'] ?? $posY))),
                'zoom_mobile'          => max(50, min(200, (int) ($b['zoom_mobile'] ?? $zoom))),
                'enquadramento_mobile' => $enqMobile,
                'ordem'                => $idx,
                'ativo'                => isset($b['ativo']) ? (bool) $b['ativo'] : true,
            ];
        }
        $hero['banners'] = $banners;
        $base['hero'] = $hero;

        // Diferenciais
        $difs = [];
        $iconesValidos = ['zap', 'award', 'palette', 'package', 'shield', 'sparkles', 'clock', 'truck', 'check'];
        foreach (($base['diferenciais'] ?? []) as $idx => $d) {
            if (!is_array($d)) {
                continue;
            }
            $icone = in_array($d['icone'] ?? 'zap', $iconesValidos, true) ? $d['icone'] : 'zap';
            $difs[] = [
                'id'    => self::cleanId($d['id'] ?? ('dif-' . ($idx + 1))),
                'icone' => $icone,
                'texto' => self::cleanText($d['texto'] ?? '', 120),
                'ordem' => $idx,
                'ativo' => isset($d['ativo']) ? (bool) $d['ativo'] : true,
            ];
        }
        $base['diferenciais'] = $difs;

        // Links config
        $whatsNum = preg_replace('/\D+/', '', (string) ($base['links_config']['whatsapp_numero'] ?? ''));
        if ($whatsNum !== '' && (strlen($whatsNum) < 10 || strlen($whatsNum) > 15)) {
            throw new InvalidArgumentException('Número de WhatsApp inválido. Informe DDD + número (10 a 15 dígitos).');
        }
        $base['links_config'] = [
            'whatsapp_numero'   => $whatsNum,
            'whatsapp_mensagem' => self::cleanText($base['links_config']['whatsapp_mensagem'] ?? '', 500),
        ];

        // Links cards
        $links = [];
        foreach (($base['links'] ?? []) as $idx => $l) {
            if (!is_array($l)) {
                continue;
            }
            $tipo = in_array($l['tipo'] ?? 'custom', ['whatsapp', 'instagram', 'catalogo', 'shopee', 'custom'], true)
                ? $l['tipo']
                : 'custom';
            $comp = in_array($l['comportamento_sem_link'] ?? 'em_breve', ['em_breve', 'ocultar'], true)
                ? $l['comportamento_sem_link']
                : 'em_breve';
            $icone = in_array($l['icone'] ?? 'link', ['whatsapp', 'instagram', 'book', 'bag', 'link', 'sparkles'], true)
                ? $l['icone']
                : 'link';

            $links[] = [
                'id'                     => self::cleanId($l['id'] ?? ('link-' . ($idx + 1))),
                'tipo'                   => $tipo,
                'titulo'                 => self::cleanText($l['titulo'] ?? '', 80),
                'descricao'              => self::cleanText($l['descricao'] ?? '', 180),
                'url'                    => self::validateSafeUrl($l['url'] ?? '', 'URL do link "' . ($l['titulo'] ?? $tipo) . '"'),
                'icone'                  => $icone,
                'visivel'                => isset($l['visivel']) ? (bool) $l['visivel'] : true,
                'comportamento_sem_link' => $comp,
                'ordem'                  => $idx,
            ];
        }
        $base['links'] = $links;

        // Categorias
        $categorias = [];
        foreach (($base['categorias'] ?? []) as $idx => $c) {
            if (!is_array($c)) {
                continue;
            }
            $titulo = self::cleanText($c['titulo'] ?? '', 100);
            if ($titulo === '') {
                throw new InvalidArgumentException('Todas as categorias precisam ter um título.');
            }
            $categorias[] = [
                'id'        => self::cleanId($c['id'] ?? ('cat-' . ($idx + 1))),
                'titulo'    => $titulo,
                'descricao' => self::cleanText($c['descricao'] ?? '', 220),
                'imagem'    => self::validateSafeUrl($c['imagem'] ?? '', 'Imagem da categoria "' . $titulo . '"'),
                'link'      => self::validateSafeUrl($c['link'] ?? '', 'Link da categoria "' . $titulo . '"'),
                'ordem'     => $idx,
                'ativo'     => isset($c['ativo']) ? (bool) $c['ativo'] : true,
            ];
        }
        $base['categorias'] = $categorias;

        return $base;
    }

    /**
     * Substitui todas as ocorrências de uma URL antiga pela nova dentro do array de configuração.
     */
    public static function replaceUrlInConfig(array $config, string $oldUrl, string $newUrl): array
    {
        array_walk_recursive($config, function (&$value) use ($oldUrl, $newUrl) {
            if (is_string($value) && $value === $oldUrl) {
                $value = $newUrl;
            }
        });
        return $config;
    }

    private static function cleanText(?string $value, int $maxLen): string
    {
        $clean = trim(strip_tags((string) $value));
        return mb_substr($clean, 0, $maxLen);
    }

    private static function cleanId(string $id): string
    {
        $clean = preg_replace('/[^a-zA-Z0-9_-]/', '', $id);
        return $clean !== '' ? mb_substr($clean, 0, 50) : ('item-' . uniqid());
    }

    private static function validateHex(?string $color, string $fallback): string
    {
        $c = trim((string) $color);
        return preg_match('/^#[0-9A-Fa-f]{6}$/', $c) ? strtoupper($c) : $fallback;
    }

    public static function validateSafeUrl(?string $url, string $fieldLabel = 'URL'): string
    {
        $u = trim((string) $url);
        if ($u === '') {
            return '';
        }

        // Permite rotas internas relativas iniciando com / (ex: /portfolio, /storage/...)
        if (str_starts_with($u, '/') && !str_starts_with($u, '//')) {
            if (preg_match('/[\x00-\x1F\x7F<>"{}|\\\\^`]/', $u)) {
                throw new InvalidArgumentException("{$fieldLabel} contém caracteres inválidos.");
            }
            return $u;
        }

        // Caso contrário exige URL http/https válida
        if (!preg_match('#^https?://#i', $u)) {
            throw new InvalidArgumentException("{$fieldLabel} inválida. Use https://, http:// ou caminho relativo iniciado por /.");
        }

        if (filter_var($u, FILTER_VALIDATE_URL) === false) {
            throw new InvalidArgumentException("{$fieldLabel} não é uma URL válida.");
        }

        return $u;
    }
}

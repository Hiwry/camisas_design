<?php

namespace App\Services;

use InvalidArgumentException;

class PortfolioConfigService
{
    public static function defaults(): array
    {
        return [
            'geral' => [
                'titulo_pagina'           => 'Portfólio — Camiseta Design',
                'subtitulo_cabecalho'     => 'Design & Estamparia',
                'seo_titulo'              => 'Portfólio — Camiseta Design | Criatividade que Veste Identidade',
                'seo_descricao'           => 'Transformamos ideias em estampas profissionais, prontas para produção. Uniformes esportivos, fardamentos empresariais, abadás, eventos e identidade visual.',
                'seo_imagem'              => '/og-image.png',
                'whatsapp_numero'         => '',
                'whatsapp_mensagem_geral' => 'Olá! Estava navegando pelo portfólio da Camiseta Design e gostaria de solicitar um orçamento.',
                'link_orcamento_geral'    => '',
                'mostrar_nav_mobile'      => true,
            ],
            'hero' => [
                'badge_texto'            => 'Estúdio Criativo para Confecções & Marcas',
                'titulo_linha_1'         => 'CRIATIVIDADE QUE',
                'titulo_destaque'        => 'VESTE IDENTIDADE.',
                'subtitulo'              => 'Transformamos ideias em estampas profissionais, prontas para produção.',
                'botao_primario_texto'   => 'Conheça nossos trabalhos',
                'botao_primario_link'    => '#projetos-selecionados',
                'botao_secundario_texto' => 'Seja uma confecção parceira',
                'botao_secundario_link'  => '#confeccoes-parceiras',
                'altura_desktop'         => 'compacto',
                'altura_mobile'          => 'compacto',
                'carrossel_ativo'        => false,
                'carrossel_intervalo_ms' => 5000,
                'banners'                => [
                    [
                        'id'             => 'pbanner-1',
                        'titulo_interno' => 'Mockups Realistas Principal',
                        'imagem_desktop' => '/landing/hero-camisa-destaque.jpg',
                        'imagem_mobile'  => '/landing/hero-camisa-destaque.jpg',
                        'alt'            => 'Mockups realistas de camisas personalizadas Camiseta Design',
                        'pos_x'          => 50,
                        'pos_y'          => 50,
                        'zoom'           => 100,
                        'enquadramento'  => 'cover',
                        'ordem'          => 0,
                        'ativo'          => true,
                    ],
                ],
            ],
            'diferenciais' => [
                ['id' => 'pdif-1', 'icone' => 'palette',   'texto' => 'Design especializado.',      'ordem' => 0, 'ativo' => true],
                ['id' => 'pdif-2', 'icone' => 'check',     'texto' => 'Artes prontas para produção.', 'ordem' => 1, 'ativo' => true],
                ['id' => 'pdif-3', 'icone' => 'zap',       'texto' => 'Agilidade na criação.',       'ordem' => 2, 'ativo' => true],
                ['id' => 'pdif-4', 'icone' => 'message',   'texto' => 'Atendimento personalizado.',  'ordem' => 3, 'ativo' => true],
                ['id' => 'pdif-5', 'icone' => 'handshake', 'texto' => 'Parceria com confecções.',    'ordem' => 4, 'ativo' => true],
            ],
            'galeria' => [
                'titulo'                           => 'PROJETOS SELECIONADOS.',
                'subtitulo'                        => 'Conheça alguns dos trabalhos desenvolvidos pela Camiseta Design.',
                'colunas_mobile_padrao'            => 2,
                'permitir_alternar_colunas_mobile' => true,
            ],
            'parceiras' => [
                'ativo'             => true,
                'badge'             => 'Parceria B2B para Confecções',
                'titulo_linha_1'    => 'VOCÊ PRODUZ.',
                'titulo_destaque'   => 'A GENTE CRIA.',
                'descricao'         => 'Terceirize suas artes e tenha mais tempo para focar nas vendas e na produção. Desenvolvemos estampas personalizadas conforme a necessidade da sua confecção.',
                'imagem'            => '/portfolio/brasiliense_estampa.jpg',
                'imagem_alt'        => 'Artes profissionais prontas para produção em confecções parceiras',
                'servicos'          => [
                    'Criação de artes para sublimação total.',
                    'Desenvolvimento de uniformes esportivos.',
                    'Criação de fardamentos.',
                    'Desenvolvimento de abadás.',
                    'Vetorização de logotipos.',
                    'Criação de mascotes.',
                    'Adaptação de estampas.',
                ],
                'botao_texto'       => 'QUERO SER UMA CONFECÇÃO PARCEIRA.',
                'botao_link'        => '',
                'whatsapp_mensagem' => 'Olá! Represento uma confecção e quero ser uma confecção parceira da Camiseta Design para criação de artes e estampas.',
            ],
        ];
    }

    public static function mergeWithDefaults(?array $config): array
    {
        $defaults = self::defaults();
        if (empty($config)) {
            return $defaults;
        }

        $merged = $defaults;
        $merged['geral']     = array_merge($defaults['geral'], $config['geral'] ?? []);
        $merged['hero']      = array_merge($defaults['hero'], $config['hero'] ?? []);
        $merged['galeria']   = array_merge($defaults['galeria'], $config['galeria'] ?? []);
        $merged['parceiras'] = array_merge($defaults['parceiras'], $config['parceiras'] ?? []);

        if (isset($config['hero']['banners']) && is_array($config['hero']['banners'])) {
            $merged['hero']['banners'] = array_values($config['hero']['banners']);
        }
        if (isset($config['diferenciais']) && is_array($config['diferenciais'])) {
            $merged['diferenciais'] = array_values($config['diferenciais']);
        }
        if (isset($config['parceiras']['servicos']) && is_array($config['parceiras']['servicos'])) {
            $merged['parceiras']['servicos'] = array_values($config['parceiras']['servicos']);
        }

        return $merged;
    }

    public static function sanitizeAndValidate(array $input): array
    {
        $base = self::mergeWithDefaults($input);

        // Geral
        $geral = $base['geral'];
        $geral['titulo_pagina']           = self::cleanText($geral['titulo_pagina'] ?? 'Portfólio — Camiseta Design', 160);
        $geral['subtitulo_cabecalho']     = self::cleanText($geral['subtitulo_cabecalho'] ?? 'Design & Estamparia', 80);
        $geral['seo_titulo']              = self::cleanText($geral['seo_titulo'] ?? '', 160);
        $geral['seo_descricao']           = self::cleanText($geral['seo_descricao'] ?? '', 320);
        $geral['seo_imagem']              = self::validateUrlOrAnchor($geral['seo_imagem'] ?? '/og-image.png', 'Imagem SEO') ?: '/og-image.png';
        $whatsNum                         = preg_replace('/\D+/', '', (string) ($geral['whatsapp_numero'] ?? ''));
        if ($whatsNum !== '' && (strlen($whatsNum) < 10 || strlen($whatsNum) > 15)) {
            throw new InvalidArgumentException('Número de WhatsApp inválido. Informe DDD + número (10 a 15 dígitos).');
        }
        $geral['whatsapp_numero']         = $whatsNum;
        $geral['whatsapp_mensagem_geral'] = self::cleanText($geral['whatsapp_mensagem_geral'] ?? '', 500);
        $geral['link_orcamento_geral']    = self::validateUrlOrAnchor($geral['link_orcamento_geral'] ?? '', 'Link de orçamento geral');
        $geral['mostrar_nav_mobile']      = (bool) ($geral['mostrar_nav_mobile'] ?? true);
        $base['geral'] = $geral;

        // Hero
        $hero = $base['hero'];
        $hero['badge_texto']            = self::cleanText($hero['badge_texto'] ?? '', 100);
        $hero['titulo_linha_1']         = self::cleanText($hero['titulo_linha_1'] ?? 'CRIATIVIDADE QUE', 120);
        $hero['titulo_destaque']        = self::cleanText($hero['titulo_destaque'] ?? 'VESTE IDENTIDADE.', 120);
        $hero['subtitulo']              = self::cleanText($hero['subtitulo'] ?? '', 240);
        $hero['botao_primario_texto']   = self::cleanText($hero['botao_primario_texto'] ?? 'Conheça nossos trabalhos', 80);
        $hero['botao_primario_link']    = self::validateUrlOrAnchor($hero['botao_primario_link'] ?? '#projetos-selecionados', 'Link botão primário') ?: '#projetos-selecionados';
        $hero['botao_secundario_texto'] = self::cleanText($hero['botao_secundario_texto'] ?? 'Seja uma confecção parceira', 80);
        $hero['botao_secundario_link']  = self::validateUrlOrAnchor($hero['botao_secundario_link'] ?? '#confeccoes-parceiras', 'Link botão secundário') ?: '#confeccoes-parceiras';
        $hero['altura_desktop']         = in_array($hero['altura_desktop'] ?? 'compacto', ['compacto', 'medio', 'amplo'], true) ? $hero['altura_desktop'] : 'compacto';
        $hero['altura_mobile']          = in_array($hero['altura_mobile'] ?? 'compacto', ['compacto', 'medio', 'amplo'], true) ? $hero['altura_mobile'] : 'compacto';
        $hero['carrossel_ativo']        = (bool) ($hero['carrossel_ativo'] ?? false);
        $hero['carrossel_intervalo_ms'] = max(2000, min(15000, (int) ($hero['carrossel_intervalo_ms'] ?? 5000)));

        $banners = [];
        foreach (($hero['banners'] ?? []) as $idx => $b) {
            if (!is_array($b)) {
                continue;
            }
            $banners[] = [
                'id'             => self::cleanId($b['id'] ?? ('pbanner-' . ($idx + 1))),
                'titulo_interno' => self::cleanText($b['titulo_interno'] ?? ('Banner ' . ($idx + 1)), 120),
                'imagem_desktop' => self::validateUrlOrAnchor($b['imagem_desktop'] ?? '', 'Imagem desktop do banner'),
                'imagem_mobile'  => self::validateUrlOrAnchor($b['imagem_mobile'] ?? '', 'Imagem mobile do banner'),
                'alt'            => self::cleanText($b['alt'] ?? 'Mockup Camiseta Design', 180),
                'pos_x'          => max(0, min(100, (int) ($b['pos_x'] ?? 50))),
                'pos_y'          => max(0, min(100, (int) ($b['pos_y'] ?? 50))),
                'zoom'           => max(50, min(200, (int) ($b['zoom'] ?? 100))),
                'enquadramento'  => in_array($b['enquadramento'] ?? 'cover', ['contain', 'cover'], true) ? $b['enquadramento'] : 'cover',
                'ordem'          => $idx,
                'ativo'          => isset($b['ativo']) ? (bool) $b['ativo'] : true,
            ];
        }
        $hero['banners'] = $banners;
        $base['hero'] = $hero;

        // Diferenciais
        $iconesValidos = ['palette', 'check', 'zap', 'message', 'handshake', 'award', 'shield', 'sparkles', 'clock', 'layers'];
        $difs = [];
        foreach (($base['diferenciais'] ?? []) as $idx => $d) {
            if (!is_array($d)) {
                continue;
            }
            $difs[] = [
                'id'    => self::cleanId($d['id'] ?? ('pdif-' . ($idx + 1))),
                'icone' => in_array($d['icone'] ?? 'palette', $iconesValidos, true) ? $d['icone'] : 'palette',
                'texto' => self::cleanText($d['texto'] ?? '', 120),
                'ordem' => $idx,
                'ativo' => isset($d['ativo']) ? (bool) $d['ativo'] : true,
            ];
        }
        $base['diferenciais'] = $difs;

        // Galeria
        $gal = $base['galeria'];
        $gal['titulo']                           = self::cleanText($gal['titulo'] ?? 'PROJETOS SELECIONADOS.', 120);
        $gal['subtitulo']                        = self::cleanText($gal['subtitulo'] ?? '', 240);
        $gal['colunas_mobile_padrao']            = ((int) ($gal['colunas_mobile_padrao'] ?? 2)) === 1 ? 1 : 2;
        $gal['permitir_alternar_colunas_mobile'] = (bool) ($gal['permitir_alternar_colunas_mobile'] ?? true);
        $base['galeria'] = $gal;

        // Parceiras
        $parc = $base['parceiras'];
        $parc['ativo']             = isset($parc['ativo']) ? (bool) $parc['ativo'] : true;
        $parc['badge']             = self::cleanText($parc['badge'] ?? '', 100);
        $parc['titulo_linha_1']    = self::cleanText($parc['titulo_linha_1'] ?? 'VOCÊ PRODUZ.', 120);
        $parc['titulo_destaque']   = self::cleanText($parc['titulo_destaque'] ?? 'A GENTE CRIA.', 120);
        $parc['descricao']         = self::cleanText($parc['descricao'] ?? '', 500);
        $parc['imagem']            = self::validateUrlOrAnchor($parc['imagem'] ?? '', 'Imagem da seção parceiras');
        $parc['imagem_alt']        = self::cleanText($parc['imagem_alt'] ?? '', 180);
        $servicos = [];
        foreach (($parc['servicos'] ?? []) as $srv) {
            $txt = self::cleanText(is_string($srv) ? $srv : '', 140);
            if ($txt !== '') {
                $servicos[] = $txt;
            }
        }
        $parc['servicos']          = $servicos;
        $parc['botao_texto']       = self::cleanText($parc['botao_texto'] ?? 'QUERO SER UMA CONFECÇÃO PARCEIRA.', 100);
        $parc['botao_link']        = self::validateUrlOrAnchor($parc['botao_link'] ?? '', 'Link botão parceiras');
        $parc['whatsapp_mensagem'] = self::cleanText($parc['whatsapp_mensagem'] ?? '', 500);
        $base['parceiras'] = $parc;

        return $base;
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

    public static function validateUrlOrAnchor(?string $url, string $fieldLabel = 'URL'): string
    {
        $u = trim((string) $url);
        if ($u === '') {
            return '';
        }
        if (str_starts_with($u, '#')) {
            return preg_replace('/[^a-zA-Z0-9_-]/', '', substr($u, 1)) ? ('#' . preg_replace('/[^a-zA-Z0-9_-]/', '', substr($u, 1))) : '';
        }
        return LandingPageConfigService::validateSafeUrl($u, $fieldLabel);
    }
}

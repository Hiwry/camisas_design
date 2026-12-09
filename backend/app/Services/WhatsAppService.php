<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class WhatsAppService
{
    private string $baseUrl;
    private string $apiKey;
    private string $instance;

    /** @param string|null $instance Nome da instância Evolution. Null = instância principal do sistema. */
    public function __construct(?string $instance = null)
    {
        $this->baseUrl  = rtrim(config('services.evolution.url'), '/');
        $this->apiKey   = config('services.evolution.key', '');
        $this->instance = $instance ?: config('services.evolution.instance', 'camiseta-design');
    }

    /** Instância dedicada à prospecção (número separado do atendimento). */
    public static function prospeccao(): self
    {
        return new self(config('prospeccao.instance'));
    }

    /**
     * Verifica se os números têm WhatsApp (Evolution v2: POST /chat/whatsappNumbers).
     * Retorna [numero => bool]. Em falha de rede retorna null (não assume nada).
     */
    public function verificarWhatsApp(array $numeros): ?array
    {
        try {
            $res = $this->requisicao('POST', "/chat/whatsappNumbers/{$this->instance}", [
                'numbers' => array_values($numeros),
            ]);
            $out = [];
            foreach ($res as $item) {
                $n = preg_replace('/[^0-9]/', '', (string) ($item['number'] ?? explode('@', $item['jid'] ?? '')[0]));
                if ($n !== '') {
                    $out[$n] = (bool) ($item['exists'] ?? false);
                }
            }
            return $out;
        } catch (\Throwable $e) {
            Log::warning('WhatsApp verificarWhatsApp erro: ' . $e->getMessage());
            return null;
        }
    }

    public function configurado(): bool
    {
        return !empty($this->apiKey) && !empty($this->baseUrl);
    }

    /** Cria a instância se não existir e retorna o QR code em base64 */
    public function obterQrCode(): array
    {
        // Tenta criar a instância (idempotente — se já existe, segue para /instance/connect)
        // Em Evolution API v2, 'token' define o apikey da instância e 'create' já pode devolver o QR.
        try {
            $criada = $this->requisicao('POST', '/instance/create', [
                'instanceName' => $this->instance,
                'token'        => $this->apiKey,
                'qrcode'       => true,
                'integration'  => 'WHATSAPP-BAILEYS',
            ]);

            $qr = $this->extrairQrCode($criada);
            if ($qr['base64']) {
                return $qr;
            }
        } catch (\Illuminate\Http\Client\ConnectionException $e) {
            throw $e;
        } catch (\Throwable $e) {
            if (str_contains($e->getMessage(), '[401]')) {
                throw $e;
            }
            // Instância provavelmente já existe — OK
        }

        $res = $this->requisicao('GET', "/instance/connect/{$this->instance}");
        $qr  = $this->extrairQrCode($res);
        if ($qr['base64']) {
            return $qr;
        }

        // Instância pode estar conectada ou presa em 'connecting' retornando {"count": 0}
        $estado = $this->status();
        if (($estado['state'] ?? '') === 'open') {
            return ['base64' => null, 'code' => null];
        }

        Log::warning("WhatsApp QR Code vazio em /instance/connect/{$this->instance}, tentando reiniciar instância.", [
            'state'    => $estado['state'] ?? null,
            'resposta' => $res,
        ]);

        try {
            $this->requisicao('POST', "/instance/restart/{$this->instance}");
            $res = $this->requisicao('GET', "/instance/connect/{$this->instance}");
            $qr  = $this->extrairQrCode($res);
            if ($qr['base64']) {
                return $qr;
            }
        } catch (\Throwable $e) {
            Log::warning("WhatsApp restart falhou para {$this->instance}: " . $e->getMessage());
        }

        // Último recurso para instância desconectada travada: recriar preservando o webhook
        $webhookAtual = $this->obterWebhook();
        try {
            $this->requisicao('DELETE', "/instance/delete/{$this->instance}");
        } catch (\Throwable $e) {
            Log::warning("WhatsApp delete falhou para {$this->instance}: " . $e->getMessage());
        }

        $recriada = $this->requisicao('POST', '/instance/create', [
            'instanceName' => $this->instance,
            'token'        => $this->apiKey,
            'qrcode'       => true,
            'integration'  => 'WHATSAPP-BAILEYS',
        ]);

        $webhookUrl     = $webhookAtual['url'] ?? $webhookAtual['webhook']['url'] ?? null;
        $webhookEnabled = (bool) ($webhookAtual['enabled'] ?? $webhookAtual['webhook']['enabled'] ?? false);
        if ($webhookEnabled && is_string($webhookUrl) && $webhookUrl !== '') {
            $this->configurarWebhook($webhookUrl);
        }

        $qr = $this->extrairQrCode($recriada);
        if ($qr['base64']) {
            return $qr;
        }

        $res = $this->requisicao('GET', "/instance/connect/{$this->instance}");
        return $this->extrairQrCode($res);
    }

    private function extrairQrCode(array $res): array
    {
        $base64 = $res['base64'] ?? $res['qrcode']['base64'] ?? null;
        $code   = $res['code']   ?? $res['qrcode']['code']   ?? null;

        return [
            'base64' => is_string($base64) && $base64 !== '' ? $base64 : null,
            'code'   => is_string($code) && $code !== '' ? $code : null,
        ];
    }

    public static function resumirErro(\Throwable $e): string
    {
        if ($e instanceof \Illuminate\Http\Client\ConnectionException) {
            return 'Não foi possível conectar à Evolution API (serviço fora do ar ou URL inacessível).';
        }
        $msg = $e->getMessage();
        if (str_contains($msg, '[401]')) {
            return 'Chave da Evolution API (EVOLUTION_API_KEY) inválida ou não autorizada.';
        }
        if (str_contains($msg, '[404]')) {
            return 'Endpoint ou instância não encontrada na Evolution API.';
        }
        return 'Erro ao comunicar com a Evolution API.';
    }

    /** Retorna o estado da conexão: open | connecting | close */
    public function status(): array
    {
        try {
            $res = $this->requisicao('GET', "/instance/connectionState/{$this->instance}");

            $state  = $res['instance']['state']  ?? $res['state']  ?? 'close';
            $number = $res['instance']['profilePictureUrl'] ?? null;

            // Tenta pegar o número conectado
            $perfil = null;
            if ($state === 'open') {
                try {
                    $info   = $this->requisicao('GET', "/instance/fetchInstances");
                    $found  = collect($info)->firstWhere('instance.instanceName', $this->instance);
                    $perfil = $found['instance']['profileName'] ?? $found['instance']['owner'] ?? null;
                } catch (\Exception $e) {}
            }

            return [
                'state'   => $state,   // open | connecting | close
                'perfil'  => $perfil,
                'instance' => $this->instance,
            ];
        } catch (\Throwable $e) {
            Log::warning('WhatsApp status error: ' . $e->getMessage());
            return [
                'state'    => 'close',
                'perfil'   => null,
                'instance' => $this->instance,
                'erro'     => self::resumirErro($e),
            ];
        }
    }

    /** Desconecta a instância */
    public function desconectar(): bool
    {
        try {
            $this->requisicao('DELETE', "/instance/logout/{$this->instance}");
            return true;
        } catch (\Exception $e) {
            Log::error('WhatsApp logout error: ' . $e->getMessage());
            return false;
        }
    }

    /** Envia mensagem de texto */
    public function enviarTexto(string $numero, string $mensagem): bool
    {
        // Normaliza número: remove +, espaços, traços
        $numero = preg_replace('/[^0-9]/', '', $numero);

        // Garante DDI 55
        if (!str_starts_with($numero, '55')) {
            $numero = '55' . $numero;
        }

        try {
            $this->requisicao('POST', "/message/sendText/{$this->instance}", [
                'number'      => $numero,
                'linkPreview' => true,
                'options'     => ['delay' => 1200, 'presence' => 'composing', 'linkPreview' => true],
                'text'        => $mensagem,
            ]);
            return true;
        } catch (\Exception $e) {
            Log::error("WhatsApp send error para {$numero}: " . $e->getMessage());
            return false;
        }
    }

    public function configurarWebhook(string $url): bool
    {
        $separator = str_contains($url, '?') ? '&' : '?';
        $fullUrl   = !empty($this->apiKey) && !str_contains($url, 'apikey=')
            ? "{$url}{$separator}apikey={$this->apiKey}"
            : $url;

        try {
            $this->requisicao('POST', "/webhook/set/{$this->instance}", [
                'webhook' => [
                    'enabled'         => true,
                    'url'             => $fullUrl,
                    'headers'         => !empty($this->apiKey) ? ['apikey' => $this->apiKey] : null,
                    'webhookByEvents' => false,
                    'webhookBase64'   => true,
                    'events'          => [
                        'MESSAGES_UPSERT',
                    ],
                ]
            ]);

            Log::info("WhatsApp webhook configurado: {$fullUrl}");
            return true;
        } catch (\Exception $e) {
            Log::error("Erro ao configurar webhook: " . $e->getMessage());
            return false;
        }
    }

    /**
     * Obtém o arquivo de mídia (imagem/documento) em base64 da Evolution API
     * POST /chat/getBase64FromMediaMessage/{instance}
     */
    public function obterMidiaBase64(array $messageData): ?array
    {
        try {
            $res = $this->requisicao('POST', "/chat/getBase64FromMediaMessage/{$this->instance}", [
                'message'      => $messageData,
                'convertToMp4' => false,
            ]);

            if (!empty($res['base64'])) {
                return [
                    'base64'   => $res['base64'],
                    'mimetype' => $res['mimetype'] ?? 'image/jpeg',
                ];
            }
        } catch (\Throwable $e) {
            Log::warning("WhatsAppService: Falha ao obter base64 da mídia: " . $e->getMessage());
        }

        return null;
    }

    /**
     * Consulta o webhook configurado na instância
     */
    public function obterWebhook(): ?array
    {
        try {
            return $this->requisicao('GET', "/webhook/find/{$this->instance}");
        } catch (\Exception $e) {
            Log::warning("Erro ao consultar webhook: " . $e->getMessage());
            return null;
        }
    }

    /**
     * Envia notificação automática de mudança de status de um pedido via WhatsApp
     * para os números cadastrados (cliente e/ou confecção)
     */
    public function notificarMudancaStatus(\App\Models\Pedido $pedido, string $novoStatus): array
    {
        if (!$this->configurado()) {
            Log::warning("WhatsApp não configurado. Notificação de status '{$novoStatus}' não enviada para o pedido #{$pedido->id}.");
            return ['enviado' => false, 'motivo' => 'nao_configurado'];
        }

        $statusConn = $this->status();
        if (($statusConn['state'] ?? '') !== 'open') {
            Log::warning("WhatsApp não conectado (state: " . ($statusConn['state'] ?? 'close') . "). Notificação do pedido #{$pedido->id} não enviada.");
            return [
                'enviado' => false,
                'motivo'  => 'whatsapp_desconectado',
                'state'   => $statusConn['state'] ?? 'close',
            ];
        }

        if (!$pedido->relationLoaded('confeccao')) {
            $pedido->load('confeccao.user');
        }

        $link = $pedido->linkAprovacao();
        $nomeCliente = $pedido->cliente_nome ?? $pedido->nome_cliente ?? null;
        $saudacao = !empty($nomeCliente) ? ", {$nomeCliente}" : "";

        $mensagem = match ($novoStatus) {
            'aguardando_briefing' =>
                "Olá{$saudacao}! 👋\n\n" .
                "O status do seu pedido *\"{$pedido->titulo}\"* (#{$pedido->id}) foi atualizado para:\n" .
                "📝 *Aguardando Briefing*\n\n" .
                "Nossa equipe está aguardando as orientações e referências para iniciar o design.",

            'em_producao' =>
                "Olá{$saudacao}! 🎨\n\n" .
                "Boas notícias! O seu pedido *\"{$pedido->titulo}\"* (#{$pedido->id}) agora está:\n" .
                "🔨 *Em Produção*\n\n" .
                "Nossos designers já estão trabalhando na criação da sua arte!",

            'aguardando_aprovacao' =>
                "Olá{$saudacao}! 👋\n\n" .
                "A arte do seu pedido *\"{$pedido->titulo}\"* (#{$pedido->id}) está pronta para aprovação! ⏳\n\n" .
                "Acesse o link abaixo para visualizar a prévia e aprovar ou solicitar ajustes:\n\n" .
                "{$link}\n\n" .
                "💡 _Dica: Se o link acima não estiver azul/clicável, salve este contato ou envie uma resposta rápida (como um \"Ok\") para o WhatsApp liberar os links do chat._",

            'aprovado' =>
                "Olá{$saudacao}! ✅\n\n" .
                "A arte do seu pedido *\"{$pedido->titulo}\"* (#{$pedido->id}) foi marcada como *Aprovada*! 🎉\n\n" .
                "Estamos dando andamento aos próximos passos da produção.",

            'finalizado' =>
                "Olá{$saudacao}! 🎉\n\n" .
                "O seu pedido *\"{$pedido->titulo}\"* (#{$pedido->id}) foi *Finalizado* com sucesso! 👕✨\n\n" .
                "Muito obrigado pela confiança e preferência!",

            default => null,
        };

        if (!$mensagem) {
            return ['enviado' => false, 'motivo' => 'status_sem_template'];
        }

        // Identifica todos os números cadastrados
        $destinatarios = [];

        // 1. WhatsApp do cliente cadastrado no pedido
        $clienteWa = $pedido->cliente_whatsapp ?? $pedido->whatsapp_cliente ?? null;
        if (!empty($clienteWa)) {
            $destinatarios[] = $clienteWa;
        }

        // 2. WhatsApp da confecção cadastrada (se houver e for diferente)
        $confeccaoWa = $pedido->confeccao?->whatsapp ?? $pedido->confeccao?->user?->whatsapp ?? null;
        if (!empty($confeccaoWa)) {
            $destinatarios[] = $confeccaoWa;
        }

        if (empty($destinatarios)) {
            Log::warning("WhatsApp: Pedido #{$pedido->id} não possui nenhum número de WhatsApp cadastrado.");
            return [
                'enviado' => false,
                'motivo'  => 'sem_numero',
            ];
        }

        // Remove duplicados e normaliza
        $numerosValidos = [];
        foreach ($destinatarios as $num) {
            $limpo = preg_replace('/[^0-9]/', '', $num);
            if (!empty($limpo) && strlen($limpo) >= 8) {
                $numerosValidos[] = $limpo;
            }
        }
        $numerosValidos = array_unique($numerosValidos);

        if (empty($numerosValidos)) {
            Log::warning("WhatsApp: Números informados para o pedido #{$pedido->id} são inválidos: " . implode(', ', $destinatarios));
            return [
                'enviado' => false,
                'motivo'  => 'numero_invalido',
            ];
        }

        $enviados = [];
        $falhas   = [];

        foreach ($numerosValidos as $limpo) {
            $ok = $this->enviarTexto($limpo, $mensagem);
            if ($ok) {
                $enviados[] = $limpo;
                Log::info("WhatsApp: Notificação de '{$novoStatus}' enviada com sucesso para {$limpo} (Pedido #{$pedido->id})");
            } else {
                $falhas[] = $limpo;
                Log::warning("WhatsApp: Falha ao enviar notificação de '{$novoStatus}' para {$limpo} (Pedido #{$pedido->id})");
            }
        }

        return [
            'enviado'       => count($enviados) > 0,
            'motivo'        => count($enviados) > 0 ? 'sucesso' : 'falha_envio',
            'destinatarios' => $enviados,
            'falhas'        => $falhas,
        ];
    }

    /** Faz requisição à Evolution API */
    private function requisicao(string $method, string $path, array $body = []): array
    {
        $url = $this->baseUrl . $path;

        Log::info("Evolution API request: {$method} {$url}", [
            'apikey_len' => strlen($this->apiKey),
            'body'       => $body,
        ]);

        $req = Http::connectTimeout(5)
            ->timeout(15)
            ->withHeaders(['apikey' => $this->apiKey])
            ->asJson();

        $response = match (strtoupper($method)) {
            'GET'    => $req->get($url),
            'POST'   => $req->post($url, $body),
            'PUT'    => $req->put($url, $body),
            'DELETE' => $req->delete($url),
            default  => throw new \InvalidArgumentException("Método inválido: {$method}"),
        };

        Log::info("Evolution API response: {$method} {$url}", [
            'status' => $response->status(),
            'body'   => $response->body(),
        ]);

        if (!$response->successful()) {
            throw new \RuntimeException(
                "Evolution API erro [{$response->status()}]: " . $response->body()
            );
        }

        return $response->json() ?? [];
    }
}

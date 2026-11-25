<?php

namespace App\Services;

use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

/**
 * Vigia a conexão das instâncias do WhatsApp (atendimento e, se ligada, prospecção).
 *
 * - Rodado pelo agendador a cada 5 min (php artisan whatsapp:monitorar).
 * - Cai por 2 checagens seguidas (~10 min) => avisa o admin por WhatsApp, usando a OUTRA
 *   instância (se estiver conectada). Repete o aviso a cada 6 h enquanto estiver fora.
 * - Quando volta, avisa que reconectou.
 * - O estado fica em cache e alimenta o aviso vermelho dentro do sistema.
 */
class WhatsAppMonitor
{
    public const CACHE_KEY = 'whatsapp_monitor.estado';
    public const FALHAS_PARA_ALERTAR = 2;
    public const REPETIR_ALERTA_MIN = 360;

    /** Estado salvo: [chave => [state, rotulo, onde, falhas, desde, alertado_em, checado_em]] */
    public static function estado(): array
    {
        $e = Cache::get(self::CACHE_KEY, []);
        return is_array($e) ? $e : [];
    }

    /**
     * @param bool $agendado true = checagem do agendador (conta falhas e envia avisos);
     *                       false = checagem manual (só atualiza o estado exibido).
     */
    public function verificar(bool $agendado = true): array
    {
        $instancias = $this->instancias();
        $estado = self::estado();

        // instâncias que deixaram de ser monitoradas (ex.: prospecção desligada) saem do estado
        foreach (array_keys($estado) as $chave) {
            if (!isset($instancias[$chave])) {
                unset($estado[$chave]);
            }
        }

        $atuais = [];
        foreach ($instancias as $chave => $inst) {
            $atuais[$chave] = $inst['svc']->status()['state'] ?? 'close';
        }

        foreach ($instancias as $chave => $inst) {
            $svc = $inst['svc'];
            $e = $estado[$chave] ?? ['falhas' => 0, 'desde' => null, 'alertado_em' => null];
            $state = $atuais[$chave];

            $e['state'] = $state;
            $e['rotulo'] = $inst['rotulo'];
            $e['onde'] = $inst['onde'];
            $e['checado_em'] = now()->toIso8601String();

            if ($state === 'open') {
                if ($agendado && !empty($e['alertado_em'])) {
                    $this->avisar($svc, "✅ *WhatsApp reconectado*\n{$inst['rotulo']} voltou a funcionar.");
                }
                $e['falhas'] = 0;
                $e['desde'] = null;
                $e['alertado_em'] = null;
            } else {
                $e['desde'] = $e['desde'] ?? now()->toIso8601String();
                if ($agendado) {
                    $e['falhas'] = ((int) ($e['falhas'] ?? 0)) + 1;

                    $jaAlertouRecente = !empty($e['alertado_em'])
                        && Carbon::parse($e['alertado_em'])->diffInMinutes(now()) < self::REPETIR_ALERTA_MIN;

                    if ($e['falhas'] >= self::FALHAS_PARA_ALERTAR && !$jaAlertouRecente) {
                        $notificador = $this->notificador($chave, $instancias, $atuais);
                        $desde = Carbon::parse($e['desde'])->setTimezone(config('prospeccao.timezone', 'America/Maceio'))->format('d/m H:i');
                        $texto = "⚠️ *WhatsApp desconectado*\n{$inst['rotulo']} está fora do ar desde {$desde}.\n"
                               . "Abra o sistema e escaneie o QR code para reconectar. Sem isso o bot não responde e a prospecção não envia.";

                        if ($notificador && $this->avisar($notificador, $texto)) {
                            $e['alertado_em'] = now()->toIso8601String();
                        } else {
                            // sem como avisar agora (a outra instância também está fora): tenta de novo na próxima checagem
                            Log::warning("WhatsAppMonitor: {$inst['rotulo']} desconectado e sem canal para avisar o admin.");
                        }
                    }
                }
            }

            $estado[$chave] = $e;
        }

        Cache::forever(self::CACHE_KEY, $estado);

        return $estado;
    }

    /** @return array<string, array{svc: WhatsAppService, rotulo: string, onde: string}> */
    private function instancias(): array
    {
        $lista = [];

        $principal = new WhatsAppService();
        if ($principal->configurado()) {
            $lista['principal'] = ['svc' => $principal, 'rotulo' => 'O WhatsApp do atendimento (bot)', 'onde' => '/whatsapp'];
        }

        try {
            $prospeccaoLigada = (bool) (app(ProspeccaoService::class)->config()['ativo'] ?? false);
        } catch (\Throwable $e) {
            $prospeccaoLigada = false;
        }
        if ($prospeccaoLigada) {
            $prospeccao = WhatsAppService::prospeccao();
            if ($prospeccao->configurado()) {
                $lista['prospeccao'] = ['svc' => $prospeccao, 'rotulo' => 'O WhatsApp da prospecção', 'onde' => '/prospeccao'];
            }
        }

        return $lista;
    }

    /** Escolhe uma instância conectada, diferente da que caiu, para mandar o aviso. */
    private function notificador(string $caida, array $instancias, array $atuais): ?WhatsAppService
    {
        foreach ($instancias as $chave => $inst) {
            if ($chave !== $caida && ($atuais[$chave] ?? '') === 'open') {
                return $inst['svc'];
            }
        }
        return null;
    }

    private function avisar(WhatsAppService $svc, string $texto): bool
    {
        $numero = $this->numeroAlerta();
        if (!$numero) {
            Log::warning('WhatsAppMonitor: nenhum número de admin configurado (WHATSAPP_ADMIN_NUMBER / WHATSAPP_ALERTA_NUMERO).');
            return false;
        }
        return $svc->enviarTexto($numero, $texto);
    }

    /** Usa só UM número (a lista de admins costuma ter variações do mesmo telefone). */
    private function numeroAlerta(): ?string
    {
        $n = config('services.evolution.alerta_numero') ?: explode(',', (string) config('services.evolution.admin_number'))[0] ?? '';
        $n = preg_replace('/\D/', '', (string) $n);
        return $n !== '' ? $n : null;
    }
}

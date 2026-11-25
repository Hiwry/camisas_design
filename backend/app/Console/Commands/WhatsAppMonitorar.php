<?php

namespace App\Console\Commands;

use App\Services\WhatsAppMonitor;
use Illuminate\Console\Command;

class WhatsAppMonitorar extends Command
{
    protected $signature   = 'whatsapp:monitorar';
    protected $description = 'Confere se o WhatsApp do bot (e da prospecção) está conectado e avisa o admin se cair';

    public function handle(WhatsAppMonitor $monitor): int
    {
        $estado = $monitor->verificar(true);

        if (empty($estado)) {
            $this->line('Nada para monitorar (EVOLUTION_API_KEY ausente).');
            return self::SUCCESS;
        }

        foreach ($estado as $chave => $e) {
            $this->line(sprintf('%s: %s (falhas seguidas: %d)', $chave, $e['state'] ?? '?', $e['falhas'] ?? 0));
        }

        return self::SUCCESS;
    }
}

<?php

namespace Tests\Feature;

use App\Services\ProspeccaoService;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

/** Janela de envio da prospecção: seg-sex sempre, sábado opcional, domingo nunca. */
class ProspeccaoHorarioTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        config(['prospeccao.timezone' => 'America/Maceio']);
    }

    private function quando(string $dia, int $hora): Carbon
    {
        return Carbon::parse("$dia $hora:00:00", 'America/Maceio');
    }

    public function test_sabado_envia_por_padrao_dentro_do_horario(): void
    {
        $s = new ProspeccaoService();
        $this->assertTrue($s->dentroDoHorario($this->quando('2026-11-28', 10)));   // sábado 10h
        $this->assertFalse($s->dentroDoHorario($this->quando('2026-11-28', 8)));   // antes das 9h
        $this->assertTrue($s->dentroDoHorario($this->quando('2026-11-28', 13)));   // 13h59 ainda vale
        $this->assertFalse($s->dentroDoHorario($this->quando('2026-11-28', 14)));  // sábado termina às 14h
        $this->assertTrue($s->dentroDoHorario($this->quando('2026-11-27', 16)));   // sexta vai até 17h
        $this->assertFalse($s->dentroDoHorario($this->quando('2026-11-27', 17)));
    }

    public function test_sabado_pode_ser_desligado_e_domingo_nunca_envia(): void
    {
        $s = new ProspeccaoService();

        $s->salvarConfig(['enviar_sabado' => false]);
        $this->assertFalse($s->dentroDoHorario($this->quando('2026-11-28', 10)));  // sábado desligado
        $this->assertTrue($s->dentroDoHorario($this->quando('2026-11-30', 10)));   // segunda continua

        $s->salvarConfig(['enviar_sabado' => true, 'hora_fim_sabado' => 12]);      // horário do sábado é configurável
        $this->assertTrue($s->dentroDoHorario($this->quando('2026-11-28', 11)));
        $this->assertFalse($s->dentroDoHorario($this->quando('2026-11-28', 12)));
        $this->assertFalse($s->dentroDoHorario($this->quando('2026-11-29', 10)));  // domingo nunca
    }
}

<?php

namespace Tests\Feature;

use App\Models\Confeccao;
use App\Models\User;
use App\Services\ProspeccaoService;
use App\Services\WhatsAppMonitor;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * A Evolution API é simulada com Http::fake. Os testes de rota usam banco (MySQL migrado, ver OrcamentoTest).
 */
class WhatsAppMonitorTest extends TestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.evolution.url' => 'http://evo.test',
            'services.evolution.key' => 'k',
            'services.evolution.instance' => 'principal-x',
            'services.evolution.admin_number' => '5582911110000,5582999990000',
            'services.evolution.alerta_numero' => null,
            'prospeccao.instance' => 'prospec-x',
        ]);
        Cache::flush();
    }

    private function fakeEvolution(string $principal, string $prospeccao = 'open'): void
    {
        Http::swap(new \Illuminate\Http\Client\Factory()); // zera respostas e registros anteriores
        Http::fake([
            'evo.test/instance/connectionState/principal-x' => Http::response(['instance' => ['state' => $principal]], 200),
            'evo.test/instance/connectionState/prospec-x'   => Http::response(['instance' => ['state' => $prospeccao]], 200),
            'evo.test/instance/fetchInstances'              => Http::response([], 200),
            'evo.test/message/sendText/*'                   => Http::response(['ok' => true], 201),
        ]);
    }

    private function mensagensEnviadas(): array
    {
        return Http::recorded(fn ($req) => str_contains($req->url(), '/message/sendText/'))
            ->map(fn ($par) => ['url' => $par[0]->url(), 'dados' => $par[0]->data()])->values()->all();
    }

    public function test_so_alerta_depois_de_duas_checagens_e_usa_a_outra_instancia(): void
    {
        app(ProspeccaoService::class)->salvarConfig(['ativo' => true]);
        $this->fakeEvolution('close', 'open');
        $m = app(WhatsAppMonitor::class);

        $m->verificar();                              // 1ª falha: ainda não avisa
        $this->assertCount(0, $this->mensagensEnviadas());
        $this->assertSame(1, WhatsAppMonitor::estado()['principal']['falhas']);

        $m->verificar();                              // 2ª falha: avisa, pela instância da prospecção
        $env = $this->mensagensEnviadas();
        $this->assertCount(1, $env);
        $this->assertStringContainsString('/message/sendText/prospec-x', $env[0]['url']);
        $this->assertSame('5582911110000', $env[0]['dados']['number']);   // só o 1º número da lista
        $this->assertStringContainsString('desconectado', $env[0]['dados']['text']);

        $m->verificar();                              // continua fora: não repete o aviso
        $this->assertCount(1, $this->mensagensEnviadas());
    }

    public function test_avisa_quando_reconecta(): void
    {
        $this->fakeEvolution('close', 'open');
        $m = app(WhatsAppMonitor::class);
        // prospecção desligada (padrão): sem outra instância conectada para avisar a queda
        $m->verificar(); $m->verificar();
        $this->assertCount(0, $this->mensagensEnviadas());      // não há canal, não finge que avisou
        $this->assertNull(WhatsAppMonitor::estado()['principal']['alertado_em']);
        $this->assertArrayNotHasKey('prospeccao', WhatsAppMonitor::estado());

        // agora a prospecção entra no ar: o aviso da queda do bot sai por ela
        app(ProspeccaoService::class)->salvarConfig(['ativo' => true]);
        $this->fakeEvolution('close', 'open');
        $m->verificar();
        $this->assertNotNull(WhatsAppMonitor::estado()['principal']['alertado_em']);

        // reconectou
        $this->fakeEvolution('open', 'open');
        $m->verificar();
        $enviadas = collect($this->mensagensEnviadas());
        $this->assertTrue($enviadas->contains(fn ($e) => str_contains($e['dados']['text'], 'reconectado')));
        $this->assertSame(0, WhatsAppMonitor::estado()['principal']['falhas']);
    }

    public function test_checagem_manual_nao_conta_falhas_nem_envia(): void
    {
        $this->fakeEvolution('close');
        $m = app(WhatsAppMonitor::class);
        $m->verificar(false); $m->verificar(false); $m->verificar(false);
        $this->assertCount(0, $this->mensagensEnviadas());
        $this->assertSame(0, WhatsAppMonitor::estado()['principal']['falhas']);
        $this->assertSame('close', WhatsAppMonitor::estado()['principal']['state']);
    }

    public function test_rota_de_alertas_so_para_admin(): void
    {
        $this->fakeEvolution('close');

        $u = User::create(['name' => 'C', 'email' => 'c_wpp_' . uniqid() . '@ex.com', 'password' => bcrypt('x'), 'role' => 'confeccao', 'ativo' => true]);
        Confeccao::create(['user_id' => $u->id, 'nome' => 'Conf', 'plano' => 'avulso', 'limite_mensal' => 0, 'artes_usadas_mes' => 0, 'ativo' => true]);
        Sanctum::actingAs($u);
        $this->getJson('/api/whatsapp/alertas')->assertStatus(403);

        $admin = User::create(['name' => 'A', 'email' => 'a_wpp_' . uniqid() . '@ex.com', 'password' => bcrypt('x'), 'role' => 'admin', 'ativo' => true]);
        Sanctum::actingAs($admin);
        $r = $this->getJson('/api/whatsapp/alertas?agora=1')->assertOk()->json();
        $this->assertSame('principal', $r[0]['chave']);
        $this->assertSame('close', $r[0]['state']);
        $this->assertSame('/whatsapp', $r[0]['onde']);
    }
}

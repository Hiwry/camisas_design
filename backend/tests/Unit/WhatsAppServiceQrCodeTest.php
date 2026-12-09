<?php

namespace Tests\Unit;

use App\Services\WhatsAppService;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class WhatsAppServiceQrCodeTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.evolution.url'      => 'http://evo.test',
            'services.evolution.key'      => 'chave-teste',
            'services.evolution.instance' => 'camiseta-design',
        ]);
    }

    public function test_retorna_qrcode_direto_na_criacao_da_instancia(): void
    {
        Http::fake([
            'evo.test/instance/create' => Http::response([
                'instance' => ['instanceName' => 'camiseta-design'],
                'qrcode'   => ['base64' => 'data:image/png;base64,CRIACAO', 'code' => 'qr-criacao'],
            ], 201),
        ]);

        $qr = (new WhatsAppService())->obterQrCode();

        $this->assertSame('data:image/png;base64,CRIACAO', $qr['base64']);
        $this->assertSame('qr-criacao', $qr['code']);
        Http::assertSentCount(1);
    }

    public function test_usa_connect_quando_instancia_ja_existe(): void
    {
        Http::fake([
            'evo.test/instance/create' => Http::response(['error' => 'already in use'], 403),
            'evo.test/instance/connect/camiseta-design' => Http::response([
                'base64' => 'data:image/png;base64,CONNECT',
                'code'   => 'qr-connect',
            ], 200),
        ]);

        $qr = (new WhatsAppService())->obterQrCode();

        $this->assertSame('data:image/png;base64,CONNECT', $qr['base64']);
        $this->assertSame('qr-connect', $qr['code']);
    }

    public function test_recupera_instancia_travada_sem_qrcode_com_restart(): void
    {
        $connectChamadas = 0;
        Http::fake(function ($req) use (&$connectChamadas) {
            if (str_contains($req->url(), '/instance/create')) {
                return Http::response(['error' => 'already in use'], 403);
            }
            if (str_contains($req->url(), '/instance/connect/')) {
                $connectChamadas++;
                if ($connectChamadas === 1) {
                    return Http::response(['count' => 0], 200);
                }
                return Http::response(['base64' => 'data:image/png;base64,RECUPERADO', 'code' => 'qr-ok'], 200);
            }
            if (str_contains($req->url(), '/instance/connectionState/')) {
                return Http::response(['instance' => ['state' => 'connecting']], 200);
            }
            if (str_contains($req->url(), '/instance/restart/')) {
                return Http::response(['status' => 'restarted'], 200);
            }
            return Http::response([], 404);
        });

        $qr = (new WhatsAppService())->obterQrCode();

        $this->assertSame('data:image/png;base64,RECUPERADO', $qr['base64']);
        $this->assertSame(2, $connectChamadas);
    }

    public function test_falha_rapido_em_erro_de_conexao(): void
    {
        $tentativas = 0;
        Http::fake([
            'evo.test/*' => function () use (&$tentativas) {
                $tentativas++;
                throw new ConnectionException('Connection refused');
            },
        ]);

        $this->expectException(ConnectionException::class);
        try {
            (new WhatsAppService())->obterQrCode();
        } finally {
            $this->assertSame(1, $tentativas);
        }
    }

    public function test_falha_rapido_em_401(): void
    {
        Http::fake([
            'evo.test/instance/create' => Http::response(['message' => 'Unauthorized'], 401),
        ]);

        $this->expectException(\RuntimeException::class);
        try {
            (new WhatsAppService())->obterQrCode();
        } finally {
            Http::assertSentCount(1);
        }
    }

    public function test_status_informa_erro_quando_evolution_inacessivel(): void
    {
        Http::fake([
            'evo.test/instance/connectionState/camiseta-design' => Http::response(['message' => 'Unauthorized'], 401),
        ]);

        $status = (new WhatsAppService())->status();

        $this->assertSame('close', $status['state']);
        $this->assertNotEmpty($status['erro']);
        $this->assertStringContainsString('EVOLUTION_API_KEY', $status['erro']);
    }
}

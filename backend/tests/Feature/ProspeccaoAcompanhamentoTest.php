<?php

namespace Tests\Feature;

use App\Models\Confeccao;
use App\Models\ProspeccaoAcompanhamento;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Requer MySQL migrado (ver OrcamentoTest). */
class ProspeccaoAcompanhamentoTest extends TestCase
{
    use DatabaseTransactions;

    private function admin(): User
    {
        return User::create(['name' => 'Admin', 'email' => 'adm_acomp_' . uniqid() . '@ex.com', 'password' => bcrypt('x'), 'role' => 'admin', 'ativo' => true]);
    }

    private function novo(array $extra = []): array
    {
        return array_merge(['contato' => 'Ana', 'marca' => 'Marca 1', 'canal' => 'instagram'], $extra);
    }

    public function test_so_admin_acessa(): void
    {
        $u = User::create(['name' => 'C', 'email' => 'c_acomp_' . uniqid() . '@ex.com', 'password' => bcrypt('x'), 'role' => 'confeccao', 'ativo' => true]);
        Confeccao::create(['user_id' => $u->id, 'nome' => 'Conf', 'plano' => 'avulso', 'limite_mensal' => 0, 'artes_usadas_mes' => 0, 'ativo' => true]);
        Sanctum::actingAs($u);
        $this->getJson('/api/prospeccao/acompanhamentos')->assertStatus(403);
        $this->getJson('/api/prospeccao/acompanhamentos/resumo')->assertStatus(403);
    }

    public function test_crud_e_validacao(): void
    {
        Sanctum::actingAs($this->admin());

        $this->postJson('/api/prospeccao/acompanhamentos', ['contato' => ''])->assertStatus(422);
        $this->postJson('/api/prospeccao/acompanhamentos', $this->novo(['versao' => 'C']))->assertStatus(422);
        $this->postJson('/api/prospeccao/acompanhamentos', $this->novo(['status' => 'perdido']))->assertStatus(422);

        $id = $this->postJson('/api/prospeccao/acompanhamentos', $this->novo(['versao' => 'A', 'data_primeiro_envio' => '2026-12-01']))
            ->assertCreated()->assertJsonPath('status', 'frio')->json('id');

        // atualização parcial (como a edição direto na tabela)
        $this->putJson("/api/prospeccao/acompanhamentos/{$id}", ['respondeu' => 'sim', 'status' => 'conversando'])
            ->assertOk()->assertJsonPath('respondeu', 'sim')->assertJsonPath('contato', 'Ana');

        $this->getJson('/api/prospeccao/acompanhamentos')->assertOk()->assertJsonCount(1);

        $this->deleteJson("/api/prospeccao/acompanhamentos/{$id}")->assertOk();
        $this->assertNull(ProspeccaoAcompanhamento::find($id));
    }

    public function test_resumo_por_versao_funil_e_canal(): void
    {
        Sanctum::actingAs($this->admin());
        $mk = fn (array $d) => $this->postJson('/api/prospeccao/acompanhamentos', $this->novo($d))->assertCreated();

        // versão A: 3 envios, 2 lidos, 1 respondeu
        $mk(['contato' => 'a1', 'versao' => 'A', 'data_primeiro_envio' => '2026-12-01', 'lido' => 'sim', 'respondeu' => 'sim', 'status' => 'conversando']);
        $mk(['contato' => 'a2', 'versao' => 'A', 'data_primeiro_envio' => '2026-12-01', 'lido' => 'sim', 'respondeu' => 'nao']);
        $mk(['contato' => 'a3', 'versao' => 'A', 'data_primeiro_envio' => '2026-12-01', 'lido' => 'nao', 'respondeu' => 'nao']);
        // versão B: 2 envios, 2 responderam (1 reunião, 1 cliente), um deles no WhatsApp
        $mk(['contato' => 'b1', 'versao' => 'B', 'data_primeiro_envio' => '2026-12-01', 'lido' => 'sim', 'respondeu' => 'sim', 'status' => 'reuniao', 'canal' => 'whatsapp']);
        $mk(['contato' => 'b2', 'versao' => 'B', 'data_primeiro_envio' => '2026-12-01', 'lido' => 'sim', 'respondeu' => 'sim', 'status' => 'cliente']);
        // sem data de envio: não conta como envio
        $mk(['contato' => 'x', 'versao' => 'B']);

        $r = $this->getJson('/api/prospeccao/acompanhamentos/resumo')->assertOk()->json();

        $this->assertSame(3, $r['versoes']['A']['envios']);
        $this->assertSame(2, $r['versoes']['A']['lidos']);
        $this->assertSame(1, $r['versoes']['A']['responderam']);
        $this->assertEquals(33.3, $r['versoes']['A']['taxa_resposta']);
        $this->assertEquals(66.7, $r['versoes']['A']['taxa_leitura']);
        $this->assertSame(27, $r['versoes']['A']['falta_meta']);

        $this->assertSame(2, $r['versoes']['B']['envios']);
        $this->assertEquals(100.0, $r['versoes']['B']['taxa_resposta']);
        $this->assertSame(1, $r['versoes']['B']['reunioes']);
        $this->assertSame(1, $r['versoes']['B']['clientes']);

        $this->assertNull($r['melhor_versao']['versao']);                  // ainda não chegou a 30 envios
        $this->assertStringContainsString('Ainda cedo', $r['melhor_versao']['texto']);

        $this->assertSame(6, $r['total_contatos']);
        $this->assertSame(1, $r['funil']['conversando']);
        $this->assertSame(1, $r['funil']['cliente']);
        $this->assertSame(1, $r['canais']['whatsapp']['envios']);
        $this->assertSame(4, $r['canais']['instagram']['envios']);
    }

    public function test_melhor_versao_so_depois_da_meta(): void
    {
        Sanctum::actingAs($this->admin());
        for ($i = 0; $i < 30; $i++) {
            $this->postJson('/api/prospeccao/acompanhamentos', $this->novo(['contato' => "a$i", 'versao' => 'A', 'data_primeiro_envio' => '2026-12-01', 'respondeu' => $i < 3 ? 'sim' : 'nao']));
            $this->postJson('/api/prospeccao/acompanhamentos', $this->novo(['contato' => "b$i", 'versao' => 'B', 'data_primeiro_envio' => '2026-12-01', 'respondeu' => $i < 6 ? 'sim' : 'nao']));
        }
        $r = $this->getJson('/api/prospeccao/acompanhamentos/resumo')->assertOk()->json();
        $this->assertSame('B', $r['melhor_versao']['versao']);             // 20% x 10%
        $this->assertSame(0, $r['versoes']['A']['falta_meta']);
    }
}

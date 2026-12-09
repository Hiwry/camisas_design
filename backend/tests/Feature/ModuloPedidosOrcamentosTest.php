<?php

namespace Tests\Feature;

use App\Models\CatalogoSolicitacao;
use App\Models\EstoqueCamisa;
use App\Models\Pedido;
use App\Models\TabelaPrecoRegra;
use App\Models\TabelaPrecoServico;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ModuloPedidosOrcamentosTest extends TestCase
{
    use DatabaseTransactions;

    private function admin(): User
    {
        return User::create([
            'name'     => 'Admin Teste',
            'email'    => 'adm_mod_' . uniqid() . '@ex.com',
            'password' => bcrypt('x'),
            'role'     => 'admin',
            'ativo'    => true,
        ]);
    }

    private function confeccaoUser(): User
    {
        $u = User::create([
            'name'     => 'Confecção Teste',
            'email'    => 'conf_mod_' . uniqid() . '@ex.com',
            'password' => bcrypt('x'),
            'role'     => 'confeccao',
            'ativo'    => true,
        ]);
        \App\Models\Confeccao::create([
            'user_id' => $u->id, 'nome' => 'Confecção Mod', 'plano' => 'avulso',
            'limite_mensal' => 0, 'artes_usadas_mes' => 0, 'ativo' => true,
        ]);
        return $u;
    }

    public function test_calculadora_regras_iniciais_sublimacao_camisas_serigrafia_localizada_e_outros(): void
    {
        Sanctum::actingAs($this->admin());

        // 1. Sublimação Total
        $this->postJson('/api/tabela-precos/calcular', ['servico' => 'sublimacao_total', 'quantidade' => 5])
            ->assertOk()->assertJson(['valor_unitario' => 60, 'custo_unitario' => 22, 'exige_manual' => false]);
        $this->postJson('/api/tabela-precos/calcular', ['servico' => 'sublimacao_total', 'quantidade' => 15])
            ->assertOk()->assertJson(['valor_unitario' => 35, 'custo_unitario' => 22, 'exige_manual' => false]);
        $this->postJson('/api/tabela-precos/calcular', ['servico' => 'sublimacao_total', 'quantidade' => 30])
            ->assertOk()->assertJson(['valor_unitario' => 34, 'custo_unitario' => 22, 'exige_manual' => false]);
        $this->postJson('/api/tabela-precos/calcular', ['servico' => 'sublimacao_total', 'quantidade' => 60])
            ->assertOk()->assertJson(['sob_consulta' => true, 'exige_manual' => true, 'valor_unitario' => null]);

        // 2. Camisas Lisas
        $this->postJson('/api/tabela-precos/calcular', ['servico' => 'camisas_lisas', 'quantidade' => 10, 'tipo_camisa_lisa' => 'poliester_branca'])
            ->assertOk()->assertJson(['valor_unitario' => 15, 'custo_unitario' => 10]);
        $this->postJson('/api/tabela-precos/calcular', ['servico' => 'camisas_lisas', 'quantidade' => 10, 'tipo_camisa_lisa' => 'poliester_colorida'])
            ->assertOk()->assertJson(['valor_unitario' => 20, 'custo_unitario' => null]);
        $this->postJson('/api/tabela-precos/calcular', ['servico' => 'camisas_lisas', 'quantidade' => 10, 'tipo_camisa_lisa' => 'algodao'])
            ->assertOk()->assertJson(['valor_unitario' => 30]);
        $this->postJson('/api/tabela-precos/calcular', ['servico' => 'camisas_lisas', 'quantidade' => 10, 'tipo_camisa_lisa' => 'cliente'])
            ->assertOk()->assertJson(['valor_unitario' => 0]);

        // 3. Serigrafia: Exemplo oficial 20 camisas brancas poliéster + 2 cores = 15 + 16 = 31 (total 620)
        $this->postJson('/api/tabela-precos/calcular', [
            'servico' => 'serigrafia', 'quantidade' => 20, 'incluir_camisa' => true, 'tipo_camisa_lisa' => 'poliester_branca', 'serigrafia_cores' => 2,
        ])->assertOk()->assertJson(['valor_unitario' => 31, 'exige_manual' => false]);

        // Serigrafia 30-50 peças 5 cores somente personalização (cliente fornece camisa) = 11 + 4*4 = 27
        $this->postJson('/api/tabela-precos/calcular', [
            'servico' => 'serigrafia', 'quantidade' => 35, 'incluir_camisa' => false, 'serigrafia_cores' => 5,
        ])->assertOk()->assertJson(['valor_unitario' => 27]);

        // Serigrafia < 10 exige manual
        $this->postJson('/api/tabela-precos/calcular', [
            'servico' => 'serigrafia', 'quantidade' => 5, 'incluir_camisa' => true, 'serigrafia_cores' => 1,
        ])->assertOk()->assertJson(['exige_manual' => true, 'valor_unitario' => null]);

        // 4. Sublimação Localizada
        $this->postJson('/api/tabela-precos/calcular', [
            'servico' => 'sublimacao_localizada', 'quantidade' => 5, 'incluir_camisa' => true,
            'tipo_camisa_lisa' => 'poliester_branca', 'estampas_localizadas' => [['variante' => 'escudo_a4', 'quantidade' => 1]],
        ])->assertOk()->assertJson(['valor_unitario' => 30]);

        // Múltiplas estampas somadas (Escudo 5 + A4 10 = 15, sem camisa)
        $this->postJson('/api/tabela-precos/calcular', [
            'servico' => 'sublimacao_localizada', 'quantidade' => 4, 'incluir_camisa' => false,
            'estampas_localizadas' => [['variante' => 'escudo_peito', 'quantidade' => 1], ['variante' => 'estampa_a4', 'quantidade' => 1]],
        ])->assertOk()->assertJson(['valor_unitario' => 15]);

        // Tecido incompatível (Algodão) bloqueia regra de sublimação
        $this->postJson('/api/tabela-precos/calcular', [
            'servico' => 'sublimacao_localizada', 'quantidade' => 4, 'tecido' => 'Algodão Penteado 30.1',
        ])->assertOk()->assertJson(['tecido_incompativel' => true, 'exige_manual' => true]);

        // >= 10 peças exige manual
        $this->postJson('/api/tabela-precos/calcular', [
            'servico' => 'sublimacao_localizada', 'quantidade' => 12, 'incluir_camisa' => false,
            'estampas_localizadas' => [['variante' => 'escudo_peito', 'quantidade' => 1]],
        ])->assertOk()->assertJson(['exige_manual' => true]);

        // 5. DTF / Bordado sem tabela -> nunca inventa preço
        $this->postJson('/api/tabela-precos/calcular', ['servico' => 'dtf', 'quantidade' => 10])
            ->assertOk()->assertJson(['exige_manual' => true, 'valor_unitario' => null]);
    }

    public function test_tabela_precos_impede_conflito_e_oculta_custo_de_nao_admin(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);

        // Dispara seed garantindo serviços
        $servicos = $this->getJson('/api/tabela-precos')->assertOk()->json();
        $subTotal = collect($servicos)->firstWhere('codigo', 'sublimacao_total');
        $this->assertNotNull($subTotal);

        // Tenta criar faixa conflitante (5 a 15 colide com 1-9 e 10-29)
        $this->postJson('/api/tabela-precos/regras', [
            'servico_id'     => $subTotal['id'],
            'nome_regra'     => 'Faixa conflitante',
            'tipo_regra'     => 'faixa_quantidade',
            'publico'        => 'padrao',
            'qtd_min'        => 5,
            'qtd_max'        => 15,
            'preco_unitario' => 45,
        ])->assertStatus(422);

        // Usuário não-admin não vê custo_unitario
        Sanctum::actingAs($this->confeccaoUser());
        $resConf = $this->getJson('/api/tabela-precos')->assertOk()->json();
        $subConf = collect($resConf)->firstWhere('codigo', 'sublimacao_total');
        $this->assertArrayNotHasKey('custo_unitario', $subConf['regras'][0]);
    }

    public function test_fluxo_orcamento_conversao_snapshot_pagamentos_estoque_e_qa(): void
    {
        Sanctum::actingAs($this->admin());

        // Cadastra estoque inicial de camisa branca poliéster M = 25
        $estoque = EstoqueCamisa::create([
            'tecido' => 'Poliéster', 'cor' => 'Branca', 'modelo' => 'Tradicional', 'tamanho' => 'M',
            'quantidade_disponivel' => 25, 'quantidade_reservada' => 0, 'estoque_minimo' => 5, 'custo_unitario' => 10,
        ]);

        // 1. Cria Orçamento com grade de 20 peças M de Serigrafia 2 cores (total esperado: 20 * 31 = R$ 620,00)
        $orcResp = $this->postJson('/api/pedidos/completo', [
            'tipo_registro' => 'orcamento',
            'cliente_nome' => 'Time Estrela',
            'cliente_whatsapp' => '61999991111',
            'prazo' => now()->addDays(5)->toDateString(),
            'itens' => [[
                'nome_produto' => 'Camisa Torcida',
                'servico' => 'serigrafia',
                'tecido' => 'Poliéster',
                'cor' => 'Branca',
                'modelo' => 'Tradicional',
                'incluir_camisa' => true,
                'tipo_camisa_lisa' => 'poliester_branca',
                'serigrafia_cores' => 2,
                'quantidade' => 1, // grade deve sobrescrever para 20!
                'grades' => [['modelo' => 'Tradicional', 'tamanhos' => ['M' => 20]]],
                'valor_unitario' => 999, // servidor deve recalcular para 31,00 (não é preco_manual!)
                'preco_manual' => false,
            ]],
        ])->assertCreated();

        $pedidoId = $orcResp->json('id');
        $this->assertSame('orcamento', $orcResp->json('tipo_registro'));
        $this->assertSame(20, $orcResp->json('quantidade_total'));
        $this->assertEquals(620, $orcResp->json('valor'));
        $this->assertEquals(31, $orcResp->json('itens.0.valor_unitario'));

        // Orçamento NÃO contabiliza no Financeiro e NÃO reserva estoque ainda
        $finAntes = $this->getJson('/api/financeiro/dashboard?origem=pedidos&periodo=mes')->assertOk()->json();
        $this->assertEquals(0, $finAntes['resumo']['entradas']);
        $this->assertSame(0, $estoque->fresh()->quantidade_reservada);

        // 2. Converte Orçamento em Pedido -> reserva 20 no estoque!
        $this->postJson("/api/pedidos/{$pedidoId}/converter-orcamento")->assertOk();
        $this->assertSame(20, $estoque->fresh()->quantidade_reservada);

        // 3. Registra entrada de 50% (R$ 310,00) e depois saldo (R$ 310,00)
        $this->postJson("/api/pedidos/{$pedidoId}/pagamentos", [
            'valor' => 310, 'forma_pagamento' => 'pix', 'tipo' => 'entrada', 'data_pagamento' => now()->toDateString(),
        ])->assertCreated();
        $pMid = Pedido::find($pedidoId);
        $this->assertSame('entrada_recebida', $pMid->status_financeiro);
        $this->assertEquals(310, $pMid->saldo_restante);

        $finParcial = $this->getJson('/api/financeiro/dashboard?origem=pedidos&periodo=mes')->assertOk()->json();
        $this->assertEquals(620, $finParcial['resumo']['entradas']);
        $this->assertEquals(310, $finParcial['resumo']['recebido']);
        $this->assertEquals(310, $finParcial['resumo']['a_receber']);

        // 4. Avança produção para estamparia -> baixa estoque uma única vez (25 -> 5 disponíveis, 0 reservado)
        $this->postJson("/api/pedidos/{$pedidoId}/producao/avancar", ['etapa' => 'estamparia', 'etapa_label' => 'Estamparia'])
            ->assertOk();
        $this->assertSame(5, $estoque->fresh()->quantidade_disponivel);
        $this->assertSame(0, $estoque->fresh()->quantidade_reservada);

        // Avançar outra etapa não baixa estoque duas vezes
        $this->postJson("/api/pedidos/{$pedidoId}/producao/avancar", ['etapa' => 'conferencia', 'etapa_label' => 'Conferência'])
            ->assertOk();
        $this->assertSame(5, $estoque->fresh()->quantidade_disponivel);

        // 5. Conferência/QA com defeito impede finalização sem autorização de exceção
        $this->postJson("/api/pedidos/{$pedidoId}/conferencia", [
            'itens' => [['item_conferencia' => 'frente', 'status' => 'defeito', 'quantidade_problema' => 1, 'observacao' => 'Mancha']],
        ])->assertOk();

        $this->postJson("/api/pedidos/{$pedidoId}/producao/avancar", ['etapa' => 'entregue', 'etapa_label' => 'Entrega'])
            ->assertStatus(422);

        // Com exceção autorizada, finaliza!
        $this->postJson("/api/pedidos/{$pedidoId}/producao/avancar", [
            'etapa' => 'entregue', 'etapa_label' => 'Entrega',
            'forcar_finalizacao_excecao' => true, 'motivo_excecao' => 'Cliente aceitou desconto',
        ])->assertOk();
        $this->assertSame('finalizado', Pedido::find($pedidoId)->status);
    }

    public function test_catalogo_publico_solicitacao_e_interpretacao_lista(): void
    {
        $resp = $this->postJson('/api/publico/catalogo-solicitacao', [
            'referencia_modelo' => 'CD-0001',
            'nome_produto' => 'Camisa Esportiva Alpha',
            'servico' => 'sublimacao_total',
            'tecido' => 'Dry Fit UV50+',
            'quantidade' => 15,
            'cliente_nome' => 'Carlos',
            'cliente_whatsapp' => '61988887777',
        ])->assertCreated();

        $solId = $resp->json('solicitacao.id');
        $this->assertDatabaseHas('catalogo_solicitacoes', ['id' => $solId, 'status' => 'pendente']);

        Sanctum::actingAs($this->admin());
        $this->getJson('/api/catalogo-solicitacoes?status=pendente')->assertOk()->assertJsonFragment(['id' => $solId]);

        $parsed = $this->postJson('/api/pedidos/interpretar-lista-ia', [
            'texto' => "1 - JOAO SILVA #10 G\n2 - MARIA CLARA #07 P BABY LOOK",
        ])->assertOk()->json();
        $this->assertCount(2, $parsed['itens']);
        $this->assertSame('10', $parsed['itens'][0]['numero']);
        $this->assertSame('G', $parsed['itens'][0]['tamanho']);
    }
}

<?php

namespace Tests\Feature;

use App\Models\PortfolioCategoria;
use App\Models\PortfolioItem;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PortfolioShowcaseTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Schema::dropAllTables();

        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email')->unique();
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password');
            $table->string('role')->default('confeccao');
            $table->string('whatsapp')->nullable();
            $table->boolean('ativo')->default(true);
            $table->integer('creditos_ia')->default(0);
            $table->rememberToken();
            $table->timestamps();
        });

        $m1 = require base_path('database/migrations/2026_10_26_000001_create_portfolio_itens_table.php');
        $m1->up();
        $m2 = require base_path('database/migrations/2026_10_26_000002_add_servico_to_portfolio_itens_table.php');
        $m2->up();
        $m3 = require base_path('database/migrations/2026_11_10_004424_create_portfolio_categorias_table.php');
        $m3->up();
        $m4 = require base_path('database/migrations/2026_12_07_000001_create_landing_page_tables.php');
        $m4->up();
        $m5 = require base_path('database/migrations/2026_12_10_000001_upgrade_portfolio_showcase_and_integration.php');
        $m5->up();
    }

    private function admin(): User
    {
        return User::create([
            'name'     => 'Admin Teste',
            'email'    => 'admin_' . uniqid() . '@camisasdesign.com',
            'password' => bcrypt('password'),
            'role'     => 'admin',
            'ativo'    => true,
        ]);
    }

    private function confeccaoUser(): User
    {
        return User::create([
            'name'     => 'Confeccao Teste',
            'email'    => 'conf_' . uniqid() . '@exemplo.com',
            'password' => bcrypt('password'),
            'role'     => 'confeccao',
            'ativo'    => true,
        ]);
    }

    public function test_config_publica_retorna_defaults_do_portfolio(): void
    {
        $res = $this->getJson('/api/publico/portfolio-config');

        $res->assertStatus(200)
            ->assertJsonPath('config.hero.titulo_linha_1', 'CRIATIVIDADE QUE')
            ->assertJsonPath('config.hero.titulo_destaque', 'VESTE IDENTIDADE.')
            ->assertJsonPath('config.galeria.titulo', 'PROJETOS SELECIONADOS.')
            ->assertJsonPath('config.parceiras.titulo_linha_1', 'VOCÊ PRODUZ.')
            ->assertJsonPath('config.parceiras.titulo_destaque', 'A GENTE CRIA.');

        $this->assertCount(5, $res->json('config.diferenciais'));
        $this->assertCount(7, $res->json('config.parceiras.servicos'));
    }

    public function test_operacoes_admin_portfolio_protegidas(): void
    {
        $this->getJson('/api/admin/portfolio-config')->assertStatus(401);
        $this->postJson('/api/admin/portfolio', [])->assertStatus(401);

        Sanctum::actingAs($this->confeccaoUser());
        $this->getJson('/api/admin/portfolio-config')->assertStatus(403);
        $this->postJson('/api/admin/portfolio', ['titulo' => 'Teste', 'categoria' => 'esportivos'])->assertStatus(403);
    }

    public function test_escopo_independente_entre_portfolio_e_catalogo(): void
    {
        Sanctum::actingAs($this->admin());

        $soPortfolio = $this->postJson('/api/admin/portfolio', [
            'titulo'           => 'Projeto Exclusivo Portfólio',
            'categoria'        => 'esportivos',
            'servico'          => 'sublimacao',
            'imagem_principal' => '/portfolio/brasiliense_main.jpg',
            'exibir_portfolio' => true,
            'exibir_catalogo'  => false,
        ])->assertStatus(201)->json('id');

        $soCatalogo = $this->postJson('/api/admin/portfolio', [
            'titulo'           => 'Produto Exclusivo Catálogo',
            'categoria'        => 'empresas',
            'servico'          => 'bordado',
            'imagem_principal' => '/landing/cat-camisas-personalizadas.jpg',
            'exibir_portfolio' => false,
            'exibir_catalogo'  => true,
        ])->assertStatus(201)->json('id');

        $portRes = $this->getJson('/api/portfolio?escopo=portfolio')->assertStatus(200);
        $portIds = collect($portRes->json('itens'))->pluck('id')->all();
        $this->assertContains($soPortfolio, $portIds);
        $this->assertNotContains($soCatalogo, $portIds);

        $catRes = $this->getJson('/api/portfolio?escopo=catalogo')->assertStatus(200);
        $catIds = collect($catRes->json('itens'))->pluck('id')->all();
        $this->assertContains($soCatalogo, $catIds);
        $this->assertNotContains($soPortfolio, $catIds);
    }

    public function test_duplicar_importar_lote_visualizar_e_config_cms(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->admin());

        $item = PortfolioItem::first();
        $this->assertNotNull($item);

        // Visualização real
        $this->assertFalse($this->getJson('/api/portfolio?escopo=portfolio')->json('metricas.has_real_views'));
        $this->postJson("/api/portfolio/{$item->id}/visualizar")->assertStatus(200)->assertJsonPath('visualizacoes', 1);
        $this->assertTrue($this->getJson('/api/portfolio?escopo=portfolio')->json('metricas.has_real_views'));

        // Duplicar projeto
        $dup = $this->postJson("/api/admin/portfolio/{$item->id}/duplicar")->assertStatus(201);
        $this->assertStringContainsString('(Cópia)', $dup->json('titulo'));
        $this->assertSame(0, $dup->json('visualizacoes'));

        // Importar lote
        $file1 = UploadedFile::fake()->image('camisa-a.jpg', 400, 400);
        $file2 = UploadedFile::fake()->image('camisa-b.png', 400, 400);
        $loteRes = $this->post('/api/admin/portfolio/importar-lote', [
            'itens' => json_encode([
                ['titulo' => 'Lote A', 'categoria' => 'esportivos', 'servico' => 'sublimacao'],
                ['titulo' => 'Lote B', 'categoria' => 'abadas', 'servico' => 'dtf'],
            ]),
            'arquivos' => [$file1, $file2],
        ]);
        $loteRes->assertStatus(201);
        $this->assertCount(2, $loteRes->json('itens'));

        // Salvar rascunho e publicar config
        $cfg = $this->getJson('/api/admin/portfolio-config')->assertStatus(200)->json('draft_config');
        $cfg['hero']['titulo_linha_1'] = 'DESIGN QUE';
        $this->putJson('/api/admin/portfolio-config/rascunho', ['config' => $cfg])
            ->assertStatus(200)
            ->assertJsonPath('has_unpublished_changes', true);

        $this->postJson('/api/admin/portfolio-config/publicar')
            ->assertStatus(200)
            ->assertJsonPath('has_unpublished_changes', false);

        $this->getJson('/api/publico/portfolio-config')
            ->assertStatus(200)
            ->assertJsonPath('config.hero.titulo_linha_1', 'DESIGN QUE');
    }

    public function test_categorias_oficiais_e_edicao_descricao(): void
    {
        Sanctum::actingAs($this->admin());

        $cats = $this->getJson('/api/portfolio-categorias')->assertStatus(200);
        $this->assertGreaterThanOrEqual(9, count($cats->json('categorias')));
        $this->assertGreaterThanOrEqual(7, count($cats->json('servicos')));

        $catId = PortfolioCategoria::first()->id;
        $this->putJson("/api/admin/portfolio-categorias/{$catId}", [
            'descricao' => 'Descrição atualizada pelo admin',
        ])->assertStatus(200)->assertJsonPath('descricao', 'Descrição atualizada pelo admin');
    }

    public function test_rota_web_injeta_seo_individual_do_projeto(): void
    {
        $item = PortfolioItem::first();
        $this->assertNotNull($item);

        $res = $this->get("/portfolio/projeto/{$item->id}");
        $res->assertStatus(200);
        $res->assertSee($item->titulo, false);
        $res->assertSee('og:image', false);
    }
}

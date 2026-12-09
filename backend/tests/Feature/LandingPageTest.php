<?php

namespace Tests\Feature;

use App\Models\LandingMedia;
use App\Models\LandingPage;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class LandingPageTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // Cria schema mínimo em SQLite :memory: sem depender das migrations legadas com MODIFY ENUM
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

        $migration = require base_path('database/migrations/2026_12_07_000001_create_landing_page_tables.php');
        $migration->up();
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

    public function test_endpoint_publico_retorna_configuracao_padrao(): void
    {
        $res = $this->getJson('/api/publico/landing-page');

        $res->assertStatus(200)
            ->assertJsonPath('config.geral.empresa_nome', 'Camiseta Design')
            ->assertJsonPath('config.geral.cor_fundo', '#080808')
            ->assertJsonPath('config.geral.cor_primaria', '#FFC400')
            ->assertJsonPath('config.hero.titulo_linha_1', 'Sua ideia.')
            ->assertJsonPath('config.hero.titulo_destaque', 'Sua camisa.');

        $this->assertCount(4, $res->json('config.diferenciais'));
        $this->assertCount(4, $res->json('config.links'));
        $this->assertCount(4, $res->json('config.categorias'));
    }

    public function test_rotas_admin_exigem_autenticacao_e_perfil_admin(): void
    {
        $this->getJson('/api/admin/landing-page')->assertStatus(401);
        $this->putJson('/api/admin/landing-page/rascunho', ['config' => []])->assertStatus(401);
        $this->postJson('/api/admin/landing-page/publicar')->assertStatus(401);

        Sanctum::actingAs($this->confeccaoUser());
        $this->getJson('/api/admin/landing-page')->assertStatus(403);
        $this->putJson('/api/admin/landing-page/rascunho', ['config' => []])->assertStatus(403);
        $this->postJson('/api/admin/landing-page/midias')->assertStatus(403);
    }

    public function test_admin_salva_rascunho_publica_e_restaura_versao_publicada(): void
    {
        Sanctum::actingAs($this->admin());

        $initial = $this->getJson('/api/admin/landing-page')->assertStatus(200);
        $config = $initial->json('draft_config');

        // Altera título no rascunho
        $config['hero']['titulo_linha_1'] = 'Novo Título.';
        $config['links_config']['whatsapp_numero'] = '(82) 99999-8888';

        $draftRes = $this->putJson('/api/admin/landing-page/rascunho', ['config' => $config]);
        $draftRes->assertStatus(200)
            ->assertJsonPath('draft_config.hero.titulo_linha_1', 'Novo Título.')
            ->assertJsonPath('draft_config.links_config.whatsapp_numero', '82999998888')
            ->assertJsonPath('has_unpublished_changes', true);

        // Site público ainda mantém a versão publicada antiga
        $this->getJson('/api/publico/landing-page')
            ->assertStatus(200)
            ->assertJsonPath('config.hero.titulo_linha_1', 'Sua ideia.');

        // Publica alterações
        $pubRes = $this->postJson('/api/admin/landing-page/publicar');
        $pubRes->assertStatus(200)
            ->assertJsonPath('has_unpublished_changes', false)
            ->assertJsonPath('published_config.hero.titulo_linha_1', 'Novo Título.');

        // Site público agora reflete a publicação
        $this->getJson('/api/publico/landing-page')
            ->assertStatus(200)
            ->assertJsonPath('config.hero.titulo_linha_1', 'Novo Título.');

        // Edita o rascunho novamente e depois restaura para a última publicada
        $config['hero']['titulo_linha_1'] = 'Rascunho Descartável';
        $this->putJson('/api/admin/landing-page/rascunho', ['config' => $config])->assertStatus(200);

        $restoreRes = $this->postJson('/api/admin/landing-page/restaurar-publicada');
        $restoreRes->assertStatus(200)
            ->assertJsonPath('draft_config.hero.titulo_linha_1', 'Novo Título.')
            ->assertJsonPath('has_unpublished_changes', false);

        // Verifica que foi criada revisão histórica da publicação original e pode ser restaurada
        $adminData = $this->getJson('/api/admin/landing-page')->assertStatus(200);
        $revisions = $adminData->json('revisions');
        $this->assertNotEmpty($revisions);

        $this->postJson('/api/admin/landing-page/restaurar-publicada', [
            'revision_id' => $revisions[0]['id'],
        ])->assertStatus(200)
            ->assertJsonPath('draft_config.hero.titulo_linha_1', 'Sua ideia.');
    }

    public function test_admin_valida_urls_maliciosas(): void
    {
        Sanctum::actingAs($this->admin());
        $config = $this->getJson('/api/admin/landing-page')->json('draft_config');
        $config['links'][1]['url'] = 'javascript:alert(1)';

        $this->putJson('/api/admin/landing-page/rascunho', ['config' => $config])
            ->assertStatus(422);
    }

    public function test_biblioteca_de_midia_otimiza_substitui_e_exclui_imagens(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->admin());

        // Cria imagem PNG real via GD para testar validação e otimização
        $img = imagecreatetruecolor(2200, 1200);
        $yellow = imagecolorallocate($img, 255, 196, 0);
        imagefilledrectangle($img, 0, 0, 2200, 1200, $yellow);
        $tmpPath = sys_get_temp_dir() . '/test_banner_' . uniqid() . '.png';
        imagepng($img, $tmpPath);
        imagedestroy($img);

        $uploadedFile = new UploadedFile($tmpPath, 'banner-grande.png', 'image/png', null, true);

        $uploadRes = $this->post('/api/admin/landing-page/midias', [
            'arquivo'   => $uploadedFile,
            'titulo'    => 'Banner Otimizado',
            'categoria' => 'banner',
        ], ['Accept' => 'application/json']);

        $uploadRes->assertStatus(201)
            ->assertJsonPath('titulo', 'Banner Otimizado')
            ->assertJsonPath('width', 1920); // Redimensionado de 2200 para max 1920

        $mediaId = $uploadRes->json('id');
        $oldUrl = $uploadRes->json('url');
        $oldPath = $uploadRes->json('path');
        Storage::disk('public')->assertExists($oldPath);

        // Vincula essa URL a uma categoria e publica
        $config = $this->getJson('/api/admin/landing-page')->json('draft_config');
        $config['categorias'][0]['imagem'] = $oldUrl;
        $this->postJson('/api/admin/landing-page/publicar', ['config' => $config])->assertStatus(200);

        // Substitui imagem na biblioteca
        $img2 = imagecreatetruecolor(800, 800);
        $tmpPath2 = sys_get_temp_dir() . '/test_replace_' . uniqid() . '.jpg';
        imagejpeg($img2, $tmpPath2, 90);
        imagedestroy($img2);
        $file2 = new UploadedFile($tmpPath2, 'nova.jpg', 'image/jpeg', null, true);

        $replaceRes = $this->post("/api/admin/landing-page/midias/{$mediaId}/substituir", [
            'arquivo' => $file2,
        ], ['Accept' => 'application/json']);

        $replaceRes->assertStatus(200)
            ->assertJsonPath('width', 800);

        $newUrl = $replaceRes->json('url');
        $this->assertNotEquals($oldUrl, $newUrl);
        Storage::disk('public')->assertMissing($oldPath);
        Storage::disk('public')->assertExists($replaceRes->json('path'));

        // Verifica se a URL foi atualizada automaticamente na landing page publicada
        $this->getJson('/api/publico/landing-page')
            ->assertJsonPath('config.categorias.0.imagem', $newUrl);

        // Exclui mídia
        $this->deleteJson("/api/admin/landing-page/midias/{$mediaId}")->assertStatus(200);
        $this->assertNull(LandingMedia::find($mediaId));
        Storage::disk('public')->assertMissing($replaceRes->json('path'));
    }

    public function test_upload_rejeita_arquivo_nao_imagem(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->admin());

        $fakeFile = UploadedFile::fake()->create('script.svg', 10, 'image/svg+xml');

        $this->post('/api/admin/landing-page/midias', [
            'arquivo' => $fakeFile,
        ], ['Accept' => 'application/json'])->assertStatus(422);
    }

    public function test_rota_web_injeta_seo_publicado_no_html(): void
    {
        Sanctum::actingAs($this->admin());
        $config = $this->getJson('/api/admin/landing-page')->json('draft_config');
        $config['geral']['seo_titulo'] = 'Camiseta Design — Teste SEO Dinâmico';
        $config['geral']['seo_descricao'] = 'Descrição personalizada SEO.';
        $this->postJson('/api/admin/landing-page/publicar', ['config' => $config])->assertStatus(200);

        $htmlResponse = $this->get('/');
        $htmlResponse->assertStatus(200);
        if (file_exists(public_path('index.html'))) {
            $htmlResponse->assertSee('Camiseta Design — Teste SEO Dinâmico', false);
            $htmlResponse->assertSee('Descrição personalizada SEO.', false);
        }
    }

    public function test_admin_pode_remover_textos_do_banner_principal(): void
    {
        Sanctum::actingAs($this->admin());

        $config = $this->getJson('/api/admin/landing-page')->json('draft_config');
        $config['hero']['titulo_linha_1'] = '';
        $config['hero']['titulo_destaque'] = '';
        $config['hero']['subtitulo'] = '';

        $this->putJson('/api/admin/landing-page/rascunho', ['config' => $config])
            ->assertStatus(200)
            ->assertJsonPath('draft_config.hero.titulo_linha_1', '')
            ->assertJsonPath('draft_config.hero.titulo_destaque', '')
            ->assertJsonPath('draft_config.hero.subtitulo', '');

        $this->postJson('/api/admin/landing-page/publicar', ['config' => $config])
            ->assertStatus(200)
            ->assertJsonPath('published_config.hero.titulo_linha_1', '')
            ->assertJsonPath('published_config.hero.titulo_destaque', '')
            ->assertJsonPath('published_config.hero.subtitulo', '');

        $this->getJson('/api/publico/landing-page')
            ->assertStatus(200)
            ->assertJsonPath('config.hero.titulo_linha_1', '')
            ->assertJsonPath('config.hero.titulo_destaque', '')
            ->assertJsonPath('config.hero.subtitulo', '');
    }

    public function test_admin_salva_enquadramento_desktop_e_mobile_separados(): void
    {
        Sanctum::actingAs($this->admin());

        $config = $this->getJson('/api/admin/landing-page')->json('draft_config');
        $config['hero']['banners'][0]['enquadramento'] = 'contain';
        $config['hero']['banners'][0]['pos_x'] = 40;
        $config['hero']['banners'][0]['pos_y'] = 80;
        $config['hero']['banners'][0]['zoom'] = 105;
        $config['hero']['banners'][0]['enquadramento_mobile'] = 'cover';
        $config['hero']['banners'][0]['pos_x_mobile'] = 65;
        $config['hero']['banners'][0]['pos_y_mobile'] = 25;
        $config['hero']['banners'][0]['zoom_mobile'] = 135;

        $this->postJson('/api/admin/landing-page/publicar', ['config' => $config])
            ->assertStatus(200)
            ->assertJsonPath('published_config.hero.banners.0.enquadramento', 'contain')
            ->assertJsonPath('published_config.hero.banners.0.pos_x', 40)
            ->assertJsonPath('published_config.hero.banners.0.pos_y', 80)
            ->assertJsonPath('published_config.hero.banners.0.zoom', 105)
            ->assertJsonPath('published_config.hero.banners.0.enquadramento_mobile', 'cover')
            ->assertJsonPath('published_config.hero.banners.0.pos_x_mobile', 65)
            ->assertJsonPath('published_config.hero.banners.0.pos_y_mobile', 25)
            ->assertJsonPath('published_config.hero.banners.0.zoom_mobile', 135);

        $this->getJson('/api/publico/landing-page')
            ->assertStatus(200)
            ->assertJsonPath('config.hero.banners.0.enquadramento', 'contain')
            ->assertJsonPath('config.hero.banners.0.enquadramento_mobile', 'cover')
            ->assertJsonPath('config.hero.banners.0.pos_x_mobile', 65)
            ->assertJsonPath('config.hero.banners.0.pos_y_mobile', 25)
            ->assertJsonPath('config.hero.banners.0.zoom_mobile', 135);
    }
}

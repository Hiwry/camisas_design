<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('landing_pages', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 60)->unique()->default('main');
            $table->longText('draft_config')->nullable();
            $table->longText('published_config')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->timestamp('draft_updated_at')->nullable();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('published_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('landing_page_revisions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('landing_page_id')->constrained('landing_pages')->cascadeOnDelete();
            $table->longText('config');
            $table->string('note', 255)->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('landing_medias', function (Blueprint $table) {
            $table->id();
            $table->string('titulo', 150);
            $table->string('filename', 255);
            $table->string('path', 500);
            $table->string('url', 500);
            $table->string('mime_type', 80);
            $table->string('extension', 16);
            $table->unsignedBigInteger('size_bytes')->default(0);
            $table->unsignedBigInteger('original_size_bytes')->nullable();
            $table->unsignedInteger('width')->nullable();
            $table->unsignedInteger('height')->nullable();
            $table->string('categoria', 50)->default('geral');
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('landing_medias');
        Schema::dropIfExists('landing_page_revisions');
        Schema::dropIfExists('landing_pages');
    }
};


<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class LandingPage extends Model
{
    use HasFactory;

    protected $table = 'landing_pages';

    protected $fillable = [
        'slug',
        'draft_config',
        'published_config',
        'published_at',
        'draft_updated_at',
        'updated_by',
        'published_by',
    ];

    protected $casts = [
        'draft_config'     => 'array',
        'published_config' => 'array',
        'published_at'     => 'datetime',
        'draft_updated_at' => 'datetime',
    ];

    public function revisions()
    {
        return $this->hasMany(LandingPageRevision::class, 'landing_page_id')
            ->orderByDesc('id');
    }

    public function updater()
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function publisher()
    {
        return $this->belongsTo(User::class, 'published_by');
    }
}


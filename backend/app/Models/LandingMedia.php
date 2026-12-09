<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class LandingMedia extends Model
{
    use HasFactory;

    protected $table = 'landing_medias';

    protected $fillable = [
        'titulo',
        'filename',
        'path',
        'url',
        'mime_type',
        'extension',
        'size_bytes',
        'original_size_bytes',
        'width',
        'height',
        'categoria',
        'uploaded_by',
    ];

    protected $casts = [
        'size_bytes'          => 'integer',
        'original_size_bytes' => 'integer',
        'width'               => 'integer',
        'height'              => 'integer',
    ];

    public function uploader()
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}


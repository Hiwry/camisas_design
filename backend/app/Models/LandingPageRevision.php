<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class LandingPageRevision extends Model
{
    use HasFactory;

    protected $table = 'landing_page_revisions';

    protected $fillable = [
        'landing_page_id',
        'config',
        'note',
        'created_by',
    ];

    protected $casts = [
        'config' => 'array',
    ];

    public function landingPage()
    {
        return $this->belongsTo(LandingPage::class, 'landing_page_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}


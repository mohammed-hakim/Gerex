<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProductFeature extends Model
{
    protected $fillable = ['name', 'type', 'options'];

    protected function casts(): array
    {
        return ['options' => 'array'];
    }

    public function values(): HasMany
    {
        return $this->hasMany(ProductFeatureValue::class);
    }
}

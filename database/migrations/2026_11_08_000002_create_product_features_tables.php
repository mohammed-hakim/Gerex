<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('product_features', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->string('type');
            $table->json('options')->nullable();
            $table->timestamps();
        });

        Schema::create('product_feature_values', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_feature_id')->constrained()->cascadeOnDelete();
            $table->text('value_text')->nullable();
            $table->decimal('value_number', 16, 4)->nullable();
            $table->date('value_date')->nullable();
            $table->boolean('value_boolean')->nullable();
            $table->json('value_json')->nullable();
            $table->timestamps();
            $table->unique(['product_id', 'product_feature_id']);
            $table->index(['product_feature_id', 'value_number']);
            $table->index(['product_feature_id', 'value_date']);
            $table->index(['product_feature_id', 'value_boolean']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('product_feature_values');
        Schema::dropIfExists('product_features');
    }
};

<?php

use App\Http\Controllers\ProductController;
use App\Http\Controllers\FamilyController;
use App\Http\Controllers\ProductFeatureController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return redirect()->route('products.index');
});

Route::resource('products', ProductController::class)->except(['show']);
Route::post('products/bulk', [ProductController::class, 'bulkUpdate'])->name('products.bulk');
Route::get('products/export', [ProductController::class, 'export'])->name('products.export');
Route::post('products/{product}/duplicate', [ProductController::class, 'duplicate'])->name('products.duplicate');
Route::resource('families', FamilyController::class)->except(['show', 'create', 'edit']);
Route::get('product-features', [ProductFeatureController::class, 'index'])->name('product-features.index');
Route::post('product-features', [ProductFeatureController::class, 'store'])->name('product-features.store');
Route::put('product-features/{productFeature}', [ProductFeatureController::class, 'update'])->name('product-features.update');
Route::delete('product-features/{productFeature}', [ProductFeatureController::class, 'destroy'])->name('product-features.destroy');

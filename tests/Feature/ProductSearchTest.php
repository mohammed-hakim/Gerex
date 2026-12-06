<?php

namespace Tests\Feature;

use App\Models\Family;
use App\Models\Product;
use App\Models\ProductFeatureValue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProductSearchTest extends TestCase
{
    use RefreshDatabase;

    public function test_search_matches_product_and_family_names_without_case_sensitivity(): void
    {
        $family = Family::create(['name' => 'Alpha Devices']);
        Product::create([
            'name' => 'Desk Lamp',
            'family_id' => $family->id,
        ]);

        $otherFamily = Family::create(['name' => 'Furniture']);
        Product::create([
            'name' => 'ALPHA Speaker',
            'family_id' => $otherFamily->id,
        ]);

        $this->get('/products?search=alpha')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Products/Index')
                ->where('filters.search', 'alpha')
                ->has('products.data', 2)
            );
    }

    public function test_database_seeder_is_repeatable_and_fills_about_one_hundred_products(): void
    {
        $this->seed();
        $this->assertSame(100, Product::count());
        $this->assertSame(6, \App\Models\ProductFeature::count());
        $this->assertSame(600, ProductFeatureValue::count());

        $this->seed();
        $this->assertSame(100, Product::count());
        $this->assertSame(600, ProductFeatureValue::count());
    }
}

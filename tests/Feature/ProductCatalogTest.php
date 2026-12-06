<?php

namespace Tests\Feature;

use App\Models\Family;
use App\Models\Product;
use App\Models\ProductFeature;
use App\Models\ProductFeatureValue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProductCatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_catalog_filters_by_price_and_typed_attribute_range(): void
    {
        $family = Family::create(['name' => 'Audio']);
        $feature = ProductFeature::create(['name' => 'Weight', 'type' => 'number']);
        $matches = Product::create([
            'name' => 'Light speaker',
            'family_id' => $family->id,
            'price' => 80,
        ]);
        ProductFeatureValue::create([
            'product_id' => $matches->id,
            'product_feature_id' => $feature->id,
            'value_number' => 1.5,
        ]);
        Product::create([
            'name' => 'Heavy speaker',
            'family_id' => $family->id,
            'price' => 150,
        ]);

        $this->get("/products?filters[price][from]=50&filters[price][to]=100&filters[feature_{$feature->id}][from]=1&filters[feature_{$feature->id}][to]=2")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Products/Index')
                ->has('products.data', 1)
                ->where('products.data.0.id', $matches->id)
            );
    }

    public function test_bulk_actions_update_price_and_visibility(): void
    {
        $family = Family::create(['name' => 'Audio']);
        $products = collect(['Speaker', 'Headphones'])->map(fn ($name) => Product::create([
            'name' => $name,
            'family_id' => $family->id,
        ]));

        $this->post('/products/bulk', [
            'ids' => $products->pluck('id')->all(),
            'action' => 'set_field',
            'field' => 'price',
            'value' => '24.50',
        ])->assertRedirect();

        $this->assertDatabaseHas('products', ['id' => $products[0]->id, 'price' => 24.50]);

        $this->post('/products/bulk', [
            'ids' => $products->pluck('id')->all(),
            'action' => 'hide',
        ])->assertRedirect();

        $this->assertDatabaseMissing('products', ['id' => $products[1]->id, 'is_active' => true]);
    }

    public function test_excel_export_is_a_downloadable_xlsx_file(): void
    {
        $family = Family::create(['name' => 'Audio']);
        Product::create(['name' => 'Speaker', 'family_id' => $family->id, 'price' => 50]);

        $response = $this->get('/products/export?scope=filtered');

        $response->assertOk()->assertDownload();
        $this->assertSame(
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            $response->headers->get('content-type'),
        );

        $workbook = new \ZipArchive;
        $this->assertSame(
            true,
            $workbook->open($response->baseResponse->getFile()->getPathname()),
        );
        $this->assertNotFalse($workbook->locateName('xl/worksheets/sheet1.xml'));
        $workbook->close();
    }

    public function test_selected_excel_export_contains_only_selected_products(): void
    {
        $family = Family::create(['name' => 'Audio']);
        $selected = Product::create(['name' => 'Selected speaker', 'family_id' => $family->id]);
        Product::create(['name' => 'Unselected speaker', 'family_id' => $family->id]);

        $response = $this->get("/products/export?scope=selected&ids[]={$selected->id}");

        $response->assertOk()->assertDownload();
        $workbook = new \ZipArchive;
        $this->assertSame(
            true,
            $workbook->open($response->baseResponse->getFile()->getPathname()),
        );
        $worksheet = $workbook->getFromName('xl/worksheets/sheet1.xml');
        $this->assertIsString($worksheet);
        $this->assertStringContainsString('Selected speaker', $worksheet);
        $this->assertStringNotContainsString('Unselected speaker', $worksheet);
        $workbook->close();
    }

    public function test_text_and_choice_attributes_are_filterable(): void
    {
        $family = Family::create(['name' => 'Audio']);
        $material = ProductFeature::create(['name' => 'Material', 'type' => 'text']);
        $colors = ProductFeature::create([
            'name' => 'Colors',
            'type' => 'multiselect',
            'options' => ['Black', 'Silver'],
        ]);
        $product = Product::create(['name' => 'Speaker', 'family_id' => $family->id]);
        ProductFeatureValue::create([
            'product_id' => $product->id,
            'product_feature_id' => $material->id,
            'value_text' => 'Aluminum',
        ]);
        ProductFeatureValue::create([
            'product_id' => $product->id,
            'product_feature_id' => $colors->id,
            'value_json' => ['Black', 'Silver'],
        ]);

        $this->get("/products?filters[feature_{$material->id}][operator]=starts&filters[feature_{$material->id}][value]=Alu&filters[feature_{$colors->id}][value]=Silver")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('products.data', 1)
                ->where('products.data.0.id', $product->id)
            );
    }
}

<?php

namespace Database\Seeders;

use App\Models\Family;
use App\Models\Product;
use App\Models\ProductFeature;
use App\Models\ProductFeatureValue;
use Carbon\CarbonImmutable;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $families = collect(['Electronics', 'Clothing', 'Home'])
            ->mapWithKeys(fn (string $name) => [
                $name => Family::firstOrCreate(['name' => $name]),
            ]);

        $starterProducts = [
            ['name' => 'Wireless Headphones', 'image_link' => 'https://picsum.photos/seed/headphones/200', 'family_id' => $families['Electronics']->id],
            ['name' => 'Smart Watch', 'image_link' => 'https://picsum.photos/seed/watch/200', 'family_id' => $families['Electronics']->id],
            ['name' => 'Cotton T-Shirt', 'image_link' => 'https://picsum.photos/seed/tshirt/200', 'family_id' => $families['Clothing']->id],
            ['name' => 'Desk Lamp', 'image_link' => 'https://picsum.photos/seed/lamp/200', 'family_id' => $families['Home']->id],
        ];

        foreach ($starterProducts as $product) {
            Product::firstOrCreate(
                ['name' => $product['name']],
                [
                    'image_link' => $product['image_link'],
                    'family_id' => $product['family_id'],
                ],
            );
        }

        $sampleNames = [
            'Bluetooth Speaker',
            'Wireless Mouse',
            'Travel Backpack',
            'Ceramic Coffee Mug',
            'Desk Organizer',
            'Running Shoes',
            'Cotton Hoodie',
            'Table Clock',
            'Water Bottle',
            'Phone Stand',
        ];
        $familyIds = $families->values()->pluck('id');
        $index = 1;

        while (Product::count() < 100) {
            $name = sprintf('%s %03d', $sampleNames[($index - 1) % count($sampleNames)], $index);

            Product::firstOrCreate(
                ['name' => $name],
                [
                    'image_link' => null,
                    'family_id' => $familyIds[($index - 1) % $familyIds->count()],
                ],
            );

            $index++;
        }

        $demoNames = array_map(
            fn (int $number) => sprintf('%s %03d', $sampleNames[($number - 1) % count($sampleNames)], $number),
            range(1, 100),
        );
        $demoProducts = Product::query()
            ->whereIn('name', array_merge(array_column($starterProducts, 'name'), $demoNames))
            ->orderBy('id')
            ->get();

        $features = collect([
            ['name' => 'Material', 'type' => 'text'],
            ['name' => 'Weight (kg)', 'type' => 'number'],
            ['name' => 'Release date', 'type' => 'date'],
            ['name' => 'Waterproof', 'type' => 'boolean'],
            ['name' => 'Finish', 'type' => 'select', 'options' => ['Matte', 'Glossy', 'Natural', 'Polished']],
            ['name' => 'Available colors', 'type' => 'multiselect', 'options' => ['Black', 'White', 'Silver', 'Blue', 'Green']],
        ])->mapWithKeys(fn (array $definition) => [
            $definition['name'] => ProductFeature::firstOrCreate(
                ['name' => $definition['name']],
                [
                    'type' => $definition['type'],
                    'options' => $definition['options'] ?? null,
                ],
            ),
        ]);
        $materials = ['Aluminum', 'Cotton', 'Steel', 'Wood', 'Plastic', 'Ceramic'];
        $finishes = ['Matte', 'Glossy', 'Natural', 'Polished'];
        $colors = ['Black', 'White', 'Silver', 'Blue', 'Green'];

        foreach ($demoProducts as $productIndex => $product) {
            $valueIndex = $productIndex + 1;
            if ($product->price === null) {
                $product->update(['price' => number_format(19.99 + (($valueIndex * 17) % 400), 2, '.', '')]);
            }

            $values = [
                'Material' => ['value_text' => $materials[$productIndex % count($materials)]],
                'Weight (kg)' => ['value_number' => number_format(0.2 + (($valueIndex * 13) % 480) / 100, 4, '.', '')],
                'Release date' => ['value_date' => CarbonImmutable::parse('2025-01-01')->addDays($valueIndex)->toDateString()],
                'Waterproof' => ['value_boolean' => $productIndex % 2 === 0],
                'Finish' => ['value_text' => $finishes[$productIndex % count($finishes)]],
                'Available colors' => ['value_json' => array_values(array_filter(
                    $colors,
                    fn (string $color, int $colorIndex) => ($productIndex + $colorIndex) % 2 === 0,
                    ARRAY_FILTER_USE_BOTH,
                ))],
            ];

            foreach ($values as $featureName => $typedValue) {
                ProductFeatureValue::firstOrCreate(
                    [
                        'product_id' => $product->id,
                        'product_feature_id' => $features[$featureName]->id,
                    ],
                    $typedValue,
                );
            }
        }
    }
}

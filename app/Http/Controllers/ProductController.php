<?php

namespace App\Http\Controllers;

use App\Models\Family;
use App\Models\Product;
use App\Models\ProductFeature;
use App\Models\ProductFeatureValue;
use App\Services\ProductCatalogQuery;
use App\Services\XlsxProductExport;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class ProductController extends Controller
{
    public function index(Request $request, ProductCatalogQuery $catalog)
    {
        $perPage = min(100, max(1, (int) $request->input('per_page', 10)));
        $query = $catalog->build($request);

        $aggregates = (clone $query)->reorder()->selectRaw('
            COUNT(*) as count,
            COALESCE(SUM(price), 0) as total_price,
            COALESCE(AVG(price), 0) as avg_price
        ')->first();

        $products = $query->paginate($perPage)->withQueryString();

        error_log(sprintf('[Product Filter] Count: %d | Limit: %d', $products->total(), $perPage));

        return Inertia::render('Products/Index', [
            'products' => $products,
            'families' => Family::query()->orderBy('name')->get(['id', 'name']),
            'features' => ProductFeature::query()->orderBy('name')->get(),
            'aggregates' => [
                'count' => (int) ($aggregates->count ?? 0),
                'total_price' => (float) ($aggregates->total_price ?? 0),
                'avg_price' => (float) ($aggregates->avg_price ?? 0),
            ],
            'filters' => [
                'search' => trim((string) $request->input('search', '')),
                'columns' => $catalog->validatedFilters($request),
                'per_page' => $perPage,
                'sort' => (string) $request->input('sort', 'created_at'),
                'direction' => $request->input('direction') === 'asc' ? 'asc' : 'desc',
            ],
        ]);
    }

    public function create()
    {
        return Inertia::render('Products/Create', [
            'families' => Family::query()->orderBy('name')->get(),
            'features' => ProductFeature::query()->orderBy('name')->get(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $this->validateProduct($request);

        DB::transaction(function () use ($validated) {
            $product = Product::create($validated['product']);
            $this->saveFeatureValues($product, $validated['features']);
        });

        return redirect()->route('products.index')
            ->with('success', 'Product created successfully.');
    }

    public function edit(Product $product)
    {
        return Inertia::render('Products/Edit', [
            'product' => $product->load(['family', 'featureValues']),
            'families' => Family::query()->orderBy('name')->get(),
            'features' => ProductFeature::query()->orderBy('name')->get(),
        ]);
    }

    public function update(Request $request, Product $product)
    {
        $validated = $this->validateProduct($request);

        DB::transaction(function () use ($product, $validated) {
            $product->update($validated['product']);
            $this->saveFeatureValues($product, $validated['features']);
        });

        return redirect()->route('products.index')
            ->with('success', 'Product updated successfully.');
    }

    public function destroy(Product $product)
    {
        $product->delete();

        return redirect()->route('products.index')
            ->with('success', 'Product deleted successfully.');
    }

    public function duplicate(Product $product)
    {
        DB::transaction(function () use ($product) {
            $copy = $product->replicate();
            $copy->name = $product->name.' (copy)';
            $copy->save();
            foreach ($product->featureValues as $value) {
                $copy->featureValues()->create($value->only([
                    'product_feature_id',
                    'value_text',
                    'value_number',
                    'value_date',
                    'value_boolean',
                    'value_json',
                ]));
            }
        });

        return back()->with('success', 'Product duplicated.');
    }

    public function bulkUpdate(Request $request)
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:1000'],
            'ids.*' => ['integer', 'distinct', 'exists:products,id'],
            'action' => ['required', Rule::in(['delete', 'hide', 'show', 'change_family', 'set_field'])],
            'family_id' => ['required_if:action,change_family', 'integer', 'exists:families,id'],
            'field' => ['required_if:action,set_field', 'string'],
        ]);

        $products = Product::query()->whereIn('id', $validated['ids']);
        $affected = $products->count();

        switch ($validated['action']) {
            case 'delete':
                $products->delete();
                break;
            case 'hide':
                $products->update(['is_active' => false]);
                break;
            case 'show':
                $products->update(['is_active' => true]);
                break;
            case 'change_family':
                $products->update(['family_id' => $validated['family_id']]);
                break;
            case 'set_field':
                $this->bulkSetField($request, $products, (string) $validated['field']);
                break;
        }

        return back()->with('success', "{$affected} product(s) updated.");
    }

    public function export(Request $request, ProductCatalogQuery $catalog, XlsxProductExport $exporter)
    {
        $scope = $request->input('scope', 'filtered');
        if ($scope === 'selected') {
            $validated = $request->validate([
                'ids' => ['required', 'array', 'min:1', 'max:1000'],
                'ids.*' => ['integer', 'distinct', 'exists:products,id'],
            ]);
            $query = Product::query()->with(['family', 'featureValues.feature'])
                ->whereIn('products.id', $validated['ids']);
        } elseif ($scope !== 'filtered') {
            abort(422, 'Invalid export scope.');
        } else {
            $query = $catalog->build($request);
        }

        return $exporter->download($query->get());
    }

    private function validateProduct(Request $request): array
    {
        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'image_link' => ['nullable', 'url', 'max:2048'],
            'family_id' => ['required', 'exists:families,id'],
            'price' => ['nullable', 'numeric', 'min:0', 'max:9999999999.99'],
            'is_active' => ['required', 'boolean'],
            'features' => ['nullable', 'array'],
        ];

        $features = ProductFeature::query()->get();
        foreach ($features as $feature) {
            $key = "features.{$feature->id}";
            $rules[$key] = match ($feature->type) {
                'number' => ['nullable', 'numeric'],
                'date' => ['nullable', 'date_format:Y-m-d'],
                'boolean' => ['nullable', 'boolean'],
                'select' => ['nullable', 'string', Rule::in($feature->options ?? [])],
                'multiselect' => ['nullable', 'array'],
                default => ['nullable', 'string', 'max:4000'],
            };
            if ($feature->type === 'multiselect') {
                $rules["{$key}.*"] = ['string', Rule::in($feature->options ?? [])];
            }
        }

        $validated = $request->validate($rules);

        return [
            'product' => collect($validated)->only([
                'name',
                'image_link',
                'family_id',
                'price',
                'is_active',
            ])->all(),
            'features' => $validated['features'] ?? [],
        ];
    }

    private function saveFeatureValues(Product $product, array $values): void
    {
        foreach (ProductFeature::query()->whereIn('id', array_keys($values))->get() as $feature) {
            $value = $values[$feature->id] ?? null;
            if ($value === null || $value === '' || $value === []) {
                $product->featureValues()->where('product_feature_id', $feature->id)->delete();
                continue;
            }

            $columns = [
                'value_text' => null,
                'value_number' => null,
                'value_date' => null,
                'value_boolean' => null,
                'value_json' => null,
            ];
            $column = match ($feature->type) {
                'number' => 'value_number',
                'date' => 'value_date',
                'boolean' => 'value_boolean',
                'multiselect' => 'value_json',
                default => 'value_text',
            };
            $columns[$column] = $value;
            $product->featureValues()->updateOrCreate(
                ['product_feature_id' => $feature->id],
                $columns,
            );
        }
    }

    private function bulkSetField(Request $request, $products, string $field): void
    {
        if ($field === 'price') {
            $data = $request->validate([
                'value' => ['nullable', 'numeric', 'min:0', 'max:9999999999.99'],
            ]);
            $products->update(['price' => $data['value'] ?? null]);
            return;
        }

        if (preg_match('/^feature_(\d+)$/', $field, $match)) {
            $feature = ProductFeature::findOrFail((int) $match[1]);
            $key = 'value';
            $rule = match ($feature->type) {
                'number' => ['nullable', 'numeric'],
                'date' => ['nullable', 'date_format:Y-m-d'],
                'boolean' => ['nullable', 'boolean'],
                'select' => ['nullable', 'string', Rule::in($feature->options ?? [])],
                'multiselect' => ['nullable', 'array'],
                default => ['nullable', 'string', 'max:4000'],
            };
            $rules = [$key => $rule];
            if ($feature->type === 'multiselect') {
                $rules['value.*'] = ['string', Rule::in($feature->options ?? [])];
            }
            $value = $request->validate($rules)['value'] ?? null;
            foreach ($products->get() as $product) {
                $this->saveFeatureValues($product, [$feature->id => $value]);
            }
            return;
        }

        abort(422, 'This field cannot be edited in bulk.');
    }
}

<?php

namespace App\Http\Controllers;

use App\Models\ProductFeature;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class ProductFeatureController extends Controller
{
    public function index()
    {
        return Inertia::render('ProductFeatures/Index', [
            'features' => ProductFeature::query()->withCount('values')->orderBy('name')->get(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate($this->rules());
        ProductFeature::create($validated);

        return back()->with('success', 'Product attribute created.');
    }

    public function update(Request $request, ProductFeature $productFeature)
    {
        $validated = $request->validate($this->rules($productFeature));
        if (in_array($productFeature->type, ['select', 'multiselect'], true)) {
            $usedOptions = $productFeature->type === 'select'
                ? $productFeature->values()->whereNotNull('value_text')->distinct()->pluck('value_text')
                : $productFeature->values()->whereNotNull('value_json')->get(['value_json'])
                    ->flatMap(fn ($value) => $value->value_json ?? [])->unique();
            $removedOptions = $usedOptions->diff($validated['options'] ?? []);
            if ($removedOptions->isNotEmpty()) {
                throw ValidationException::withMessages([
                    'options' => 'Existing values are in use. Keep them as choices or update the products first.',
                ]);
            }
        }

        $productFeature->update([
            'name' => $validated['name'],
            'options' => $validated['options'] ?? null,
        ]);

        return back()->with('success', 'Product attribute updated.');
    }

    public function destroy(ProductFeature $productFeature)
    {
        $productFeature->delete();

        return back()->with('success', 'Product attribute and its values deleted.');
    }

    private function rules(?ProductFeature $feature = null): array
    {
        $typeRule = $feature
            ? ['prohibited']
            : ['required', Rule::in(['text', 'number', 'date', 'boolean', 'select', 'multiselect'])];
        $type = $feature?->type ?? request('type');
        $optionsRules = in_array($type, ['select', 'multiselect'], true)
            ? ['required', 'array', 'min:1']
            : ['nullable', 'array'];
        $uniqueName = Rule::unique('product_features', 'name');
        if ($feature) {
            $uniqueName->ignore($feature->id);
        }

        return [
            'name' => ['required', 'string', 'max:100', $uniqueName],
            'type' => $typeRule,
            'options' => $optionsRules,
            'options.*' => ['required', 'string', 'max:100', 'distinct'],
        ];
    }
}

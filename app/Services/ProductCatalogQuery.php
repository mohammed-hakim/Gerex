<?php

namespace App\Services;

use App\Models\Product;
use App\Models\ProductFeature;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProductCatalogQuery
{
    public function build(Request $request): Builder
    {
        $query = Product::query()->with(['family', 'featureValues.feature']);
        $search = trim((string) $request->input('search', ''));

        if ($search !== '') {
            $operator = DB::connection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function (Builder $products) use ($search, $operator) {
                $products->where('name', $operator, "%{$search}%")
                    ->orWhere('image_link', $operator, "%{$search}%")
                    ->orWhereHas('family', fn (Builder $families) => $families
                        ->where('name', $operator, "%{$search}%"))
                    ->orWhereHas('featureValues', fn (Builder $values) => $values
                        ->where('value_text', $operator, "%{$search}%"));
            });
        }

        foreach ($this->validatedFilters($request) as $column => $filter) {
            $this->applyFilter($query, $column, $filter);
        }

        $sort = (string) $request->input('sort', 'created_at');
        $direction = $request->input('direction') === 'asc' ? 'asc' : 'desc';
        $this->applySort($query, $sort, $direction);

        return $query;
    }

    public function validatedFilters(Request $request): array
    {
        $filters = $request->input('filters', []);
        if (! is_array($filters)) {
            return [];
        }

        $valid = [];
        foreach ($filters as $column => $filter) {
            if (! is_string($column) || ! is_array($filter)) {
                continue;
            }

            if (in_array($column, ['name', 'image_link', 'family', 'family_id'], true)) {
                if ($this->hasValue($filter, 'value') || $this->hasFilterMode($filter)) {
                    $valid[$column] = $filter;
                }
                continue;
            }

            if ($column === 'id' && filter_var($filter['value'] ?? null, FILTER_VALIDATE_INT) !== false) {
                $valid[$column] = $filter;
                continue;
            }

            if ($column === 'price' && ($this->hasNumericFilter($filter) || $this->hasFilterMode($filter))) {
                $valid[$column] = $filter;
                continue;
            }

            if ($column === 'is_active' && in_array((string) ($filter['value'] ?? ''), ['0', '1'], true)) {
                $valid[$column] = $filter;
                continue;
            }

            if (preg_match('/^feature_(\d+)$/', $column, $match)) {
                $feature = ProductFeature::find((int) $match[1]);
                if ($feature && $this->hasFeatureFilter($feature, $filter)) {
                    $valid[$column] = $filter;
                }
            }
        }

        return $valid;
    }

    private function hasValue(array $filter, string $key): bool
    {
        return array_key_exists($key, $filter) && $filter[$key] !== '' && $filter[$key] !== null;
    }

    private function hasNumericFilter(array $filter, bool $date = false): bool
    {
        if (in_array($filter['operator'] ?? '', ['empty', 'not_empty'], true)) {
            return true;
        }

        foreach (['value', 'from', 'to'] as $key) {
            if (! $this->hasValue($filter, $key)) {
                continue;
            }
            if ($date ? ! $this->isValidDate((string) $filter[$key]) : ! is_numeric($filter[$key])) {
                return false;
            }
        }

        return $this->hasValue($filter, 'value')
            || $this->hasValue($filter, 'from')
            || $this->hasValue($filter, 'to');
    }

    private function hasFilterMode(array $filter): bool
    {
        return in_array($filter['operator'] ?? '', [
            'contains', 'equals', 'starts', 'ends', 'between', 'gt', 'gte', 'lt', 'lte', 'empty', 'not_empty',
        ], true);
    }

    private function isValidDate(string $value): bool
    {
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $value);

        return $date !== false && $date->format('Y-m-d') === $value;
    }

    private function hasFeatureFilter(ProductFeature $feature, array $filter): bool
    {
        if (in_array($filter['operator'] ?? '', ['empty', 'not_empty'], true)) {
            return true;
        }

        return match ($feature->type) {
            'number' => $this->hasNumericFilter($filter) || $this->hasFilterMode($filter),
            'date' => $this->hasNumericFilter($filter, true) || $this->hasFilterMode($filter),
            'boolean', 'select', 'multiselect' => $this->hasValue($filter, 'value'),
            default => $this->hasValue($filter, 'value') || $this->hasFilterMode($filter),
        };
    }

    private function applyFilter(Builder $query, string $column, array $filter): void
    {
        if ($column === 'name' || $column === 'image_link') {
            if (! $this->hasValue($filter, 'value') && ! in_array($filter['operator'] ?? '', ['empty', 'not_empty'], true)) {
                return;
            }
            $this->applyTextFilter($query, $column, $filter);
            return;
        }

        if ($column === 'id') {
            $query->where('products.id', $filter['value']);
            return;
        }

        if ($column === 'family' || $column === 'family_id') {
            $query->where('family_id', $filter['value']);
            return;
        }

        if ($column === 'is_active') {
            $query->where('is_active', (bool) $filter['value']);
            return;
        }

        if ($column === 'price') {
            $this->applyScalarFilter($query, 'price', $filter);
            return;
        }

        if (preg_match('/^feature_(\d+)$/', $column, $match)) {
            $feature = ProductFeature::find((int) $match[1]);
            if (! $feature) {
                return;
            }
            if (! $this->hasValue($filter, 'value')
                && ! $this->hasValue($filter, 'from')
                && ! $this->hasValue($filter, 'to')
                && ! in_array($filter['operator'] ?? '', ['empty', 'not_empty'], true)) {
                return;
            }

            $valueColumn = match ($feature->type) {
                'number' => 'value_number',
                'date' => 'value_date',
                'boolean' => 'value_boolean',
                'multiselect' => 'value_json',
                default => 'value_text',
            };
            if (in_array($filter['operator'] ?? '', ['empty', 'not_empty'], true)) {
                $query->where(function (Builder $products) use ($feature, $valueColumn, $filter) {
                    if ($filter['operator'] === 'empty') {
                        $products->whereDoesntHave('featureValues', fn (Builder $values) => $values
                            ->where('product_feature_id', $feature->id))
                            ->orWhereHas('featureValues', fn (Builder $values) => $values
                                ->where('product_feature_id', $feature->id)
                                ->whereNull($valueColumn));
                    } else {
                        $products->whereHas('featureValues', fn (Builder $values) => $values
                            ->where('product_feature_id', $feature->id)
                            ->whereNotNull($valueColumn));
                    }
                });
                return;
            }

            $query->whereHas('featureValues', function (Builder $values) use ($feature, $filter, $valueColumn) {
                $values->where('product_feature_id', $feature->id);
                if (in_array($feature->type, ['text', 'select'], true)) {
                    $this->applyTextFilter($values, 'value_text', $filter, $feature->type === 'select');
                    return;
                }
                $this->applyScalarFilter($values, $valueColumn, $filter, $feature->type === 'multiselect');
            });
        }
    }

    private function applyTextFilter(Builder $query, string $column, array $filter, bool $exactOnly = false): void
    {
        $filterOperator = (string) ($filter['operator'] ?? ($exactOnly ? 'equals' : 'contains'));
        if ($filterOperator === 'empty') {
            $query->where(function (Builder $builder) use ($column) {
                $builder->whereNull($column)->orWhere($column, '=', '');
            });
            return;
        }
        if ($filterOperator === 'not_empty') {
            $query->whereNotNull($column)->where($column, '<>', '');
            return;
        }

        $value = (string) ($filter['value'] ?? '');
        $operator = DB::connection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';
        if ($filterOperator === 'equals' || $exactOnly) {
            $operator = '=';
        } elseif ($filterOperator === 'starts') {
            $value .= '%';
        } elseif ($filterOperator === 'ends') {
            $value = '%'.$value;
        } else {
            $value = "%{$value}%";
        }

        $query->where($column, $operator, $value);
    }

    private function applyScalarFilter(Builder $query, string $column, array $filter, bool $jsonList = false): void
    {
        $operator = (string) ($filter['operator'] ?? 'between');
        if ($operator === 'empty' || $operator === 'not_empty') {
            $method = $operator === 'empty' ? 'whereNull' : 'whereNotNull';
            $query->{$method}($column);
            return;
        }

        if (in_array($operator, ['gt', 'gte', 'lt', 'lte', 'equals'], true) && $this->hasValue($filter, 'value')) {
            $sqlOperator = match ($operator) {
                'gt' => '>',
                'gte' => '>=',
                'lt' => '<',
                'lte' => '<=',
                default => '=',
            };
            $query->where($column, $sqlOperator, $filter['value']);
            return;
        }

        if ($this->hasValue($filter, 'from')) {
            $query->where($column, '>=', $filter['from']);
        }
        if ($this->hasValue($filter, 'to')) {
            $query->where($column, '<=', $filter['to']);
        }
        if (! $this->hasValue($filter, 'value')) {
            return;
        }

        $value = $filter['value'];
        if ($jsonList) {
            $value = '%"'.str_replace(['\\', '"'], ['\\\\', '\\"'], (string) $value).'"%';
            $query->whereRaw("CAST({$column} AS TEXT) LIKE ?", [$value]);
            return;
        }

        $sqlOperator = match ($operator) {
            'gt' => '>',
            'gte' => '>=',
            'lt' => '<',
            'lte' => '<=',
            default => '=',
        };
        $query->where($column, $sqlOperator, $value);
    }

    private function applySort(Builder $query, string $sort, string $direction): void
    {
        if (in_array($sort, ['id', 'name', 'image_link', 'price', 'is_active', 'created_at'], true)) {
            $query->orderBy($sort, $direction);
            return;
        }

        if ($sort === 'family') {
            $query->orderBy(
                DB::table('families')
                    ->select('name')
                    ->whereColumn('families.id', 'products.family_id')
                    ->limit(1),
                $direction,
            );
            return;
        }

        if (preg_match('/^feature_(\d+)$/', $sort, $match)) {
            $feature = ProductFeature::find((int) $match[1]);
            if ($feature) {
                $valueColumn = match ($feature->type) {
                    'number' => 'value_number',
                    'date' => 'value_date',
                    'boolean' => 'value_boolean',
                    default => 'value_text',
                };
                $query->orderBy(
                    DB::table('product_feature_values')
                        ->select($valueColumn)
                        ->whereColumn('product_feature_values.product_id', 'products.id')
                        ->where('product_feature_id', $feature->id)
                        ->limit(1),
                    $direction,
                );
                return;
            }
        }

        $query->orderBy('created_at', 'desc');
    }
}

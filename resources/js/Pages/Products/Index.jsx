import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';

const defaultColumns = ['id', 'name', 'image_link', 'family', 'price', 'is_active'];
const pageSizeOptions = ['10', '25', '50', '100', 'custom'];

export default function Index({ products, families, features, filters, aggregates }) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [columnFilters, setColumnFilters] = useState(filters.columns ?? {});
    const [perPage, setPerPage] = useState(String(filters.per_page ?? 10));
    const [customPageSize, setCustomPageSize] = useState(String(filters.per_page ?? 10));
    const [customSizeSelected, setCustomSizeSelected] = useState(false);
    const [sort, setSort] = useState(filters.sort ?? 'created_at');
    const [direction, setDirection] = useState(filters.direction ?? 'desc');
    const [selectedIds, setSelectedIds] = useState([]);
    const [bulkAction, setBulkAction] = useState('');
    const [bulkField, setBulkField] = useState('price');
    const [bulkValue, setBulkValue] = useState('');
    const [bulkFamily, setBulkFamily] = useState('');
    const [contextMenu, setContextMenu] = useState(null);
    const [visibleColumns, setVisibleColumns] = useState(defaultColumns);
    const [columnsLoaded, setColumnsLoaded] = useState(false);

    // Static / secondary client-side filter
    const [staticPreset, setStaticPreset] = useState('all');
    const [clientSearch, setClientSearch] = useState('');

    // Keyboard navigation state
    const [focusedIndex, setFocusedIndex] = useState(-1);
    const [showHelp, setShowHelp] = useState(false);
    const searchInputRef = useRef(null);

    const columns = useMemo(() => [
        { key: 'id', label: 'ID', type: 'id' },
        { key: 'name', label: 'Name', type: 'text' },
        { key: 'image_link', label: 'Image URL', type: 'text' },
        { key: 'family', label: 'Family', type: 'family' },
        { key: 'price', label: 'Price', type: 'number' },
        { key: 'is_active', label: 'Visibility', type: 'boolean' },
        ...features.map((feature) => ({
            key: `feature_${feature.id}`,
            label: feature.name,
            type: feature.type,
            options: feature.options ?? [],
            featureId: feature.id,
        })),
    ], [features]);

    // Console output for professor requirement
    useEffect(() => {
        console.log('%c[ProductGrid Filter Count]', 'color: #16a34a; font-weight: bold; font-size: 13px;', {
            totalMatchingElements: products.total,
            elementsOnCurrentPage: products.data.length,
            limitPerPage: products.per_page,
            currentPage: products.current_page,
            activeColumnFilters: columnFilters,
            globalSearch: search,
        });
    }, [products, columnFilters, search]);

    useEffect(() => {
        try {
            const saved = JSON.parse(localStorage.getItem('gerex-products-columns') ?? 'null');
            const knownFeatures = JSON.parse(localStorage.getItem('gerex-products-known-features') ?? '[]');
            const featureKeys = features.map((feature) => `feature_${feature.id}`);
            if (Array.isArray(saved)) {
                const newFeatures = featureKeys.filter((key) => !knownFeatures.includes(key));
                setVisibleColumns([...new Set([
                    ...saved.filter((key) => defaultColumns.includes(key) || featureKeys.includes(key)),
                    ...newFeatures,
                ])]);
            }
            localStorage.setItem('gerex-products-known-features', JSON.stringify(featureKeys));
        } catch {
            localStorage.removeItem('gerex-products-columns');
            localStorage.removeItem('gerex-products-known-features');
        }
        setColumnsLoaded(true);
    }, [features]);

    useEffect(() => {
        if (columnsLoaded) {
            localStorage.setItem('gerex-products-columns', JSON.stringify(visibleColumns));
        }
    }, [visibleColumns, columnsLoaded]);

    // Server-side query debounce (200ms)
    useEffect(() => {
        const currentFilters = filters.columns ?? {};
        const sameState = search === (filters.search ?? '')
            && JSON.stringify(columnFilters) === JSON.stringify(currentFilters)
            && String(filters.per_page ?? 10) === perPage
            && sort === (filters.sort ?? 'created_at')
            && direction === (filters.direction ?? 'desc');
        if (sameState) return undefined;

        const timeout = window.setTimeout(() => {
            router.get('/products', {
                search: search.trim() || undefined,
                filters: columnFilters,
                per_page: perPage,
                sort,
                direction,
            }, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                only: ['products', 'filters', 'aggregates'],
            });
        }, 200);
        return () => window.clearTimeout(timeout);
    }, [search, columnFilters, perPage, sort, direction, filters]);

    useEffect(() => {
        const close = () => setContextMenu(null);
        window.addEventListener('click', close);
        window.addEventListener('scroll', close);
        return () => {
            window.removeEventListener('click', close);
            window.removeEventListener('scroll', close);
        };
    }, []);

    // Secondary / Static in-memory filter applied on already-fetched products
    const displayedProducts = useMemo(() => {
        return products.data.filter((product) => {
            if (staticPreset === 'under50' && (Number(product.price) >= 50 || product.price == null)) return false;
            if (staticPreset === 'over50' && (Number(product.price) < 50 || product.price == null)) return false;
            if (staticPreset === 'visible' && !product.is_active) return false;
            if (staticPreset === 'hidden' && product.is_active) return false;

            if (clientSearch.trim()) {
                const q = clientSearch.toLowerCase();
                const matchesName = product.name?.toLowerCase().includes(q);
                const matchesFamily = product.family?.name?.toLowerCase().includes(q);
                const matchesId = String(product.id).includes(q);
                if (!matchesName && !matchesFamily && !matchesId) return false;
            }
            return true;
        });
    }, [products.data, staticPreset, clientSearch]);

    // Keyboard Shortcuts Listener
    useEffect(() => {
        const handleKeyDown = (e) => {
            // Ignore when typing inside input/textarea/select
            const tag = document.activeElement?.tagName?.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') {
                if (e.key === 'Escape') {
                    document.activeElement.blur();
                }
                return;
            }

            if (e.key === '/') {
                e.preventDefault();
                searchInputRef.current?.focus();
            } else if (e.key === '?') {
                e.preventDefault();
                setShowHelp((prev) => !prev);
            } else if (e.key === 'Escape') {
                setShowHelp(false);
                setContextMenu(null);
                setSelectedIds([]);
            } else if (e.key === 'j' || e.key === 'ArrowDown') {
                e.preventDefault();
                setFocusedIndex((prev) => Math.min(prev + 1, displayedProducts.length - 1));
            } else if (e.key === 'k' || e.key === 'ArrowUp') {
                e.preventDefault();
                setFocusedIndex((prev) => Math.max(prev - 1, 0));
            } else if (e.key === ' ' || e.key === 'Spacebar') {
                e.preventDefault();
                if (focusedIndex >= 0 && focusedIndex < displayedProducts.length) {
                    toggleSelected(displayedProducts[focusedIndex].id);
                }
            } else if (e.key === 'a' || (e.ctrlKey && e.key === 'a')) {
                e.preventDefault();
                if (currentPageSelected) {
                    setSelectedIds([]);
                } else {
                    setSelectedIds(displayedProducts.map((p) => p.id));
                }
            } else if (e.key === 'h') {
                if (focusedIndex >= 0 && focusedIndex < displayedProducts.length) {
                    const p = displayedProducts[focusedIndex];
                    router.post('/products/bulk', {
                        ids: [p.id],
                        action: p.is_active ? 'hide' : 'show',
                    });
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [focusedIndex, displayedProducts, selectedIds]);

    const setFilter = (key, next) => {
        setColumnFilters((current) => {
            const updated = { ...current };
            const hasValue = Object.entries(next).some(([name, value]) => name !== 'operator'
                && value !== '' && value !== undefined && value !== null);
            const hasExplicitMode = next.operator && !['contains', 'between'].includes(next.operator);
            if (!hasValue && !hasExplicitMode) {
                delete updated[key];
            } else {
                updated[key] = next;
            }
            return updated;
        });
    };

    const toggleSort = (key) => {
        const nextDirection = sort === key && direction === 'asc' ? 'desc' : 'asc';
        setSort(key);
        setDirection(nextDirection);
    };

    const toggleSelected = (id) => {
        setSelectedIds((ids) => ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
    };

    const visibleProducts = displayedProducts;
    const currentPageSelected = visibleProducts.length > 0
        && visibleProducts.every((product) => selectedIds.includes(product.id));

    // Page Aggregates
    const pageSumPrice = useMemo(() => {
        return displayedProducts.reduce((sum, p) => sum + (Number(p.price) || 0), 0);
    }, [displayedProducts]);

    const pageAvgPrice = useMemo(() => {
        return displayedProducts.length ? pageSumPrice / displayedProducts.length : 0;
    }, [pageSumPrice, displayedProducts]);

    const submitBulkAction = (event) => {
        event.preventDefault();
        if (!bulkAction || selectedIds.length === 0) return;
        if (bulkAction === 'delete' && !confirm(`Delete ${selectedIds.length} products permanently?`)) return;

        router.post('/products/bulk', {
            action: bulkAction,
            ids: selectedIds,
            family_id: bulkAction === 'change_family' ? bulkFamily : undefined,
            field: bulkAction === 'set_field' ? bulkField : undefined,
            value: bulkAction === 'set_field' ? bulkValue : undefined,
        }, {
            onSuccess: () => {
                setSelectedIds([]);
                setBulkAction('');
                setBulkValue('');
            },
        });
    };

    const exportProducts = (scope) => {
        const query = new URLSearchParams();
        query.set('scope', scope);
        if (search) query.set('search', search);
        if (sort) query.set('sort', sort);
        if (direction) query.set('direction', direction);
        if (scope === 'selected') {
            selectedIds.forEach((id) => query.append('ids[]', String(id)));
        } else {
            Object.entries(columnFilters).forEach(([key, filter]) => {
                Object.entries(filter).forEach(([prop, value]) => {
                    if (value !== '' && value !== undefined && value !== null) {
                        query.set(`filters[${key}][${prop}]`, String(value));
                    }
                });
            });
        }
        window.location.href = `/products/export?${query.toString()}`;
    };

    const renderCell = (product, column) => {
        if (column.key === 'id') return product.id;
        if (column.key === 'name') return <span className="cell-primary">{product.name}</span>;
        if (column.key === 'image_link') {
            return product.image_link ? (
                <img src={product.image_link} alt={product.name} className="product-thumbnail"
                    onError={(event) => { event.currentTarget.style.display = 'none'; }} />
            ) : <span className="product-thumbnail-empty">—</span>;
        }
        if (column.key === 'family') return product.family?.name ?? '—';
        if (column.key === 'price') return product.price !== null ? `$${Number(product.price).toFixed(2)}` : '—';
        if (column.key === 'is_active') {
            return <span className={`status-pill ${product.is_active ? 'status-visible' : 'status-hidden'}`}>
                {product.is_active ? 'Visible' : 'Hidden'}
            </span>;
        }
        const val = product.feature_values?.find((v) => v.product_feature_id === column.featureId);
        if (!val) return '—';
        if (column.type === 'boolean') return val.value_boolean === null ? '—' : (val.value_boolean ? 'Yes' : 'No');
        if (column.type === 'multiselect') return Array.isArray(val.value_json) && val.value_json.length ? val.value_json.join(', ') : '—';
        if (column.type === 'date') return val.value_date ?? '—';
        if (column.type === 'number') return val.value_number ?? '—';
        return val.value_text ?? '—';
    };

    const renderFilter = (column) => {
        const filter = columnFilters[column.key] ?? {};
        if (column.type === 'family') {
            return (
                <select aria-label={`Filter by ${column.label}`} className="column-filter"
                    value={filter.value ?? ''} onChange={(e) => setFilter(column.key, { value: e.target.value })}>
                    <option value="">All</option>
                    {families.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
            );
        }
        if (column.type === 'boolean') {
            return (
                <select aria-label={`Filter by ${column.label}`} className="column-filter"
                    value={filter.value ?? ''} onChange={(e) => setFilter(column.key, { value: e.target.value })}>
                    <option value="">All</option>
                    <option value="1">Visible</option>
                    <option value="0">Hidden</option>
                </select>
            );
        }
        if (column.type === 'id') {
            return (
                <input aria-label={`Filter by ${column.label}`} type="number" min="1"
                    className="column-filter" value={filter.value ?? ''}
                    onChange={(e) => setFilter(column.key, { value: e.target.value })} />
            );
        }
        if (column.type === 'select' || column.type === 'multiselect') {
            return (
                <select aria-label={`Filter by ${column.label}`} className="column-filter"
                    value={filter.value ?? ''} onChange={(e) => setFilter(column.key, { value: e.target.value })}>
                    <option value="">All</option>
                    {column.options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                </select>
            );
        }
        if (column.type === 'number') {
            const operator = filter.operator ?? 'between';
            return (
                <div className="typed-filter">
                    <select aria-label={`Filter mode for ${column.label}`} className="column-filter"
                        style={{ width: 'auto', minWidth: 96 }}
                        value={operator} onChange={(e) => setFilter(column.key, { ...filter, operator: e.target.value })}>
                        <option value="between">Between</option>
                        <option value="gt">Greater than</option>
                        <option value="lt">Less than</option>
                        <option value="equals">Equals</option>
                    </select>
                    {operator === 'between' ? (
                        <div className="range-filter">
                            <input aria-label={`Min ${column.label}`} type="number" step="any" placeholder="Min"
                                className="column-filter" value={filter.min ?? ''}
                                onChange={(e) => setFilter(column.key, { ...filter, operator, min: e.target.value })} />
                            <input aria-label={`Max ${column.label}`} type="number" step="any" placeholder="Max"
                                className="column-filter" value={filter.max ?? ''}
                                onChange={(e) => setFilter(column.key, { ...filter, operator, max: e.target.value })} />
                        </div>
                    ) : (
                        <input aria-label={`Value for ${column.label}`} type="number" step="any" placeholder="Value"
                            className="column-filter" value={filter.value ?? ''}
                            onChange={(e) => setFilter(column.key, { ...filter, operator, value: e.target.value })} />
                    )}
                </div>
            );
        }
        // Text filter (contains, starts, ends)
        const operator = filter.operator ?? 'contains';
        return (
            <div className="text-filter">
                <select aria-label={`Filter mode for ${column.label}`} className="column-filter filter-mode"
                    style={{ width: 'auto', minWidth: 92 }}
                    value={operator} onChange={(e) => setFilter(column.key, { ...filter, operator: e.target.value })}>
                    <option value="contains">Contains</option>
                    <option value="starts">Starts with</option>
                    <option value="ends">Ends with</option>
                    <option value="equals">Equals</option>
                </select>
                <input aria-label={`Filter by ${column.label}`} type="text" className="column-filter"
                    value={filter.value ?? ''}
                    onChange={(e) => setFilter(column.key, { ...filter, operator, value: e.target.value })} />
            </div>
        );
    };

    return (
        <AppLayout title="Products">
            <Head title="Products" />

            <div className="page-heading">
                <div>
                    <p className="page-eyebrow">Catalogue</p>
                    <h1 className="page-title">Products</h1>
                    <p className="page-description">Filter, organize, and export your product catalogue.</p>
                </div>
                <div className="heading-actions">
                    <button type="button" className="button-subtle" onClick={() => setShowHelp(true)} title="Keyboard shortcuts (?)">
                        ⌨️ Shortcuts
                    </button>
                    <Link href="/product-features" className="button-secondary">Manage attributes</Link>
                    <Link href="/products/create" className="button-primary"><span aria-hidden="true">+</span> Add product</Link>
                </div>
            </div>

            {/* Primary Toolbar */}
            <div className="catalog-toolbar">
                <input
                    ref={searchInputRef}
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search all fields (press '/' to focus)..."
                    aria-label="Search products"
                    className="search-input"
                />
                {search && <button type="button" onClick={() => setSearch('')} className="button-subtle">Clear</button>}

                <details className="column-menu">
                    <summary className="button-secondary">👁️ Columns</summary>
                    <div className="column-menu-popover">
                        {columns.map((column) => (
                            <label key={column.key} className="column-menu-option">
                                <input
                                    type="checkbox"
                                    checked={visibleColumns.includes(column.key)}
                                    onChange={(e) => setVisibleColumns((current) => e.target.checked
                                        ? [...current, column.key]
                                        : current.filter((k) => k !== column.key))}
                                />
                                {column.label}
                            </label>
                        ))}
                    </div>
                </details>

                <button type="button" className="button-secondary" onClick={() => exportProducts('filtered')}>
                    📥 Export filtered Excel
                </button>
                {selectedIds.length > 0 && (
                    <button type="button" className="button-secondary" onClick={() => exportProducts('selected')}>
                        Export selected ({selectedIds.length})
                    </button>
                )}
            </div>

            {/* Filtrage supplémentaire (Statique / Client-side) */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
                padding: '8px 12px',
                background: '#fcfcfb',
                border: '1px solid #ededeb',
                borderRadius: 8,
                marginBottom: 12,
                fontSize: 12,
            }}>
                <span style={{ fontWeight: 600, color: '#686d65', marginRight: 4 }}>
                    ⚡ Filtrage supplémentaire (statique) :
                </span>
                {[
                    { id: 'all', label: 'Tous' },
                    { id: 'under50', label: 'Prix < $50' },
                    { id: 'over50', label: 'Prix ≥ $50' },
                    { id: 'visible', label: 'Visibles' },
                    { id: 'hidden', label: 'Masqués' },
                ].map((chip) => (
                    <button
                        key={chip.id}
                        type="button"
                        onClick={() => setStaticPreset(chip.id)}
                        className={`toggle-btn ${staticPreset === chip.id ? 'toggle-active' : ''}`}
                        style={{
                            padding: '4px 10px',
                            borderRadius: 6,
                            border: '1px solid ' + (staticPreset === chip.id ? '#2563eb' : '#e2e4dc'),
                            background: staticPreset === chip.id ? '#eff6ff' : '#fff',
                            color: staticPreset === chip.id ? '#1e40af' : '#454941',
                            fontWeight: staticPreset === chip.id ? 600 : 400,
                            cursor: 'pointer',
                        }}
                    >
                        {chip.label}
                    </button>
                ))}
                <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input
                        type="text"
                        placeholder="Recherche instantanée sur la page..."
                        value={clientSearch}
                        onChange={(e) => setClientSearch(e.target.value)}
                        className="field-input"
                        style={{ minHeight: 30, fontSize: 11, width: 210, padding: '0 8px' }}
                    />
                    {clientSearch && (
                        <button type="button" onClick={() => setClientSearch('')} className="button-subtle" style={{ minHeight: 26, padding: '0 6px' }}>
                            ✕
                        </button>
                    )}
                </div>
            </div>

            {/* Bulk Toolbar */}
            {selectedIds.length > 0 && (
                <form className="bulk-toolbar" onSubmit={submitBulkAction}>
                    <strong>{selectedIds.length} selected</strong>
                    <select className="field-input bulk-action-select" value={bulkAction}
                        onChange={(e) => setBulkAction(e.target.value)} required>
                        <option value="">Choose action…</option>
                        <option value="change_family">Change family</option>
                        <option value="hide">Hide products</option>
                        <option value="show">Make visible</option>
                        <option value="set_field">Set price or attribute</option>
                        <option value="delete">Delete products</option>
                    </select>
                    {bulkAction === 'change_family' && (
                        <select className="field-input bulk-action-select" value={bulkFamily}
                            onChange={(e) => setBulkFamily(e.target.value)} required>
                            <option value="">Choose family…</option>
                            {families.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                        </select>
                    )}
                    {bulkAction === 'set_field' && (
                        <>
                            <select className="field-input bulk-action-select" value={bulkField}
                                onChange={(e) => { setBulkField(e.target.value); setBulkValue(''); }}>
                                <option value="price">Price</option>
                                {features.map((f) => <option key={f.id} value={`feature_${f.id}`}>{f.name}</option>)}
                            </select>
                            <input
                                className="field-input bulk-value"
                                type="text"
                                value={bulkValue}
                                onChange={(e) => setBulkValue(e.target.value)}
                                placeholder="New value"
                            />
                        </>
                    )}
                    <button type="submit" className="button-primary" disabled={!bulkAction}>Apply</button>
                    <button type="button" className="button-subtle" onClick={() => setSelectedIds([])}>Clear selection</button>
                </form>
            )}

            {/* Main Table */}
            <div className="data-panel catalog-table-wrap">
                <table className="data-table catalog-table">
                    <thead>
                        <tr>
                            <th className="select-cell">
                                <input
                                    type="checkbox"
                                    aria-label="Select products on this page"
                                    checked={currentPageSelected}
                                    onChange={(e) => setSelectedIds((ids) => e.target.checked
                                        ? [...new Set([...ids, ...visibleProducts.map((p) => p.id)])]
                                        : ids.filter((id) => !visibleProducts.some((p) => p.id === id)))}
                                />
                            </th>
                            {visibleColumns.map((key) => {
                                const col = columns.find((c) => c.key === key);
                                if (!col) return null;
                                return (
                                    <th key={key}>
                                        <button type="button" className="sort-button" onClick={() => toggleSort(key)}>
                                            {col.label}{sort === key ? (direction === 'asc' ? ' ↑' : ' ↓') : ' ↕'}
                                        </button>
                                    </th>
                                );
                            })}
                            <th className="cell-actions">Actions</th>
                        </tr>
                        <tr className="filter-row">
                            <th />
                            {visibleColumns.map((key) => {
                                const col = columns.find((c) => c.key === key);
                                return col ? <th key={key}>{renderFilter(col)}</th> : null;
                            })}
                            <th>
                                <button type="button" className="button-subtle" onClick={() => setColumnFilters({})}>
                                    Reset
                                </button>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {displayedProducts.length === 0 && (
                            <tr>
                                <td colSpan={visibleColumns.length + 2} className="empty-state">
                                    No products match these filters.
                                </td>
                            </tr>
                        )}
                        {displayedProducts.map((product, idx) => {
                            const isFocused = idx === focusedIndex;
                            return (
                                <tr
                                    key={product.id}
                                    style={{
                                        outline: isFocused ? '2px solid #2563eb' : 'none',
                                        background: isFocused ? '#f0f7ff' : undefined,
                                    }}
                                    onContextMenu={(event) => {
                                        event.preventDefault();
                                        setContextMenu({
                                            x: Math.min(event.clientX, window.innerWidth - 170),
                                            y: Math.min(event.clientY, window.innerHeight - 170),
                                            product,
                                        });
                                    }}
                                    onClick={() => setFocusedIndex(idx)}
                                >
                                    <td className="select-cell">
                                        <input
                                            type="checkbox"
                                            aria-label={`Select ${product.name}`}
                                            checked={selectedIds.includes(product.id)}
                                            onChange={() => toggleSelected(product.id)}
                                        />
                                    </td>
                                    {visibleColumns.map((key) => {
                                        const col = columns.find((c) => c.key === key);
                                        return col ? <td key={key}>{renderCell(product, col)}</td> : null;
                                    })}
                                    <td className="cell-actions">
                                        <button
                                            type="button"
                                            className="button-subtle context-trigger"
                                            aria-label={`Actions for ${product.name}`}
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                const rect = event.currentTarget.getBoundingClientRect();
                                                setContextMenu({
                                                    x: Math.min(rect.right, window.innerWidth - 170),
                                                    y: Math.min(rect.bottom, window.innerHeight - 170),
                                                    product,
                                                });
                                            }}
                                        >
                                            •••
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                    {/* Ligne des agrégats (Summary Footer Row) */}
                    <tfoot>
                        <tr style={{
                            background: '#f6f7f4',
                            borderTop: '2px solid #e1e3dd',
                            fontWeight: 600,
                            color: '#32362f',
                        }}>
                            <td className="select-cell" style={{ color: '#888' }}>Σ</td>
                            {visibleColumns.map((key) => {
                                if (key === 'id') {
                                    return (
                                        <td key={key}>
                                            <span style={{ fontSize: 11, color: '#666' }}>Total:</span> {products.total}
                                        </td>
                                    );
                                }
                                if (key === 'name') {
                                    return (
                                        <td key={key}>
                                            <span style={{ fontSize: 11, color: '#666' }}>Page:</span> {displayedProducts.length} items
                                        </td>
                                    );
                                }
                                if (key === 'price') {
                                    const totalDisplay = aggregates?.total_price
                                        ? Number(aggregates.total_price).toFixed(2)
                                        : pageSumPrice.toFixed(2);
                                    const avgDisplay = aggregates?.avg_price
                                        ? Number(aggregates.avg_price).toFixed(2)
                                        : pageAvgPrice.toFixed(2);
                                    return (
                                        <td key={key}>
                                            <div>Sum: ${totalDisplay}</div>
                                            <div style={{ fontSize: 11, fontWeight: 400, color: '#686d65' }}>
                                                Avg: ${avgDisplay}
                                            </div>
                                        </td>
                                    );
                                }
                                return <td key={key} className="muted-cell">—</td>;
                            })}
                            <td />
                        </tr>
                    </tfoot>
                </table>
            </div>

            {/* Context Menu */}
            {contextMenu && (
                <div
                    className="context-menu"
                    style={{ left: contextMenu.x, top: contextMenu.y }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <Link href={`/products/${contextMenu.product.id}/edit`} className="context-menu-item">
                        Edit
                    </Link>
                    <button
                        type="button"
                        className="context-menu-item"
                        onClick={() => {
                            router.post(`/products/${contextMenu.product.id}/duplicate`);
                            setContextMenu(null);
                        }}
                    >
                        Duplicate
                    </button>
                    <button
                        type="button"
                        className="context-menu-item"
                        onClick={() => {
                            router.post('/products/bulk', {
                                ids: [contextMenu.product.id],
                                action: contextMenu.product.is_active ? 'hide' : 'show',
                            });
                            setContextMenu(null);
                        }}
                    >
                        {contextMenu.product.is_active ? 'Hide' : 'Make visible'}
                    </button>
                    <button
                        type="button"
                        className="context-menu-item context-danger"
                        onClick={() => {
                            if (confirm(`Delete "${contextMenu.product.name}"?`)) {
                                router.delete(`/products/${contextMenu.product.id}`);
                                setContextMenu(null);
                            }
                        }}
                    >
                        Delete
                    </button>
                </div>
            )}

            {/* Pagination Controls */}
            <div className="pagination-bar catalog-pagination">
                <p>
                    {products.total} products · Page {products.current_page} of {products.last_page}
                </p>
                <label className="page-size-control">
                    Rows per page
                    <select
                        className="field-input"
                        value={customSizeSelected || !pageSizeOptions.includes(perPage) ? 'custom' : perPage}
                        onChange={(e) => {
                            if (e.target.value === 'custom') {
                                setCustomSizeSelected(true);
                                return;
                            }
                            setCustomSizeSelected(false);
                            setPerPage(e.target.value);
                        }}
                    >
                        {pageSizeOptions.map((opt) => (
                            <option key={opt} value={opt}>
                                {opt === 'custom' ? 'Custom…' : opt}
                            </option>
                        ))}
                    </select>
                </label>
                {customSizeSelected && (
                    <input
                        type="number"
                        min="1"
                        max="100"
                        className="field-input custom-page-size"
                        value={customPageSize}
                        onChange={(e) => setCustomPageSize(e.target.value)}
                        onBlur={() => {
                            const val = Math.min(100, Math.max(1, parseInt(customPageSize, 10) || 10));
                            setPerPage(String(val));
                            setCustomPageSize(String(val));
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                const val = Math.min(100, Math.max(1, parseInt(customPageSize, 10) || 10));
                                setPerPage(String(val));
                                setCustomPageSize(String(val));
                            }
                        }}
                    />
                )}
                <div className="pagination-actions">
                    {products.links.map((link, idx) => (
                        <button
                            key={idx}
                            type="button"
                            disabled={!link.url || link.active}
                            onClick={() => link.url && router.visit(link.url, { preserveScroll: true, preserveState: true })}
                            className={`button-subtle ${link.active ? 'button-primary' : ''}`}
                            dangerouslySetInnerHTML={{ __html: link.label }}
                        />
                    ))}
                </div>
            </div>

            {/* Keyboard Shortcuts Modal */}
            {showHelp && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(0,0,0,0.4)',
                        display: 'grid',
                        placeItems: 'center',
                        zIndex: 200,
                    }}
                    onClick={() => setShowHelp(false)}
                >
                    <div
                        style={{
                            background: '#fff',
                            borderRadius: 12,
                            padding: 24,
                            maxWidth: 480,
                            width: '90%',
                            boxShadow: '0 20px 40px rgba(0,0,0,0.15)',
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>⌨️ Raccourcis Clavier</h3>
                            <button type="button" className="button-subtle" onClick={() => setShowHelp(false)}>✕</button>
                        </div>
                        <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}>
                            <tbody>
                                <tr style={{ borderBottom: '1px solid #f0f0ed' }}>
                                    <td style={{ padding: '8px 0' }}><kbd style={{ padding: '2px 6px', background: '#f2f2ef', borderRadius: 4, border: '1px solid #d4d6cf' }}>/</kbd></td>
                                    <td>Placer le curseur dans la barre de recherche</td>
                                </tr>
                                <tr style={{ borderBottom: '1px solid #f0f0ed' }}>
                                    <td style={{ padding: '8px 0' }}><kbd style={{ padding: '2px 6px', background: '#f2f2ef', borderRadius: 4, border: '1px solid #d4d6cf' }}>j</kbd> / <kbd style={{ padding: '2px 6px', background: '#f2f2ef', borderRadius: 4, border: '1px solid #d4d6cf' }}>↓</kbd></td>
                                    <td>Ligne suivante</td>
                                </tr>
                                <tr style={{ borderBottom: '1px solid #f0f0ed' }}>
                                    <td style={{ padding: '8px 0' }}><kbd style={{ padding: '2px 6px', background: '#f2f2ef', borderRadius: 4, border: '1px solid #d4d6cf' }}>k</kbd> / <kbd style={{ padding: '2px 6px', background: '#f2f2ef', borderRadius: 4, border: '1px solid #d4d6cf' }}>↑</kbd></td>
                                    <td>Ligne précédente</td>
                                </tr>
                                <tr style={{ borderBottom: '1px solid #f0f0ed' }}>
                                    <td style={{ padding: '8px 0' }}><kbd style={{ padding: '2px 6px', background: '#f2f2ef', borderRadius: 4, border: '1px solid #d4d6cf' }}>Espace</kbd></td>
                                    <td>Sélectionner / Désélectionner le produit actif</td>
                                </tr>
                                <tr style={{ borderBottom: '1px solid #f0f0ed' }}>
                                    <td style={{ padding: '8px 0' }}><kbd style={{ padding: '2px 6px', background: '#f2f2ef', borderRadius: 4, border: '1px solid #d4d6cf' }}>a</kbd></td>
                                    <td>Sélectionner / Désélectionner tous les produits</td>
                                </tr>
                                <tr style={{ borderBottom: '1px solid #f0f0ed' }}>
                                    <td style={{ padding: '8px 0' }}><kbd style={{ padding: '2px 6px', background: '#f2f2ef', borderRadius: 4, border: '1px solid #d4d6cf' }}>h</kbd></td>
                                    <td>Masquer / Rendre visible le produit actif</td>
                                </tr>
                                <tr style={{ borderBottom: '1px solid #f0f0ed' }}>
                                    <td style={{ padding: '8px 0' }}><kbd style={{ padding: '2px 6px', background: '#f2f2ef', borderRadius: 4, border: '1px solid #d4d6cf' }}>Esc</kbd></td>
                                    <td>Fermer les menus / Déselectionner</td>
                                </tr>
                                <tr>
                                    <td style={{ padding: '8px 0' }}><kbd style={{ padding: '2px 6px', background: '#f2f2ef', borderRadius: 4, border: '1px solid #d4d6cf' }}>?</kbd></td>
                                    <td>Afficher cette aide</td>
                                </tr>
                            </tbody>
                        </table>
                        <div style={{ textAlign: 'right', marginTop: 18 }}>
                            <button type="button" className="button-primary" onClick={() => setShowHelp(false)}>Compris</button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}

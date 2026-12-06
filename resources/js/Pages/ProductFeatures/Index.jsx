import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';

const types = [
    ['text', 'Text'],
    ['number', 'Number'],
    ['date', 'Date'],
    ['boolean', 'Yes / no'],
    ['select', 'Single choice'],
    ['multiselect', 'Multiple choice'],
];

export default function Index({ features }) {
    const form = useForm({ name: '', type: 'text', options: '' });
    const [editing, setEditing] = useState(null);
    const [editErrors, setEditErrors] = useState({});

    const createFeature = (event) => {
        event.preventDefault();
        form.transform((data) => ({
            ...data,
            options: ['select', 'multiselect'].includes(data.type)
                ? data.options.split('\n').map((option) => option.trim()).filter(Boolean)
                : null,
        })).post('/product-features', {
            onSuccess: () => form.reset('name', 'options'),
        });
    };

    const updateFeature = (event, feature) => {
        event.preventDefault();
        const options = ['select', 'multiselect'].includes(feature.type)
            ? editing.options.split('\n').map((option) => option.trim()).filter(Boolean)
            : null;
        router.put(`/product-features/${feature.id}`, { name: editing.name, options }, {
            onSuccess: () => {
                setEditing(null);
                setEditErrors({});
            },
            onError: setEditErrors,
        });
    };

    return (
        <AppLayout>
            <Head title="Product attributes" />
            <div className="page-heading">
                <div>
                    <p className="page-eyebrow">Catalogue settings</p>
                    <h1 className="page-title">Product attributes</h1>
                    <p className="page-description">
                        Define reusable fields that appear in product forms, filters, and exports.
                    </p>
                </div>
                <Link href="/products" className="button-secondary">Back to products</Link>
            </div>

            <form onSubmit={createFeature} className="form-panel form-fields feature-create-form">
                <h2 className="section-title">Add an attribute</h2>
                <div className="feature-create-grid">
                    <div className="form-field">
                        <label htmlFor="feature-name">Name</label>
                        <input id="feature-name" className="field-input" value={form.data.name}
                            onChange={(event) => form.setData('name', event.target.value)} required />
                        {form.errors.name && <p className="form-error">{form.errors.name}</p>}
                    </div>
                    <div className="form-field">
                        <label htmlFor="feature-type">Type</label>
                        <select id="feature-type" className="field-input" value={form.data.type}
                            onChange={(event) => form.setData('type', event.target.value)}>
                            {types.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </div>
                </div>
                {['select', 'multiselect'].includes(form.data.type) && (
                    <div className="form-field">
                        <label htmlFor="feature-options">Choices (one per line)</label>
                        <textarea id="feature-options" className="field-input field-textarea"
                            value={form.data.options}
                            onChange={(event) => form.setData('options', event.target.value)}
                            required />
                        {form.errors.options && <p className="form-error">{form.errors.options}</p>}
                    </div>
                )}
                <div><button className="button-primary" disabled={form.processing}>Add attribute</button></div>
            </form>

            <div className="data-panel">
                <table className="data-table">
                    <thead><tr><th>Name</th><th>Type</th><th>Values entered</th><th className="cell-actions">Actions</th></tr></thead>
                    <tbody>
                        {features.length === 0 && (
                            <tr><td colSpan={4} className="empty-state">No custom attributes yet.</td></tr>
                        )}
                        {features.map((feature) => (
                            <tr key={feature.id}>
                                <td className="cell-primary">
                                    {editing?.id === feature.id ? (
                                        <>
                                            <input className="field-input" value={editing.name}
                                                onChange={(event) => setEditing({ ...editing, name: event.target.value })} />
                                            {editErrors.name && <p className="form-error">{editErrors.name}</p>}
                                        </>
                                    ) : feature.name}
                                </td>
                                <td>
                                    {types.find(([value]) => value === feature.type)?.[1] ?? feature.type}
                                    {editing?.id === feature.id && ['select', 'multiselect'].includes(feature.type) && (
                                        <textarea className="field-input field-textarea feature-edit-options"
                                            value={editing.options}
                                            onChange={(event) => setEditing({ ...editing, options: event.target.value })} />
                                    )}
                                    {editing?.id === feature.id && editErrors.options && (
                                        <p className="form-error">{editErrors.options}</p>
                                    )}
                                </td>
                                <td>{feature.values_count}</td>
                                <td className="cell-actions">
                                    {editing?.id === feature.id ? (
                                        <div className="table-actions">
                                            <button type="button" className="button-subtle" onClick={(event) => updateFeature(event, feature)}>Save</button>
                                            <button type="button" className="button-subtle" onClick={() => setEditing(null)}>Cancel</button>
                                        </div>
                                    ) : (
                                        <div className="table-actions">
                                            <button type="button" className="button-subtle" onClick={() => setEditing({
                                                id: feature.id,
                                                name: feature.name,
                                                options: (feature.options ?? []).join('\n'),
                                            })}>Edit</button>
                                            <button type="button" className="button-danger" onClick={() => {
                                                if (confirm(`Delete "${feature.name}" and all its product values?`)) {
                                                    router.delete(`/product-features/${feature.id}`);
                                                }
                                            }}>Delete</button>
                                        </div>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </AppLayout>
    );
}

import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';

export default function Index({ families }) {
    const createForm = useForm({ name: '' });
    const [editingId, setEditingId] = useState(null);
    const [editName, setEditName] = useState('');

    const submitCreate = (e) => {
        e.preventDefault();
        createForm.post('/families', {
            onSuccess: () => createForm.reset('name'),
        });
    };

    const startEdit = (family) => {
        setEditingId(family.id);
        setEditName(family.name);
    };

    const cancelEdit = () => {
        setEditingId(null);
        setEditName('');
    };

    const submitEdit = (e, family) => {
        e.preventDefault();
        router.put(
            `/families/${family.id}`,
            { name: editName },
            {
                onSuccess: () => cancelEdit(),
            },
        );
    };

    const deleteFamily = (family) => {
        if (!confirm(`Delete family "${family.name}"?`)) return;
        router.delete(`/families/${family.id}`);
    };

    return (
        <AppLayout title="Manage families">
            <Head title="Families" />

            <div className="page-heading">
                <div>
                    <p className="page-eyebrow">Catalogue</p>
                    <h1 className="page-title">Families</h1>
                    <p className="page-description">Organize products into clear, manageable groups.</p>
                </div>
            </div>

            <form onSubmit={submitCreate} className="data-panel inline-form-panel">
                <div className="inline-form">
                    <div className="form-input-wrap">
                        <input
                            type="text"
                            value={createForm.data.name}
                            onChange={(e) => createForm.setData('name', e.target.value)}
                            placeholder="New family name"
                            aria-label="New family name"
                            className="field-input"
                            required
                        />
                        {createForm.errors.name && (
                            <p className="form-error">{createForm.errors.name}</p>
                        )}
                    </div>
                    <button
                        type="submit"
                        disabled={createForm.processing}
                        className="button-primary"
                    >
                        <span aria-hidden="true">+</span> Add family
                    </button>
                </div>
            </form>

            <div className="data-panel">
                <table className="data-table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Products</th>
                            <th className="cell-actions">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {families.length === 0 && (
                            <tr>
                                <td colSpan={3} className="empty-state">
                                    No families yet. Add one above to organize your products.
                                </td>
                            </tr>
                        )}
                        {families.map((family) => (
                            <tr key={family.id}>
                                <td className="cell-primary">
                                    {editingId === family.id ? (
                                        <form
                                            onSubmit={(e) => submitEdit(e, family)}
                                            className="inline-form"
                                        >
                                            <input
                                                type="text"
                                                value={editName}
                                                onChange={(e) => setEditName(e.target.value)}
                                                className="field-input"
                                                autoFocus
                                                required
                                            />
                                            <div className="table-actions">
                                                <button
                                                    type="submit"
                                                    className="button-primary"
                                                >
                                                    Save
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={cancelEdit}
                                                    className="button-secondary"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </form>
                                    ) : (
                                        <span>{family.name}</span>
                                    )}
                                </td>
                                <td>
                                    <span className="family-count">{family.products_count}</span>
                                </td>
                                <td className="cell-actions">
                                    {editingId !== family.id && (
                                        <div className="table-actions">
                                            <button
                                                type="button"
                                                onClick={() => startEdit(family)}
                                                className="button-subtle"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => deleteFamily(family)}
                                                className="button-danger"
                                            >
                                                Delete
                                            </button>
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

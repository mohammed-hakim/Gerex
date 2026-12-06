import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import FeatureInputs from './FeatureInputs';

export default function Create({ families, features }) {
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        image_link: '',
        price: '',
        is_active: true,
        family_id: families[0]?.id ?? '',
        features: {},
    });

    const submit = (e) => {
        e.preventDefault();
        post('/products');
    };

    return (
        <AppLayout title="Create product">
            <Head title="Create product" />

            <div className="page-heading">
                <div>
                    <p className="page-eyebrow">Catalogue / Products</p>
                    <h1 className="page-title">Add a product</h1>
                    <p className="page-description">Add product details and choose a family.</p>
                </div>
            </div>

            <form onSubmit={submit} className="form-panel form-fields">
                <Field label="Name" error={errors.name}>
                    <input
                        type="text"
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                        className="field-input"
                        required
                    />
                </Field>

                <Field label="Image link" error={errors.image_link}>
                    <input
                        type="url"
                        value={data.image_link}
                        onChange={(e) => setData('image_link', e.target.value)}
                        placeholder="https://..."
                        className="field-input"
                    />
                </Field>

                <Field label="Price" error={errors.price}>
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={data.price}
                        onChange={(e) => setData('price', e.target.value)}
                        className="field-input"
                    />
                </Field>

                <Field label="Family" error={errors.family_id}>
                    <select
                        value={data.family_id}
                        onChange={(e) => setData('family_id', e.target.value)}
                        className="field-input"
                        required
                    >
                        <option value="" disabled>
                            Select a family
                        </option>
                        {families.map((family) => (
                            <option key={family.id} value={family.id}>
                                {family.name}
                            </option>
                        ))}
                    </select>
                    {families.length === 0 && (
                        <p className="form-error">
                            No families yet.{' '}
                            <Link href="/families" className="underline">
                                Create one first
                            </Link>
                            .
                        </p>
                    )}
                </Field>

                <Field label="Visibility" error={errors.is_active}>
                    <select
                        value={data.is_active ? '1' : '0'}
                        onChange={(e) => setData('is_active', e.target.value)}
                        className="field-input"
                    >
                        <option value="1">Visible</option>
                        <option value="0">Hidden</option>
                    </select>
                </Field>

                <FeatureInputs
                    features={features}
                    values={data.features}
                    setValues={(values) => setData('features', values)}
                    errors={errors}
                />

                <div className="form-actions">
                    <button
                        type="submit"
                        disabled={processing || families.length === 0}
                        className="button-primary"
                    >
                        Create
                    </button>
                    <Link href="/products" className="button-secondary">
                        Cancel
                    </Link>
                </div>
            </form>
        </AppLayout>
    );
}

function Field({ label, error, children }) {
    return (
        <div className="form-field">
            <label>
                {label}
                {children}
            </label>
            {error && <p className="form-error">{error}</p>}
        </div>
    );
}

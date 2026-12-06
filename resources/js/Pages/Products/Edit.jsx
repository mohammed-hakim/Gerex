import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import FeatureInputs from './FeatureInputs';

export default function Edit({ product, families, features }) {
    const { data, setData, put, processing, errors } = useForm({
        name: product.name ?? '',
        image_link: product.image_link ?? '',
        price: product.price ?? '',
        is_active: product.is_active,
        family_id: product.family_id ?? '',
        features: Object.fromEntries((product.feature_values ?? []).map((value) => [
            value.product_feature_id,
            value.value_json ?? value.value_text ?? value.value_number ?? value.value_date ?? value.value_boolean ?? '',
        ])),
    });

    const submit = (e) => {
        e.preventDefault();
        put(`/products/${product.id}`);
    };

    return (
        <AppLayout title="Edit product">
            <Head title="Edit product" />

            <div className="page-heading">
                <div>
                    <p className="page-eyebrow">Catalogue / Products</p>
                    <h1 className="page-title">Edit product</h1>
                    <p className="page-description">Update product details and family assignment.</p>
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
                        {families.map((family) => (
                            <option key={family.id} value={family.id}>
                                {family.name}
                            </option>
                        ))}
                    </select>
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
                        disabled={processing}
                        className="button-primary"
                    >
                        Save changes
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

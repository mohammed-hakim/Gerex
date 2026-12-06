export default function FeatureInputs({ features, values, setValues, errors }) {
    const update = (id, value) => setValues({ ...values, [id]: value });

    return features.map((feature) => {
        const value = values?.[feature.id] ?? '';

        if (feature.type === 'boolean') {
            return (
                <div className="form-field" key={feature.id}>
                    <label htmlFor={`feature-${feature.id}`}>{feature.name}</label>
                    <select
                        id={`feature-${feature.id}`}
                        className="field-input"
                        value={value === true ? '1' : value === false ? '0' : value}
                        onChange={(event) => update(feature.id, event.target.value)}
                    >
                        <option value="">Not set</option>
                        <option value="1">Yes</option>
                        <option value="0">No</option>
                    </select>
                    {errors?.[`features.${feature.id}`] && (
                        <p className="form-error">{errors[`features.${feature.id}`]}</p>
                    )}
                </div>
            );
        }

        if (feature.type === 'select') {
            return (
                <div className="form-field" key={feature.id}>
                    <label htmlFor={`feature-${feature.id}`}>{feature.name}</label>
                    <select
                        id={`feature-${feature.id}`}
                        className="field-input"
                        value={value}
                        onChange={(event) => update(feature.id, event.target.value)}
                    >
                        <option value="">Not set</option>
                        {(feature.options ?? []).map((option) => (
                            <option key={option} value={option}>{option}</option>
                        ))}
                    </select>
                    {errors?.[`features.${feature.id}`] && (
                        <p className="form-error">{errors[`features.${feature.id}`]}</p>
                    )}
                </div>
            );
        }

        if (feature.type === 'multiselect') {
            const selected = Array.isArray(value) ? value : [];
            return (
                <fieldset className="form-field feature-options" key={feature.id}>
                    <legend>{feature.name}</legend>
                    {(feature.options ?? []).map((option) => (
                        <label className="feature-option" key={option}>
                            <input
                                type="checkbox"
                                checked={selected.includes(option)}
                                onChange={(event) => update(
                                    feature.id,
                                    event.target.checked
                                        ? [...selected, option]
                                        : selected.filter((item) => item !== option),
                                )}
                            />
                            {option}
                        </label>
                    ))}
                    {errors?.[`features.${feature.id}`] && (
                        <p className="form-error">{errors[`features.${feature.id}`]}</p>
                    )}
                </fieldset>
            );
        }

        const inputType = {
            number: 'number',
            date: 'date',
        }[feature.type] ?? 'text';

        return (
            <div className="form-field" key={feature.id}>
                <label htmlFor={`feature-${feature.id}`}>{feature.name}</label>
                <input
                    id={`feature-${feature.id}`}
                    type={inputType}
                    step={feature.type === 'number' ? 'any' : undefined}
                    value={value}
                    onChange={(event) => update(feature.id, event.target.value)}
                    className="field-input"
                />
                {errors?.[`features.${feature.id}`] && (
                    <p className="form-error">{errors[`features.${feature.id}`]}</p>
                )}
            </div>
        );
    });
}

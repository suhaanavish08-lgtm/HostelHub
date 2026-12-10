// Labelled form inputs that also show a validation error underneath.

// Text / number / date / password input
export function Input({ label, error, id, ...props }) {
  const inputId = id || props.name                            // link the <label> to the <input>
  return (
    <div>
      {label && <label htmlFor={inputId} className="label">{label}</label>}
      <input id={inputId} className={`input ${error ? 'border-rose-400' : ''}`} {...props} />
      {error && <p className="mt-1 text-xs text-rose-700">{error}</p>}
    </div>
  )
}

// Dropdown. options = [{ value, label }] or ['a', 'b']
export function Select({ label, error, id, options = [], placeholder, ...props }) {
  const selectId = id || props.name
  return (
    <div>
      {label && <label htmlFor={selectId} className="label">{label}</label>}
      <select id={selectId} className={`input ${error ? 'border-rose-400' : ''}`} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const value = typeof o === 'string' ? o : o.value   // support plain strings
          const text = typeof o === 'string' ? o : o.label
          return <option key={value} value={value}>{text}</option>
        })}
      </select>
      {error && <p className="mt-1 text-xs text-rose-700">{error}</p>}
    </div>
  )
}

// Multi-line text
export function Textarea({ label, error, id, ...props }) {
  const areaId = id || props.name
  return (
    <div>
      {label && <label htmlFor={areaId} className="label">{label}</label>}
      <textarea id={areaId} rows={4} className={`input resize-y ${error ? 'border-rose-400' : ''}`} {...props} />
      {error && <p className="mt-1 text-xs text-rose-700">{error}</p>}
    </div>
  )
}

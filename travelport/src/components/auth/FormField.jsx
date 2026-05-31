export default function FormField({
  id,
  name,
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  placeholder,
  autoComplete,
  error,
  helper,
  disabled = false,
  rightAdornment,
  maxLength
}) {
  return (
    <div>
      <label htmlFor={id || name} className="mb-2 block text-sm font-semibold text-slate-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={id || name}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          maxLength={maxLength}
          className={`w-full rounded-2xl border px-4 py-3 text-sm text-slate-900 outline-none transition ${
            error
              ? 'border-red-300 bg-red-50/60 focus:ring-4 focus:ring-red-100'
              : 'border-slate-200 bg-slate-50/80 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100'
          } ${rightAdornment ? 'pr-12' : ''} ${disabled ? 'cursor-not-allowed opacity-70' : ''}`}
        />
        {rightAdornment ? <div className="absolute inset-y-0 right-0 flex items-center pr-4">{rightAdornment}</div> : null}
      </div>
      {error ? <p className="mt-2 text-xs font-medium text-red-600">{error}</p> : null}
      {!error && helper ? <p className="mt-2 text-xs text-slate-500">{helper}</p> : null}
    </div>
  );
}

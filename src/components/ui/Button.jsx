// One button component with a few colour styles, used everywhere.
import { Loader2 } from 'lucide-react'                       // spinner icon shown while loading

const STYLES = {                                              // colours for each variant
  primary: 'bg-brand-500 text-white hover:bg-brand-600',
  dark: 'bg-stone-900 text-white hover:bg-stone-700',
  secondary: 'bg-stone-100 text-stone-900 border border-stone-200 hover:bg-stone-200',
  danger: 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100',
  ghost: 'text-stone-700 hover:bg-stone-100 hover:text-stone-900',
}

const SIZES = { sm: 'px-3 py-1.5 text-xs', md: 'px-4 py-2.5 text-sm', lg: 'px-6 py-3 text-base' } // padding per size

export default function Button({ variant = 'primary', size = 'md', loading = false, icon: Icon, children, className = '', ...props }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold
        disabled:cursor-not-allowed disabled:opacity-50 ${STYLES[variant]} ${SIZES[size]} ${className}`}
      disabled={loading || props.disabled}                    // can't click while loading
      {...props}                                              // onClick, type, etc.
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : Icon && <Icon size={16} />}
      {children}
    </button>
  )
}

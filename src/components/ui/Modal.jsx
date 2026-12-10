// Pop-up dialogs: a general Modal and a ready-made "Are you sure?" dialog.
import { useEffect } from 'react'
import { X, AlertTriangle } from 'lucide-react'                // icons
import Button from './Button'

export function Modal({ open, onClose, title, children, wide = false }) {
  useEffect(() => {                                            // close with the Escape key
    const onKey = (e) => e.key === 'Escape' && onClose()
    if (open) window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null                                       // closed → draw nothing

  return (
    // Dark backdrop – clicking it closes the dialog
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`panel max-h-[90vh] w-full overflow-y-auto rounded-2xl p-6 ${wide ? 'max-w-2xl' : 'max-w-md'}`}
        onClick={(e) => e.stopPropagation()}                   // clicks inside don't close it
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="text-stone-600 hover:text-stone-900"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

// Confirmation dialog used before anything destructive or important.
export function ConfirmDialog({ open, onClose, onConfirm, title = 'Are you sure?', message, confirmText = 'Confirm', danger = false, loading = false, children }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="flex gap-3">
        <AlertTriangle className={danger ? 'shrink-0 text-rose-700' : 'shrink-0 text-amber-700'} size={22} />
        <p className="text-sm text-stone-700">{message}</p>
      </div>
      {children}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmText}</Button>
      </div>
    </Modal>
  )
}

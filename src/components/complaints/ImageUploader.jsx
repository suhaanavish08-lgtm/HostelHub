// Pick complaint photos: checks type & size, shows previews, lets you remove them.
// The parent keeps the list:  <ImageUploader files={files} onChange={setFiles} />
import { useEffect, useMemo, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { IMAGE_RULES } from '../../utils/constants'
import { formatBytes } from '../../utils/format'

export default function ImageUploader({ files, onChange }) {
  const inputRef = useRef(null)                                // hidden <input type="file">
  const [errors, setErrors] = useState([])                     // messages for rejected files
  const [dragging, setDragging] = useState(false)              // highlight while dragging files over

  // Make a temporary preview URL for each picked file.
  const previews = useMemo(() => files.map((f) => ({ file: f, url: URL.createObjectURL(f) })), [files])
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]) // free memory

  const addFiles = (picked) => {
    const accepted = []                                        // files that pass the checks
    const problems = []                                        // reasons for rejected ones
    for (const file of picked) {
      if (!IMAGE_RULES.types.includes(file.type)) problems.push(`${file.name}: only JPG, PNG or WebP allowed`)
      else if (file.size > IMAGE_RULES.maxBytes) problems.push(`${file.name}: larger than 5 MB (${formatBytes(file.size)})`)
      else if (files.length + accepted.length >= IMAGE_RULES.maxFiles) problems.push(`${file.name}: maximum ${IMAGE_RULES.maxFiles} photos`)
      else accepted.push(file)
    }
    setErrors(problems)
    if (accepted.length) onChange([...files, ...accepted])     // add to the parent's list
  }

  const removeFile = (index) => onChange(files.filter((_, i) => i !== index)) // remove one photo

  return (
    <div>
      <p className="label">Photographs (optional, up to {IMAGE_RULES.maxFiles})</p>

      {/* Drop zone – click or drag photos here */}
      <button
        type="button"
        onClick={() => inputRef.current.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles([...e.dataTransfer.files]) }}
        className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-sm transition
          ${dragging ? 'border-brand-500 bg-brand-50' : 'border-stone-200 hover:border-brand-500'}`}
      >
        <ImagePlus className="text-brand-700" />
        <span className="text-stone-700">Click or drag photos here</span>
        <span className="text-xs text-stone-500">JPG, PNG or WebP · max 5 MB each</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_RULES.types.join(',')}
        multiple
        hidden
        onChange={(e) => { addFiles([...e.target.files]); e.target.value = '' }} // reset so the same file can be re-picked
      />

      {/* Rejected files */}
      {errors.map((msg) => <p key={msg} className="mt-2 text-xs text-rose-700">{msg}</p>)}

      {/* Previews */}
      {previews.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">
          {previews.map((p, i) => (
            <div key={p.url} className="group relative aspect-square overflow-hidden rounded-xl border border-stone-200">
              <img src={p.url} alt={p.file.name} className="h-full w-full object-cover" />
              <button type="button" onClick={() => removeFile(i)} aria-label={`Remove ${p.file.name}`}
                className="absolute right-1 top-1 rounded-full bg-stone-900/40 p-1 text-stone-900 hover:bg-rose-500">
                <X size={14} />
              </button>
              <span className="absolute inset-x-0 bottom-0 bg-stone-900/40 px-1 py-0.5 text-[10px] text-stone-800">{formatBytes(p.file.size)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

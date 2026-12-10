// Dialog to add a new room (admin) or edit an existing one (admin/warden).
import { useEffect, useState } from 'react'
import { Modal } from '../ui/Modal'
import { Input, Select } from '../ui/FormFields'
import Button from '../ui/Button'
import { useToast } from '../../contexts/ToastContext'
import { createRoom, updateRoom } from '../../services/hostelService'
import { ROOM_TYPES } from '../../utils/constants'
import { friendlyError } from '../../utils/errors'

const BLANK = { hostel_id: '', room_number: '', floor: '0', room_type: 'double', capacity: '2', facilities: 'Study Table, Wardrobe', status: 'available' }

export default function RoomForm({ open, room, hostels, defaultHostelId = '', onClose, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState(BLANK)                       // form values (as text)
  const [busy, setBusy] = useState(false)

  useEffect(() => {                                             // fill the form when the dialog opens
    if (!open) return
    setForm(room
      ? { ...room, floor: String(room.floor), capacity: String(room.capacity), facilities: room.facilities.join(', ') }
      : { ...BLANK, hostel_id: defaultHostelId })
  }, [open, room, defaultHostelId])

  const change = (e) => {
    const next = { ...form, [e.target.name]: e.target.value }
    if (e.target.name === 'room_type') {                        // picking a type suggests its bed count
      next.capacity = String(ROOM_TYPES.find((t) => t.value === e.target.value).capacity)
    }
    setForm(next)
  }

  const save = async (e) => {
    e.preventDefault()
    if (!form.room_number.trim() || !form.hostel_id) return toast.error('Hostel and room number are required')
    const values = {                                            // convert text back to proper types
      room_number: form.room_number.trim().toUpperCase(),
      floor: Number(form.floor),
      room_type: form.room_type,
      capacity: Number(form.capacity),
      facilities: form.facilities.split(',').map((f) => f.trim()).filter(Boolean), // "a, b" → ['a','b']
      status: form.status,
    }
    setBusy(true)
    try {
      if (room) await updateRoom(room.id, values)                // edit
      else await createRoom({ ...values, hostel_id: form.hostel_id }) // add
      toast.success(room ? 'Room updated' : 'Room added')
      onSaved()
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={room ? `Edit room ${room.room_number}` : 'Add room'}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        {!room && (
          <div className="sm:col-span-2">
            <Select label="Hostel" name="hostel_id" value={form.hostel_id} onChange={change} placeholder="Select hostel"
              options={hostels.map((h) => ({ value: h.id, label: h.name }))} />
          </div>
        )}
        <Input label="Room number" name="room_number" value={form.room_number} onChange={change} placeholder="ABH-305" />
        <Input label="Floor" name="floor" type="number" min="0" value={form.floor} onChange={change} />
        <Select label="Room type" name="room_type" value={form.room_type} onChange={change} options={ROOM_TYPES} />
        <Input label="Capacity (beds)" name="capacity" type="number" min="1" max="8" value={form.capacity} onChange={change} />
        <div className="sm:col-span-2">
          <Input label="Facilities (comma separated)" name="facilities" value={form.facilities} onChange={change} />
        </div>
        <Select label="Status" name="status" value={form.status} onChange={change}
          options={[{ value: 'available', label: 'Available' }, { value: 'maintenance', label: 'Under maintenance' }]} />
        {room && <p className="self-end text-xs text-stone-500">{room.occupied} student(s) live here – capacity can't go lower.</p>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>{room ? 'Save changes' : 'Add room'}</Button>
        </div>
      </form>
    </Modal>
  )
}

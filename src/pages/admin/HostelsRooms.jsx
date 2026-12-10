// Admin: create / edit / delete hostel buildings and their rooms.
import { useState } from 'react'
import { Building2, Plus, Pencil, Trash2, BedDouble } from 'lucide-react'
import { PageHeader, Card } from '../../components/ui/Card'
import { Badge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui/Feedback'
import { DataTable, SearchBox } from '../../components/ui/DataTable'
import { Input, Select, Textarea } from '../../components/ui/FormFields'
import { Modal, ConfirmDialog } from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import RoomForm from '../../components/rooms/RoomForm'
import { useToast } from '../../contexts/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useTable } from '../../hooks/useTable'
import { listHostels, createHostel, updateHostel, deleteHostel, listRooms, deleteRoom, getHostelStats } from '../../services/hostelService'
import { HOSTEL_TYPES } from '../../utils/constants'
import { titleCase } from '../../utils/format'
import { friendlyError } from '../../utils/errors'

const BLANK_HOSTEL = { name: '', code: '', hostel_type: 'boys', address: '', description: '', total_floors: '3', facilities: 'Wi-Fi, Mess, Laundry' }

export default function HostelsRooms() {
  const toast = useToast()
  const [selected, setSelected] = useState('')                 // hostel whose rooms are listed
  const [hostelForm, setHostelForm] = useState(null)           // null = closed, {} = new, {...} = edit
  const [roomDialog, setRoomDialog] = useState(null)           // { room } for edit, { room: null } for new
  const [confirm, setConfirm] = useState(null)                 // { type: 'hostel' | 'room', item }
  const [busy, setBusy] = useState(false)

  const { data, loading, error, reload } = useFetch(async () => {
    const [hostels, stats, rooms] = await Promise.all([listHostels(), getHostelStats(), listRooms()])
    return { hostels, stats, rooms }
  }, [])

  const hostelId = selected || data?.hostels[0]?.id || ''      // default: first hostel
  const rooms = (data?.rooms || []).filter((r) => r.hostel_id === hostelId)
  const table = useTable(rooms, { searchKeys: (r) => [r.room_number, r.room_type], initialSort: 'room_number', initialDir: 'asc' })
  const statFor = (id) => data?.stats.find((s) => s.hostel_id === id)

  const saveHostel = async (e) => {
    e.preventDefault()
    const f = hostelForm
    if (!f.name.trim() || !f.code.trim()) return toast.error('Name and code are required')
    const values = {
      name: f.name.trim(),
      code: f.code.trim().toUpperCase(),
      hostel_type: f.hostel_type,
      address: f.address,
      description: f.description,
      total_floors: Number(f.total_floors),
      facilities: String(f.facilities).split(',').map((x) => x.trim()).filter(Boolean),
    }
    setBusy(true)
    try {
      if (f.id) await updateHostel(f.id, values)
      else await createHostel(values)
      toast.success(f.id ? 'Hostel updated' : 'Hostel created – now add its rooms')
      setHostelForm(null)
      reload(true)
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  const doDelete = async () => {
    setBusy(true)
    try {
      if (confirm.type === 'hostel') { await deleteHostel(confirm.item.id); setSelected('') }
      else await deleteRoom(confirm.item.id)
      toast.success('Deleted')
      setConfirm(null)
      reload(true)
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  const columns = [
    { key: 'room_number', label: 'Room', sortable: true, render: (r) => <span className="font-medium text-stone-900">{r.room_number}</span> },
    { key: 'floor', label: 'Floor', sortable: true },
    { key: 'room_type', label: 'Type', sortable: true, render: (r) => titleCase(r.room_type) },
    { key: 'occupied', label: 'Occupancy', sortable: true, render: (r) => `${r.occupied} / ${r.capacity}` },
    { key: 'status', label: 'Status', render: (r) => <Badge status={r.status === 'available' && r.occupied >= r.capacity ? 'full' : r.status} /> },
    { key: 'id', label: '', render: (r) => (
      <div className="flex justify-end gap-1">
        <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setRoomDialog({ room: r })}>Edit</Button>
        <Button size="sm" variant="ghost" icon={Trash2} disabled={r.occupied > 0} onClick={() => setConfirm({ type: 'room', item: r })} aria-label="Delete room" />
      </div>) },
  ]

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      <PageHeader title="Hostels & rooms" subtitle="Create buildings and rooms. Occupancy updates live from allocations.">
        <Button icon={Plus} onClick={() => setHostelForm({ ...BLANK_HOSTEL })}>Add hostel</Button>
      </PageHeader>

      {/* Hostel cards */}
      {loading ? <SkeletonRows rows={2} /> : data.hostels.length === 0 ? (
        <EmptyState icon={Building2} title="No hostels yet" action={<Button onClick={() => setHostelForm({ ...BLANK_HOSTEL })}>Add the first hostel</Button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.hostels.map((h) => {
            const s = statFor(h.id)
            const active = h.id === hostelId
            return (
              <div key={h.id} onClick={() => setSelected(h.id)} role="button" tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setSelected(h.id)}
                className={`card cursor-pointer p-5 transition ${active ? 'border-brand-500 ring-1 ring-brand-200' : 'hover:border-stone-300'}`}>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-stone-900">{h.name}</p>
                    <p className="text-xs text-stone-600">{h.code} · {titleCase(h.hostel_type)} · {h.total_floors} floors</p>
                  </div>
                  <div className="flex gap-1">
                    <button aria-label="Edit hostel" onClick={(e) => { e.stopPropagation(); setHostelForm({ ...h, total_floors: String(h.total_floors), facilities: h.facilities.join(', ') }) }}
                      className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 hover:text-stone-900"><Pencil size={15} /></button>
                    <button aria-label="Delete hostel" onClick={(e) => { e.stopPropagation(); setConfirm({ type: 'hostel', item: h }) }}
                      className="rounded-lg p-1.5 text-stone-600 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={15} /></button>
                  </div>
                </div>
                <p className="mt-4 text-sm text-stone-700">{s?.rooms || 0} rooms · {s?.occupied || 0}/{s?.beds || 0} beds filled</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-100">
                  <div className="h-full rounded-full bg-brand-500" style={{ width: `${s?.beds ? (s.occupied / s.beds) * 100 : 0}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Rooms of the selected hostel */}
      {hostelId && (
        <Card className="mt-6" title={`Rooms – ${data?.hostels.find((h) => h.id === hostelId)?.name || ''}`}
          action={<Button size="sm" icon={Plus} onClick={() => setRoomDialog({ room: null })}>Add room</Button>}>
          <div className="mb-4 max-w-sm"><SearchBox value={table.search} onChange={table.setSearch} placeholder="Room number…" /></div>
          {loading ? <SkeletonRows /> : <DataTable table={table} columns={columns} empty={<EmptyState icon={BedDouble} title="No rooms yet" />} />}
        </Card>
      )}

      {/* Hostel create/edit */}
      <Modal open={!!hostelForm} onClose={() => setHostelForm(null)} title={hostelForm?.id ? 'Edit hostel' : 'Add hostel'}>
        {hostelForm && (
          <form onSubmit={saveHostel} className="grid gap-4 sm:grid-cols-2">
            <Input label="Name" value={hostelForm.name} onChange={(e) => setHostelForm({ ...hostelForm, name: e.target.value })} />
            <Input label="Code" value={hostelForm.code} onChange={(e) => setHostelForm({ ...hostelForm, code: e.target.value })} placeholder="ABH" />
            <Select label="Type" value={hostelForm.hostel_type} onChange={(e) => setHostelForm({ ...hostelForm, hostel_type: e.target.value })} options={HOSTEL_TYPES} />
            <Input label="Floors" type="number" min="1" value={hostelForm.total_floors} onChange={(e) => setHostelForm({ ...hostelForm, total_floors: e.target.value })} />
            <div className="sm:col-span-2"><Input label="Address" value={hostelForm.address || ''} onChange={(e) => setHostelForm({ ...hostelForm, address: e.target.value })} /></div>
            <div className="sm:col-span-2"><Input label="Facilities (comma separated)" value={hostelForm.facilities} onChange={(e) => setHostelForm({ ...hostelForm, facilities: e.target.value })} /></div>
            <div className="sm:col-span-2"><Textarea label="Description" value={hostelForm.description || ''} onChange={(e) => setHostelForm({ ...hostelForm, description: e.target.value })} /></div>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="secondary" onClick={() => setHostelForm(null)}>Cancel</Button>
              <Button type="submit" loading={busy}>Save</Button>
            </div>
          </form>
        )}
      </Modal>

      <RoomForm open={!!roomDialog} room={roomDialog?.room} hostels={data?.hostels || []} defaultHostelId={hostelId}
        onClose={() => setRoomDialog(null)} onSaved={() => { setRoomDialog(null); reload(true) }} />

      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} onConfirm={doDelete} loading={busy} danger confirmText="Delete"
        title={confirm?.type === 'hostel' ? 'Delete hostel?' : 'Delete room?'}
        message={confirm?.type === 'hostel'
          ? `${confirm?.item.name} and all its rooms will be deleted. This is blocked if any room has allocation history.`
          : `Room ${confirm?.item.room_number} will be deleted permanently.`} />
    </>
  )
}

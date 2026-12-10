// useTable adds search, sorting and pagination to any list of rows.
// Example:
//   const table = useTable(rows, { searchKeys: (r) => [r.title, r.student?.full_name], initialSort: 'created_at' })
//   table.pageRows → rows to show,  table.setSearch('fan'),  table.setPage(2)
import { useMemo, useState } from 'react'
import { PAGE_SIZE } from '../utils/constants'

export function useTable(rows, { searchKeys, initialSort = null, initialDir = 'desc', pageSize = PAGE_SIZE } = {}) {
  const [search, setSearchState] = useState('')       // text typed in the search box
  const [sortKey, setSortKey] = useState(initialSort) // column we sort by
  const [sortDir, setSortDir] = useState(initialDir)  // 'asc' or 'desc'
  const [page, setPage] = useState(1)                 // current page number

  const setSearch = (value) => { setSearchState(value); setPage(1) } // new search → back to page 1

  const filtered = useMemo(() => {                     // 1. keep rows that match the search
    const list = rows || []
    const term = search.trim().toLowerCase()
    if (!term || !searchKeys) return list
    return list.filter((row) =>
      searchKeys(row).some((value) => String(value ?? '').toLowerCase().includes(term)))
  }, [rows, search, searchKeys])

  const sorted = useMemo(() => {                       // 2. sort them
    if (!sortKey) return filtered
    const getValue = (row) => sortKey.split('.').reduce((obj, key) => obj?.[key], row) // supports "room.room_number"
    return [...filtered].sort((a, b) => {
      const x = getValue(a) ?? ''
      const y = getValue(b) ?? ''
      const result = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })
      return sortDir === 'asc' ? result : -result      // flip for descending
    })
  }, [filtered, sortKey, sortDir])

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize)) // at least one page
  const safePage = Math.min(page, totalPages)          // stay in range when rows shrink
  const pageRows = sorted.slice((safePage - 1) * pageSize, safePage * pageSize) // 3. cut out this page

  const toggleSort = (key) => {                        // click a column header
    if (key === sortKey) setSortDir(sortDir === 'asc' ? 'desc' : 'asc') // same column → flip direction
    else { setSortKey(key); setSortDir('asc') }        // new column → ascending
  }

  return { search, setSearch, sortKey, sortDir, toggleSort, page: safePage, setPage, totalPages, pageRows, total: sorted.length, allRows: sorted }
}

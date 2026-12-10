// Download a list of rows as a .csv file (opens in Excel / Google Sheets).
// columns example: [{ label: 'Name', value: (row) => row.full_name }]
export function downloadCSV(filename, rows, columns) {
  const escape = (v) => {                                                    // make one cell CSV-safe
    const text = v === null || v === undefined ? '' : String(v)              // empty for null values
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text      // quote cells with commas/quotes
  }
  const header = columns.map((c) => escape(c.label)).join(',')               // first line: column titles
  const lines = rows.map((r) => columns.map((c) => escape(c.value(r))).join(',')) // one line per row
  const csv = '﻿' + [header, ...lines].join('\n')                       // ﻿ lets Excel read ₹ and accents
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })           // turn text into a file
  const link = document.createElement('a')                                   // invisible download link
  link.href = URL.createObjectURL(blob)                                      // point it at the file
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`   // suggested file name
  link.click()                                                               // start the download
  URL.revokeObjectURL(link.href)                                             // free the memory
}

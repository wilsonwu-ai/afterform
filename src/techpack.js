import { splitCap, blocks, fields, details, styles, round, limits } from './spec.js'

const clean = (x) => String(x ?? '').trim()
const size = /^(?:[2-6]?X{0,3}[SL]|M|XXS|XS|XL|XXL|(?:size\s*)?\d{1,2})$/i
const labelPatterns = [
  ['spread', /^(?:sleeve )?cap spread$/i],
  ['opening', /^(?:shoulder|cap) (?:opening|gap)$/i],
  ['drop', /^(?:right(?: side)?|side|hem) drop|^drop$/i],
  ['cuff', /^(?:sleeve (?:opening|hem)|cuff|wrist)/i],
  ['sleeve', /^(?:sleeve(?: length| len)?|arm length)$/i],
  ['chest', /^(?:chest|bust|pit to pit)/i],
  ['hips', /^hips?(?: |$)/i],
  ['waist', /^waist(?:band)?(?: |$)/i],
  ['hem', /^(?:hem(?: sweep| width| circumference| opening)?|sweep|bottom(?: width| opening)?)$/i],
  [
    'length',
    /^(?:(?:hps|total|front|body|garment|skirt|dress|shirt|full) )?length(?: (?:from )?hps)?$/i,
  ],
]
const units = /\b(mm|cm|inches|inch|in)\b|["″]/i
function factor(unit) {
  const s = clean(unit).toLowerCase().match(units)?.[0]
  return s && (s === 'cm' ? 1 : s === 'mm' ? 0.1 : 2.54)
}
function number(cell) {
  const text = clean(cell).replace(units, '').trim().replace(',', '.')
  const mix = text.match(/^(?:(\d+)[ -])?(\d+)\/(\d+)$/)
  if (mix && +mix[3]) return +(mix[1] || 0) + mix[2] / mix[3]
  return /^-?\d+(?:\.\d+)?$/.test(text) ? Number(text) : NaN
}
export function identify(rows) {
  const text = rows.flat().join(' ')
  if (/\b(?:dress|gown)\b/i.test(text)) return 2
  if (/\b(?:skirt)\b/i.test(text)) return 4
  if (/\b(?:shirt|blouse|tee|chest|sleeve)\b/i.test(text)) return 6
  return null
}
export function columns(rows) {
  for (const row of rows) {
    const list = row.map((x, i) => [i, clean(x)]).filter(([i, x]) => i && size.test(x))
    if (
      list.length &&
      (list.some(([, s]) => /[A-Z]/i.test(s)) ||
        /size|point of measure|measurement|description|pom\b/i.test(row.join(' ')))
    )
      return list
  }
  return []
}
export function readSpec(rows, g, column, unit = 'cm') {
  const found = {},
    source = {},
    warnings = []
  let scale = factor(unit)
  for (const row of rows) {
    const line = row.map(clean)
    const first = line.findIndex(Boolean)
    if (first < 0) continue
    if (/^(?:units?|measurement|point of measure|description|pom\b|size\b)/i.test(line[first])) {
      scale = factor(line.join(' ')) || scale
      continue
    }
    const style = details(g, { shape: splitCap }).find(
      (k) => styles[k][0].toLowerCase() === line[first].toLowerCase(),
    )
    if (style) {
      const value = styles[style].findIndex(
        (v, i) => i && v.toLowerCase() === line[first + 1]?.toLowerCase(),
      )
      if (value > 0) found[style] = value - 1
      continue
    }
    const i = line.findIndex((x) => /[a-z]{3}/i.test(x))
    if (i < 0) continue
    const title = line[i]
      .toLowerCase()
      .replace(units, '')
      .replace(/[():_-]/g, ' ')
      .replace(/\b(?:1\/2|half|flat|finished|circumference|circ|full)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    const key = labelPatterns.find(([, re]) => re.test(title))?.[0]
    if (!key || !fields(g, { shape: splitCap }).includes(key)) continue
    const value =
      column == null ? line.slice(i + 1).find((x) => Number.isFinite(number(x))) : line[column]
    if (!Number.isFinite(number(value))) continue
    const half =
      ['chest', 'waist', 'hips', 'hem', 'cuff'].includes(key) &&
      /\b(?:1\/2|half|flat|pit to pit)\b/i.test(line[i])
    const convert =
      factor(value) ||
      factor(line[i]) ||
      factor(line.find((x) => /^(cm|mm|in|inches)$/i.test(x))) ||
      scale
    const cm = round(number(value) * convert * (half ? 2 : 1))
    const [lo, hi] = limits(g, key)
    if (cm < lo || cm > hi)
      warnings.push(
        line[i] +
          ' (' +
          cm +
          ' cm) outside ' +
          lo +
          ' to ' +
          hi +
          ' cm. Check flat widths and units.',
      )
    else if (key in found && cm !== found[key])
      warnings.push('Multiple values for ' + key + '. Check the first value.')
    else {
      found[key] = cm
      source[key] = line[i] + ' · ' + value + (half ? ' × 2' : '')
    }
  }
  if ('opening' in found || 'spread' in found || 'placement' in found) {
    if (found.shape === undefined) found.shape = splitCap
    else if (found.shape !== splitCap) {
      warnings.push(
        'The selected sleeve style does not use split cap measurements. Those rows were skipped.',
      )
      for (const key of ['spread', 'opening', 'placement']) {
        delete found[key]
        delete source[key]
      }
    }
  }
  return { found, source, warnings }
}
// Preserve the horizontal order of text on each baseline in a digital PDF.
function lines(items) {
  const rows = []
  for (const it of items
    .filter((x) => x.str?.trim())
    .sort((a, b) => b.transform[5] - a.transform[5])) {
    const y = it.transform[5]
    if (!rows.length || Math.abs(rows.at(-1).y - y) > 2) rows.push({ y, items: [] })
    rows.at(-1).items.push(it)
  }
  return rows.map((r) =>
    r.items
      .sort((a, b) => a.transform[4] - b.transform[4])
      .map((x) => x.str.trim())
      .join(' ')
      .replace(/\s*:\s*/g, ' ')
      .split(/\s+(?=(?:-?\d+(?:[.,]\d+)?(?:\s|$)|(?:X{0,3}[SL]|M)(?:\s|$)|cm\b|mm\b|in\b))/i)
      .map(clean),
  )
}
export async function parsePack(file) {
  if (file.size > 12 * 1024 * 1024) throw Error('Use a tech pack smaller than 12 MB.')
  const ext = file.name.toLowerCase().split('.').pop()
  if (ext === 'pdf') {
    const [pdf, { default: worker }] = await Promise.all([
      import('pdfjs-dist/build/pdf.mjs'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ])
    pdf.GlobalWorkerOptions.workerSrc = worker
    const task = pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
      disableFontFace: true,
    })
    try {
      const doc = await task.promise
      if (doc.numPages > 60) throw Error('Choose a PDF of up to 60 pages.')
      const pages = []
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i)
        const data = lines((await page.getTextContent()).items)
        if (data.length) pages.push({ sheet: 'Page ' + i, data })
      }
      if (!pages.length)
        throw Error(
          'No readable text. Enter measurements manually or use a spreadsheet for scanned pages.',
        )
      return pages
    } finally {
      await task.destroy()
    }
  }
  if (ext === 'xlsx') {
    const { default: read } = await import('read-excel-file/browser')
    return (await read(file)).filter((x) => x.data.length)
  }
  if (!['csv', 'tsv'].includes(ext)) throw Error('Choose a CSV, XLSX or text PDF.')
  const { default: papa } = await import('papaparse')
  return [
    {
      sheet: 'Measurements',
      data: papa.parse(await file.text(), { skipEmptyLines: true, preview: 3000 }).data,
    },
  ]
}

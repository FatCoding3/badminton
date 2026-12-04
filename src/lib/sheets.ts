import { readReceivingAccount, type ReceivingAccount } from './banks'

type CellValue = string | number | boolean | null
type Row = { c: ({ v: CellValue } | null)[] }
type SheetTable = { cols: { id: string; label?: string }[]; rows: Row[] }
type SheetResponse = { status: string; table?: SheetTable }

export type CourtRate = { rate: number; courts: number; hours: number }
export type ShuttleRate = { rate: number; quantity: number }
export type Player = { id: string; name: string; stt: string | null; paid: boolean }
export type Session = {
  id: string
  date: Date
  courts: CourtRate[]
  shuttles: ShuttleRate[]
  courtTotal: number
  shuttleTotal: number
  share: number | null
  players: Player[]
}

export type SheetData = { sessions: Session[]; receiving: ReceivingAccount }

export function isSessionComplete(session: Session) {
  return session.players.length > 0 && session.players.every((player) => player.paid)
}

export function dashboardSessions(sessions: Session[]) {
  // The sheet parser already places the newest dates first.
  const sessionsByDate = new Map<number, Session[]>()
  for (const session of sessions) {
    const date = session.date.getTime()
    const day = sessionsByDate.get(date)
    if (day) day.push(session)
    else sessionsByDate.set(date, [session])
  }

  const unfinished: Session[][] = []
  const finished: Session[][] = []
  for (const day of sessionsByDate.values()) {
    if (day.every(isSessionComplete)) finished.push(day)
    else unfinished.push(day)
  }
  return [...unfinished, ...finished.slice(0, 2)].flat()
}

const columnIds = 'ABCDEFGHIJKLMN'
const vnd = (thousands: number) => Math.round(thousands * 1000)
const numeric = (value: CellValue) => typeof value === 'number' && Number.isFinite(value) ? value : null

function readStt(value: CellValue) {
  const stt = typeof value === 'string'
    ? value.trim()
    : typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : ''
  return /^\d+$/.test(stt) && /[1-9]/.test(stt) ? stt : null
}

function readDate(value: CellValue) {
  const date = typeof value === 'string' && value.match(/^Date\((\d{4}),(\d{1,2}),(\d{1,2})(?:,.*)?\)$/)
  if (date) return new Date(Date.UTC(Number(date[1]), Number(date[2]), Number(date[3])))
  const text = typeof value === 'string' && value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  if (text) return new Date(Date.UTC(Number(text[3]), Number(text[2]) - 1, Number(text[1])))
  throw new Error('Cột Ngày trong bảng tính cần dùng định dạng ngày.')
}

export function parseSessions(table: SheetTable): Session[] {
  const columns = Array.from(columnIds, (id) => table.cols.findIndex((column) => column.id === id))
  if (columns.some((index) => index < 0)) {
    throw new Error('Bảng tính cần có đủ các cột từ Ngày đến Trạng thái (A–N).')
  }

  const sessions: Session[] = []
  const dates = new Map<string, number>()
  let session: Session | undefined
  let courtTotal: number | null = null
  let shuttleTotal: number | null = null
  let playerCount: number | null = null

  function finishSession() {
    if (!session) return
    const courtSubtotal = courtTotal ?? session.courts.reduce((sum, item) => sum + item.rate * item.courts * item.hours, 0)
    const shuttleSubtotal = shuttleTotal ?? session.shuttles.reduce((sum, item) => sum + item.rate * item.quantity, 0)
    session.courtTotal = vnd(courtSubtotal)
    session.shuttleTotal = vnd(shuttleSubtotal)
    const count = playerCount || session.players.length
    const split = count > 0 ? vnd((courtSubtotal + shuttleSubtotal) / count) : 0
    session.share = session.share ?? (split > 0 ? split : null)
    sessions.push(session)
  }

  for (const row of table.rows) {
    const [day, courtRate, courtCount, hours, shuttleRate, shuttleCount, courtSum, shuttleSum, count, share, stt, name, paid] =
      columns.map((index) => row.c[index]?.v ?? null)

    // A date starts a block. Later rows can add court rates and players independently.
    if (day !== null && day !== '') {
      finishSession()
      const date = readDate(day)
      const key = date.toISOString().slice(0, 10)
      const occurrence = (dates.get(key) ?? 0) + 1
      dates.set(key, occurrence)
      session = { id: `${key}:${occurrence}`, date, courts: [], shuttles: [], players: [], courtTotal: 0, shuttleTotal: 0, share: null }
      courtTotal = numeric(courtSum)
      shuttleTotal = numeric(shuttleSum)
      playerCount = numeric(count)
      const recordedShare = numeric(share)
      session.share = recordedShare !== null && recordedShare > 0 ? vnd(recordedShare) : null
    }
    if (!session) continue

    const [rate, courts, duration, ballRate, quantity] = [courtRate, courtCount, hours, shuttleRate, shuttleCount].map(numeric)
    if (rate !== null && courts !== null && duration !== null) session.courts.push({ rate, courts, hours: duration })
    if (ballRate !== null && quantity !== null) session.shuttles.push({ rate: ballRate, quantity })

    if (typeof name === 'string' && name.trim()) {
      const playerName = name.trim()
      const duplicate = session.players.filter((player) => player.name === playerName).length
      session.players.push({
        id: `${session.id}:${playerName}:${duplicate + 1}`,
        name: playerName,
        stt: readStt(stt),
        paid: paid === true || paid === 1 || (typeof paid === 'string' && paid.toUpperCase() === 'TRUE'),
      })
    }
  }

  finishSession()
  return sessions.sort((a, b) => b.date.getTime() - a.date.getTime())
}

export function sheetEndpoint(link: string) {
  const url = new URL(link)
  const sheet = url.pathname.match(/^\/spreadsheets\/d\/([\w-]+)(?:\/|$)/)
  if (url.origin !== 'https://docs.google.com' || !sheet) throw new Error('Đường dẫn Google Sheets không hợp lệ.')
  const query = new URLSearchParams({ range: 'A:S', headers: '1', tqx: 'out:json' })
  const gid = url.searchParams.get('gid') ?? new URLSearchParams(url.hash.slice(1)).get('gid')
  if (gid) query.set('gid', gid)
  return `${url.origin}/spreadsheets/d/${sheet[1]}/gviz/tq?${query}`
}

export async function fetchSheet(link: string): Promise<SheetData> {
  if (!link) throw new Error('Chưa cấu hình đường dẫn Google Sheets.')
  const response = await fetch(sheetEndpoint(link), {
    cache: 'no-store',
    credentials: 'omit',
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error('Hãy kiểm tra quyền xem Google Sheets của đường dẫn.')
  const body = await response.text()
  const wrapped = body.match(/^\s*(?:\/\*[^]*?\*\/\s*)?google\.visualization\.Query\.setResponse\(([^]*)\);?\s*$/)
  if (!wrapped) throw new Error('Hãy đặt quyền xem bảng tính thành “Bất kỳ ai có đường liên kết”.')
  const result = JSON.parse(wrapped[1]) as SheetResponse
  if (result.status !== 'ok' || !result.table) throw new Error('Google Sheets không trả về dữ liệu. Hãy kiểm tra đường dẫn và quyền xem.')
  const { cols, rows } = result.table
  // With headers=1, Google Sheets returns row 1 as column labels.
  const heading = (id: string) => cols.find((column) => column.id === id)?.label?.trim() ?? ''
  const receivingInHeader = heading('R').toLocaleLowerCase('vi') === 'số tài khoản'
  const firstValue = (id: string) => rows[0]?.c[cols.findIndex((column) => column.id === id)]?.v
  const bank = receivingInHeader ? heading('Q') : firstValue('P')
  const account = receivingInHeader ? heading('S') : firstValue('Q')
  const accountText = typeof account === 'string' || (typeof account === 'number' && Number.isSafeInteger(account))
    ? String(account)
    : ''

  return {
    sessions: parseSessions(result.table),
    receiving: readReceivingAccount(typeof bank === 'string' || typeof bank === 'number' ? String(bank) : '', accountText),
  }
}

const moneyFormatter = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
const quantityFormatter = new Intl.NumberFormat('vi-VN')
const dateFormatter = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })

function formatNumber(formatter: Intl.NumberFormat, value: number) {
  return formatter.formatToParts(value).map((part) => part.type === 'group' ? '\u00a0' : part.value).join('')
}

export const money = (value: number) => formatNumber(moneyFormatter, value)
export const quantity = (value: number) => formatNumber(quantityFormatter, value)
export const sheetMoney = (value: number) => money(vnd(value))
export const sessionDate = (date: Date) => dateFormatter.format(date).replace(/^./u, (letter) => letter.toLocaleUpperCase('vi'))

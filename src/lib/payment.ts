import type { Recipient } from './banks'
import type { Session } from './sheets'

export type PaymentEntry = { id: string; name: string; stt: string; date: Date; amount: number; order: number }

const VIETQR_EXTENDED_MEMO_LIMIT = 50
const ADDITIONAL_DATA_LIMIT = 99
const dateKey = (date: Date) => date.toISOString().slice(0, 10)

export function paymentMemo(entries: PaymentEntry[], sessions: Session[]) {
  const unpaidByDate = new Map<string, number>()
  for (const session of sessions) {
    const date = dateKey(session.date)
    const unpaid = session.players.filter((player) => !player.paid).length
    unpaidByDate.set(date, (unpaidByDate.get(date) ?? 0) + unpaid)
  }

  const byDate = new Map<string, string[]>()
  for (const entry of entries.slice().sort((a, b) => a.order - b.order)) {
    const date = dateKey(entry.date)
    const numbers = byDate.get(date) ?? []
    numbers.push(entry.stt)
    byDate.set(date, numbers)
  }

  return Array.from(byDate).sort(([a], [b]) => a.localeCompare(b)).map(([date, numbers]) => {
    const [, month, day] = date.split('-')
    const players = numbers.length === unpaidByDate.get(date) ? 'all' : numbers.join(' ')
    return `${day}${month} ${players}`
  }).join(', ')
}

const field = (tag: string, value: string) => `${tag}${String(value.length).padStart(2, '0')}${value}`

function crc16(text: string) {
  let crc = 0xffff
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = ((crc & 0x8000) ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

function readFields(data: string): Map<string, string> {
  const fields = new Map<string, string>()
  for (let cursor = 0; cursor < data.length;) {
    const tag = data.slice(cursor, cursor + 2)
    const length = data.slice(cursor + 2, cursor + 4)
    const end = cursor + 4 + Number(length)
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(length) || fields.has(tag) || end > data.length) {
      throw new Error('Invalid VietQR field')
    }
    fields.set(tag, data.slice(cursor + 4, end))
    cursor = end
  }
  return fields
}

export function readVietQrReference(payload: string) {
  const value = payload.trim()
  if (!/6304[0-9A-F]{4}$/.test(value) || crc16(value.slice(0, -4)) !== value.slice(-4)) return null
  try {
    const fields = readFields(value)
    const network = readFields(fields.get('38') ?? '')
    if (network.get('00') !== 'A000000727' || network.get('02') !== 'QRIBFTTA') return null
    const recipient = readFields(network.get('01') ?? '')
    const additional = readFields(fields.get('62') ?? '')
    // Keep provider routing fields from the receiving QR. Tag 08 is the new payment memo.
    additional.delete('08')
    const routing = Array.from(additional, ([tag, text]) => field(tag, text)).join('')
    return { bin: recipient.get('00'), account: recipient.get('01'), routing }
  } catch {
    return null
  }
}

type Reference = ReturnType<typeof readVietQrReference>

export function matchesRecipient(reference: Reference, recipient: Recipient) {
  return reference !== null && reference.bin === recipient.bin && reference.account === recipient.account
}

function paymentRouting(recipient: Recipient, reference: Reference) {
  return matchesRecipient(reference, recipient) ? reference?.routing ?? '' : ''
}

function qrMemoLimit(routing: string) {
  return Math.max(0, Math.min(VIETQR_EXTENDED_MEMO_LIMIT, ADDITIONAL_DATA_LIMIT - routing.length - 4))
}

export function largestVietQrPayload(recipient: Recipient, reference: Reference) {
  const memo = 'a'.repeat(qrMemoLimit(paymentRouting(recipient, reference)))
  return vietQrPayload(recipient, 9_999_999_999_999, memo, reference).payload
}

// NAPAS dynamic account transfer. The account and amount stay in the browser.
export function vietQrPayload(recipient: Recipient, amount: number, memo: string, reference: Reference = null) {
  const account = field('00', recipient.bin) + field('01', recipient.account)
  const network = field('00', 'A000000727') + field('01', account) + field('02', 'QRIBFTTA')
  const routing = paymentRouting(recipient, reference)
  // The memo shares tag 62 with the routing fields and needs its own four-character header.
  const memoLimit = qrMemoLimit(routing)
  const description = memo.length <= memoLimit ? memo : memo.replaceAll(', ', ',')
  const manualMemo = description.length > memoLimit
  // NAPAS uses *** to request entry in the banking app.
  const qrMemo = manualMemo ? (memoLimit >= 3 ? '***' : '') : description
  const additional = routing + (qrMemo ? field('08', qrMemo) : '')
  const payload = field('00', '01') + field('01', '12') + field('38', network)
    + field('53', '704') + field('54', String(amount)) + field('58', 'VN')
    + (additional ? field('62', additional) : '') + '6304'
  return { payload: payload + crc16(payload), manualMemo }
}

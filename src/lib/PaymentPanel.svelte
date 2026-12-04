<script lang="ts">
  import type { BitMatrix } from 'qrcode'
  import { untrack } from 'svelte'
  import Icon from './Icon.svelte'
  import type { ReceivingAccount } from './banks'
  import { largestVietQrPayload, matchesRecipient, readVietQrReference, vietQrPayload, type PaymentEntry } from './payment'
  import { animateQrModules, qrFinderPath, qrPixelPath, qrPixels, type QrPixel } from './qr-animation'
  import { money } from './sheets'

  let { entries, memo, receiving, ready }: {
    entries: PaymentEntry[]
    memo: string
    receiving: ReceivingAccount | null
    ready: boolean
  } = $props()
  const total = $derived(entries.reduce((sum, entry) => sum + entry.amount, 0))
  const recipient = $derived(receiving?.recipient ?? null)
  const reference = readVietQrReference(__VIETQR_REFERENCE_PAYLOAD__)
  const missingReference = $derived(recipient?.bin === '971025' && !matchesRecipient(reference, recipient))
  const validAmount = $derived(Number.isSafeInteger(total) && total > 0 && total < 10 ** 13)
  const qrPayment = $derived(
    ready && recipient && !missingReference && validAmount
      ? vietQrPayload(recipient, total, memo, reference)
      : null,
  )
  const payload = $derived(qrPayment?.payload ?? '')
  const capacityPayload = $derived(recipient ? largestVietQrPayload(recipient, reference) : '')
  const qrOptions = { margin: 4, errorCorrectionLevel: 'M' } as const
  const previewWhiteMargin = 2
  const greenMargin = qrOptions.margin - previewWhiteMargin
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  let qr = $state.raw<{ payload: string; modules: BitMatrix } | null>(null)
  let pixelPath = $state('')
  let motionEnabled = $state(!reducedMotion.matches)
  let transitioning = $state(false)
  let visiblePixels: QrPixel[] | undefined
  let qrSizing: { capacity: string; version: number } | undefined
  let failedPayload = $state('')
  let panel: HTMLElement | undefined = $state()
  let saving = $state(false)
  let saveError = $state('')
  const summary = $derived({ total, memo, count: entries.length, receiving })
  let settledSummary = $state.raw<typeof summary>()
  const qrPreview = $derived(qr?.payload === payload ? qr : null)
  const displayedQr = $derived(qrPreview ?? (motionEnabled && payload && failedPayload !== payload ? qr : null))
  const animating = $derived(Boolean(displayedQr && motionEnabled && (transitioning || !qrPreview)))
  const displayedSummary = $derived((animating && settledSummary) || summary)
  const qrSize = $derived(displayedQr?.modules.size ?? 0)
  const previewSize = $derived(qrSize + 2 * previewWhiteMargin)
  const finderPath = $derived(qrSize ? qrFinderPath(qrSize) : '')
  const greenQuietZone = $derived(qrSize
    ? `${100 * greenMargin / (qrSize + 2 * qrOptions.margin)}%`
    : undefined)

  function showPixels(pixels: QrPixel[]) {
    visiblePixels = pixels
    pixelPath = qrPixelPath(pixels)
  }

  $effect(() => {
    // The amount and memo shown beside the old QR stay paired until the new code settles.
    if (qrPreview && !animating) settledSummary = summary
  })

  $effect(() => {
    function updateMotion() {
      motionEnabled = !reducedMotion.matches
      if (!motionEnabled && qr) {
        showPixels(qrPixels(qr.modules))
        transitioning = false
      }
    }
    reducedMotion.addEventListener('change', updateMotion)
    return () => reducedMotion.removeEventListener('change', updateMotion)
  })

  $effect(() => {
    const text = payload
    const capacity = capacityPayload
    saveError = ''
    if (!text) {
      visiblePixels = undefined
      transitioning = false
      qr = null
      return
    }
    failedPayload = ''
    if (untrack(() => qr?.payload === text)) return
    let active = true
    import('qrcode')
      .then(({ create }) => {
        if (!active) return
        // Size once for the recipient's largest transfer so the finder patterns stay fixed.
        if (qrSizing?.capacity !== capacity) {
          const { version } = create(capacity, qrOptions)
          qrSizing = { capacity, version }
        }
        const minimum = create(text, qrOptions)
        qrSizing.version = Math.max(qrSizing.version, minimum.version)
        const options = { ...qrOptions, version: qrSizing.version }
        const modules = options.version === minimum.version ? minimum.modules : create(text, options).modules
        transitioning = !reducedMotion.matches && Boolean(
          visiblePixels && qr?.modules.size === modules.size && panel?.getClientRects().length,
        )
        if (!transitioning) showPixels(qrPixels(modules))
        qr = { payload: text, modules }
      })
      .catch(() => {
        if (!active) return
        visiblePixels = undefined
        transitioning = false
        qr = null
        failedPayload = text
      })
    return () => { active = false }
  })

  $effect(() => {
    if (!animating || !visiblePixels || !qrPreview) return
    const target = qrPixels(qrPreview.modules)
    return animateQrModules(visiblePixels, target, qrPreview.modules.size, showPixels, () => {
      showPixels(target)
      transitioning = false
    })
  })

  async function savePaymentCard() {
    const card = panel
    const selectedQr = qrPreview
    const selectedEntries = entries
    if (!card || !selectedQr || animating || saving) return

    saving = true
    saveError = ''
    try {
      const { toBlob } = await import('html-to-image')
      const image = await toBlob(card, { backgroundColor: '#fff', pixelRatio: 2, skipFonts: true })
      if (!card.isConnected) return
      if (selectedQr !== qrPreview || selectedEntries !== entries) {
        saveError = 'Khoản đã chọn vừa thay đổi. Hãy lưu hình ảnh một lần nữa.'
        return
      }
      if (!image) throw new Error('Image export failed')

      const url = URL.createObjectURL(image)
      const link = document.createElement('a')
      link.href = url
      link.download = 'ma-thanh-toan-cau-long.png'
      link.hidden = true
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      saveError = 'Không thể lưu hình ảnh. Vui lòng thử lại.'
    } finally {
      saving = false
    }
  }
</script>

<section class="payment-panel" bind:this={panel}>
  <header class="payment-head">
    <h2>Mã thanh toán</h2>
    <button
      class="save-qr"
      class:animating
      type="button"
      aria-label="Lưu hình ảnh mã thanh toán"
      title="Lưu hình ảnh mã thanh toán"
      aria-busy={saving}
      disabled={!qrPreview || animating}
      onclick={savePaymentCard}
    >
      <span><Icon name="download" size={16} /></span>
    </button>
  </header>

  <div class="payment-body">
    <div class="qr-frame" style:--green-quiet-zone={greenQuietZone}>
      <span class="qr-corner qr-corner-top-left" aria-hidden="true"></span>
      <span class="qr-corner qr-corner-top-right" aria-hidden="true"></span>
      <span class="qr-corner qr-corner-bottom-left" aria-hidden="true"></span>
      <span class="qr-corner qr-corner-bottom-right" aria-hidden="true"></span>
      {#if displayedQr}
        <svg
          class="qr-preview"
          class:animating
          viewBox={`${-previewWhiteMargin} ${-previewWhiteMargin} ${previewSize} ${previewSize}`}
          role="img"
          aria-label="Mã VietQR chuyển khoản"
          aria-busy={animating}
        >
          <path d={finderPath} fill-rule="evenodd" />
          <path d={pixelPath} />
        </svg>
      {:else}
        <span class="qr-frame-placeholder" aria-hidden="true">
          {#if !payload || failedPayload === payload}<Icon name="qr" size={32} />{/if}
        </span>
      {/if}
    </div>

    <p class="scan-instruction">
      {#if !entries.length}
        Chọn người chưa trả để tạo mã QR.
      {:else if !ready}
        Đợi Google Sheets cập nhật rồi thử lại.
      {:else if !recipient}
        Hãy cập nhật ngân hàng và số tài khoản trong bảng tính.
      {:else if missingReference}
        Cần mã QR gốc khớp với tài khoản MoMo trong bảng tính.
      {:else if !qrPayment || failedPayload === payload}
        Không thể tạo mã QR. Hãy kiểm tra số tiền hoặc dùng thông tin bên dưới.
      {:else}
        {qrPayment.manualMemo
          ? 'Quét mã rồi nhập đầy đủ mục "Nội dung" trong ứng dụng ngân hàng.'
          : 'Quét mã bằng ứng dụng ngân hàng'}
      {/if}
    </p>

    <dl class="payment-details">
      <div>
        <dt>Ngân hàng</dt>
        <dd>{displayedSummary.receiving?.bank || '—'}</dd>
      </div>
      <div>
        <dt>Số tài khoản</dt>
        <dd class="account-number">{displayedSummary.receiving?.account || '—'}</dd>
      </div>
      <div class="pay-memo">
        <dt>Nội dung</dt>
        <dd>{displayedSummary.memo || '—'}</dd>
      </div>
    </dl>
  </div>

  <div class="payment-total" aria-live="polite">
    <div>
      <span>Tổng tiền</span>
      {#if displayedSummary.count}<small>{displayedSummary.count} phần đã chọn</small>{/if}
    </div>
    <strong>{money(displayedSummary.total)}</strong>
  </div>

  {#if saveError}
    <p class="payment-save-error" role="alert">{saveError}</p>
  {/if}
</section>

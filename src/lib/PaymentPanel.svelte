<script lang="ts">
  import type { BitMatrix } from 'qrcode'
  import { tick } from 'svelte'
  import { bankApps, bankTransferLink } from './bank-deeplink'
  import Icon from './Icon.svelte'
  import { normalizeBankName, type ReceivingAccount } from './banks'
  import { largestVietQrPayload, matchesRecipient, readVietQrReference, vietQrPayload, type PaymentEntry } from './payment'
  import { paymentQrStyle, renderPaymentQrImage } from './payment-qr-image'
  import { animateQrEntrance, animateQrModules, qrEntranceSeeds, qrFinderPath, qrPixelPath, qrPixels, type QrPixel } from './qr-animation'
  import { money } from './sheets'

  let { entries, memo, receiving, ready, transferPage = false }: {
    entries: PaymentEntry[]
    memo: string
    receiving: ReceivingAccount | null
    ready: boolean
    transferPage?: boolean
  } = $props()
  const total = $derived(entries.reduce((sum, entry) => sum + entry.amount, 0))
  const recipient = $derived(receiving?.recipient ?? null)
  const reference = readVietQrReference(__VIETQR_REFERENCE_PAYLOAD__)
  const missingReference = $derived(recipient?.bin === '971025' && !matchesRecipient(reference, recipient))
  const validAmount = $derived(Number.isSafeInteger(total) && total > 0 && total < 10 ** 13)
  const paymentRecipient = $derived(ready && validAmount ? recipient : null)
  const qrRecipient = $derived(missingReference ? null : paymentRecipient)
  const phoneViewport = window.matchMedia('(max-width: 860px)')
  const android = /Android/i.test(navigator.userAgent)
  let narrowViewport = $state(phoneViewport.matches)
  let showQr = $state(false)
  const mobileTransfer = $derived(transferPage && narrowViewport)
  const qrPayment = $derived(qrRecipient ? vietQrPayload(qrRecipient, total, memo, reference) : null)
  const payload = $derived(qrPayment?.payload ?? '')
  const capacityPayload = $derived(payload && recipient ? largestVietQrPayload(recipient, reference) : '')
  const qrOptions = { margin: 4, errorCorrectionLevel: 'M' } as const
  const paymentImageName = $derived(`cầu lông (${memo}).png`)
  const previewWhiteMargin = 2
  const greenMargin = qrOptions.margin - previewWhiteMargin
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  let qr = $state.raw<{ payload: string; modules: BitMatrix } | null>(null)
  let pixelPath = $state('')
  let motionEnabled = $state(!reducedMotion.matches)
  let transition = $state<'enter' | 'change'>()
  let visiblePixels: QrPixel[] | undefined
  let qrSizing: { capacity: string; version: number } | undefined
  let failedPayload = $state('')
  let panel: HTMLElement | undefined = $state()
  let bankDialog: HTMLDialogElement | undefined = $state()
  let bankSearchInput: HTMLInputElement | undefined = $state()
  let launchBankLink: HTMLAnchorElement | undefined = $state()
  let bankSearch = $state('')
  let selectedBankScheme = $state('')
  let exportAttempt = $state(0)
  let saveError = $state('')
  const summary = $derived({ total, memo, count: entries.length, receiving })
  let settledSummary = $state.raw<typeof summary>()
  let requestedSummary = $state.raw<typeof summary>()
  let saveLink: HTMLAnchorElement | undefined = $state()
  let exportedQr = $state.raw<{ payload: string; url: string } | null>(null)
  const qrPreview = $derived(qr?.payload === payload ? qr : null)
  const displayedQr = $derived(qrPreview ?? (motionEnabled && payload && failedPayload !== payload ? qr : null))
  const animating = $derived(Boolean(displayedQr && motionEnabled && (transition || !qrPreview)))
  const downloadUrl = $derived(!animating && exportedQr?.payload === payload ? exportedQr.url : '')
  const bankSearchKey = $derived(normalizeBankName(bankSearch))
  const matchingBanks = $derived(bankApps.filter((app) =>
    [app.shortName, app.fullName, app.code, app.appName, app.scheme]
      .some((name) => normalizeBankName(name).includes(bankSearchKey)),
  ))
  const selectedBank = $derived(bankApps.find((app) => app.scheme === selectedBankScheme))
  const bankHref = $derived(selectedBank && qrPayment && !animating
    ? bankTransferLink(selectedBank, qrPayment.payload, android)
    : null)
  const displayedSummary = $derived((animating && transition !== 'enter' && settledSummary) || summary)
  const qrSize = $derived(displayedQr?.modules.size ?? 0)
  const previewSize = $derived(qrSize + 2 * previewWhiteMargin)
  const finderPath = $derived(qrSize && transition !== 'enter' ? qrFinderPath(qrSize) : '')
  const greenQuietZone = $derived(qrSize
    ? `${100 * greenMargin / (qrSize + 2 * qrOptions.margin)}%`
    : undefined)

  function showPixels(pixels: QrPixel[]) {
    visiblePixels = pixels
    pixelPath = qrPixelPath(pixels)
  }

  function openBankChooser() {
    bankSearch = ''
    bankDialog?.showModal()
    bankSearchInput?.focus()
  }

  async function chooseBank(scheme: string) {
    selectedBankScheme = scheme
    bankDialog?.close()
    await tick()
    launchBankLink?.focus({ preventScroll: true })
  }

  function requestDownload(fullWidth: boolean) {
    if (fullWidth) requestedSummary = summary
    if (saveError) {
      saveError = ''
      exportAttempt += 1
    }
  }

  $effect(() => {
    const updateViewport = (event: MediaQueryListEvent) => { narrowViewport = event.matches }
    phoneViewport.addEventListener('change', updateViewport)
    return () => phoneViewport.removeEventListener('change', updateViewport)
  })

  $effect(() => {
    // The amount and memo shown beside the old QR stay paired until the new code settles.
    if (qrPreview && !animating) settledSummary = summary
  })

  $effect(() => {
    function updateMotion() {
      motionEnabled = !reducedMotion.matches
      if (!motionEnabled && qr) {
        showPixels(qrPixels(qr.modules))
        transition = undefined
      }
    }
    reducedMotion.addEventListener('change', updateMotion)
    return () => reducedMotion.removeEventListener('change', updateMotion)
  })

  $effect(() => {
    const text = payload
    const mobile = mobileTransfer
    const capacity = capacityPayload
    if (!text || (!transferPage && narrowViewport)) {
      visiblePixels = undefined
      transition = undefined
      qr = null
      return
    }
    failedPayload = ''
    if (mobile) {
      visiblePixels = undefined
      transition = undefined
      qr = null
    }
    let active = true
    import('qrcode')
      .then(({ create }) => {
        if (!active) return
        const minimum = create(text, qrOptions)

        // Size once for the recipient's largest transfer so the finder patterns stay fixed.
        if (qrSizing?.capacity !== capacity) {
          const { version } = create(capacity, qrOptions)
          qrSizing = { capacity, version }
        }
        qrSizing.version = Math.max(qrSizing.version, minimum.version)
        const options = { ...qrOptions, version: qrSizing.version }
        const modules = options.version === minimum.version ? minimum.modules : create(text, options).modules
        const previous = qr
        const canAnimate = !mobile && !reducedMotion.matches && Boolean(panel?.getClientRects().length)
        if (canAnimate && (!previous || transition === 'enter')) {
          transition = 'enter'
          showPixels(qrEntranceSeeds(modules))
        } else if (canAnimate && visiblePixels && previous?.modules.size === modules.size) {
          transition = 'change'
        } else {
          transition = undefined
          showPixels(qrPixels(modules))
        }
        qr = { payload: text, modules }
      })
      .catch(() => {
        if (!active) return
        visiblePixels = undefined
        transition = undefined
        qr = null
        failedPayload = text
      })
    return () => { active = false }
  })

  $effect(() => {
    if (!animating || !visiblePixels || !qrPreview) return
    const { modules } = qrPreview
    const target = qrPixels(modules)
    const complete = () => {
      showPixels(target)
      transition = undefined
    }
    if (transition === 'enter') return animateQrEntrance(modules, visiblePixels, showPixels, complete)
    return animateQrModules(visiblePixels, target, modules.size, showPixels, complete)
  })

  $effect(() => {
    const source = qrPreview
    const text = payload
    void exportAttempt
    exportedQr = null
    saveError = ''
    if (!source) return

    try {
      const url = URL.createObjectURL(renderPaymentQrImage(source.modules, qrOptions.margin, previewWhiteMargin))
      exportedQr = { payload: text, url }
      return () => URL.revokeObjectURL(url)
    } catch {
      saveError = 'Không thể tạo hình ảnh. Vui lòng thử lại.'
    }
  })

  $effect(() => {
    if (!requestedSummary) return
    if (!mobileTransfer || !showQr || requestedSummary !== summary || saveError) {
      requestedSummary = undefined
    } else if (downloadUrl && saveLink) {
      requestedSummary = undefined
      saveLink.click()
    }
  })
</script>

{#snippet saveButton(fullWidth: boolean)}
  {@const canGenerate = Boolean(payload && payload !== failedPayload)}
  {@const preparing = canGenerate && !downloadUrl && !saveError}
  {@const waiting = fullWidth && preparing && requestedSummary === summary}
  {@const mobileLabel = waiting ? 'Đang tạo ảnh…' : 'Tải mã chuyển khoản'}
  {@const label = fullWidth ? mobileLabel : 'Lưu hình ảnh mã thanh toán'}
  {@const buttonClass = fullWidth ? 'primary-button' : 'save-qr'}
  {#snippet content()}
    {#if fullWidth}
      <Icon name={waiting ? 'loader' : 'download'} size={20} />
      <span>{label}</span>
    {:else}
      <span><Icon name="download" size={18} /></span>
    {/if}
  {/snippet}
  {#if downloadUrl}
    <a class={buttonClass} href={downloadUrl} download={paymentImageName} aria-label={label} title={label} bind:this={saveLink}>
      {@render content()}
    </a>
  {:else}
    <button
      class={buttonClass}
      class:animating
      class:spinning={waiting}
      type="button"
      aria-label={label}
      title={label}
      aria-busy={fullWidth ? waiting : preparing}
      aria-disabled={waiting || undefined}
      disabled={fullWidth ? !canGenerate : !saveError}
      onclick={() => { if (!waiting) requestDownload(fullWidth) }}
    >
      {@render content()}
    </button>
  {/if}
{/snippet}

{#snippet qrFrame()}
  <div
    class="qr-frame"
    style:--green-quiet-zone={greenQuietZone}
    style:--qr-frame-padding={`${paymentQrStyle.framePadding}px`}
    style:--qr-frame-radius={`${paymentQrStyle.frameRadius}px`}
    style:--qr-corner-length={`${paymentQrStyle.cornerLength}px`}
    style:--qr-corner-radius={`${paymentQrStyle.cornerRadius}px`}
    style:--qr-corner-stroke={`${paymentQrStyle.cornerStroke}px`}
    style:--qr-white-radius={`${paymentQrStyle.whiteRadius}px`}
  >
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
{/snippet}

{#snippet paymentDetails()}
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
{/snippet}

{#snippet paymentTotal()}
  <div class="payment-total" aria-live="polite">
    <div>
      <span>Tổng tiền</span>
      {#if displayedSummary.count}<small>{displayedSummary.count} phần đã chọn</small>{/if}
    </div>
    <strong>{money(displayedSummary.total)}</strong>
  </div>
{/snippet}

{#snippet saveFeedback()}
  {#if saveError}<p class="payment-save-error" role="alert">{saveError}</p>{/if}
{/snippet}

{#if mobileTransfer}
  <div class="mobile-transfer-payment">
    <section class="payment-panel">
      <header class="payment-head"><h2>Thông tin thanh toán</h2></header>
      {@render paymentDetails()}
      {@render paymentTotal()}
    </section>

    <section class="payment-panel transfer-method" aria-labelledby="transfer-method-heading">
      <h2 id="transfer-method-heading">{showQr ? 'Mã chuyển khoản' : 'Mở ứng dụng ngân hàng'}</h2>
      <p class="transfer-action-note">
        {showQr
          ? 'Vui lòng quét mã ở dưới bằng ứng dụng ngân hàng hoặc tải mã về để mở trong ứng dụng.'
          : 'Vui lòng chọn ứng dụng ngân hàng, hệ thống sẽ giúp bạn chuyển hướng trực tiếp đến trang xác nhận giao dịch.'}
        {#if qrPayment?.manualMemo}
          Nhập đầy đủ mục “Nội dung” trong ứng dụng ngân hàng.
        {/if}
      </p>
      <button class="transfer-method-switch" type="button" aria-controls="transfer-method-body" onclick={() => { showQr = !showQr }}>
        {showQr ? 'Mở trực tiếp ứng dụng ngân hàng' : 'Dùng mã chuyển khoản'}
      </button>

      {#if !ready}
        <p class="transfer-action-note">Đợi Google Sheets cập nhật rồi thử lại.</p>
      {:else if !recipient}
        <p class="transfer-action-note">Hãy cập nhật ngân hàng và số tài khoản trong bảng tính.</p>
      {:else if missingReference}
        <p class="transfer-action-note">Cần mã QR gốc khớp với tài khoản MoMo trong bảng tính.</p>
      {:else if !validAmount}
        <p class="transfer-action-note">Hãy kiểm tra lại số tiền chuyển khoản.</p>
      {/if}

      <div id="transfer-method-body" class="transfer-method-body">
        {#if showQr}
          {#if failedPayload === payload && payload}
            <p class="transfer-action-note" role="status">Không thể tạo mã VietQR.</p>
          {:else if qrPayment}
            {@render qrFrame()}
          {/if}
          {@render saveButton(true)}
          {@render saveFeedback()}
        {:else}
          <button
            class="transfer-bank-selector"
            type="button"
            aria-haspopup="dialog"
            aria-label={selectedBank ? `Đổi ngân hàng, ${selectedBank.shortName}` : 'Chọn ngân hàng'}
            onclick={openBankChooser}
          >
            {#if selectedBank}
              <img src={`${import.meta.env.BASE_URL}bank-icons/${selectedBank.scheme}.jpg`} alt="" width="30" height="30" />
              {@render bankName(selectedBank)}
            {:else}
              <Icon name="wallet" size={20} />
              <span>Chọn ngân hàng</span>
            {/if}
            <Icon name="chevron" size={18} />
          </button>
          {#if bankHref && selectedBank}
            <a
              class="primary-button"
              href={bankHref}
              aria-label={`Chuyển khoản qua ${selectedBank.shortName}`}
              bind:this={launchBankLink}
            >
              <Icon name="transfer" size={20} />
              <span>Chuyển khoản</span>
            </a>
          {:else}
            <button class="primary-button" type="button" aria-haspopup="dialog" disabled={!qrPayment} onclick={openBankChooser}>
              <Icon name="transfer" size={20} />
              <span>Chuyển khoản</span>
            </button>
          {/if}
        {/if}
      </div>
    </section>

    {#snippet bankName(bank: (typeof bankApps)[number])}
      <span class="transfer-bank-name">
        <span>{bank.shortName}</span>
        <small>{bank.fullName}</small>
      </span>
    {/snippet}

    <dialog class="transfer-bank-dialog" aria-labelledby="transfer-bank-heading" bind:this={bankDialog}>
      <header>
        <h3 id="transfer-bank-heading">Chọn ngân hàng</h3>
        <form method="dialog">
          <button class="transfer-bank-close" type="submit" aria-label="Đóng" title="Đóng"><Icon name="close" size={18} /></button>
        </form>
      </header>
      <input
        type="search"
        aria-label="Tìm ngân hàng"
        placeholder="Tìm ngân hàng"
        autocomplete="off"
        bind:this={bankSearchInput}
        bind:value={bankSearch}
      />
      <ul class="transfer-bank-list">
        {#each matchingBanks as app (app.scheme)}
          <li>
            <button type="button" aria-current={app.scheme === selectedBankScheme ? 'true' : undefined} onclick={() => chooseBank(app.scheme)}>
              {@render bankName(app)}
              {#if app.scheme === selectedBankScheme}<Icon name="check" size={18} />{/if}
            </button>
          </li>
        {:else}
          <li class="transfer-action-note" role="status">Không tìm thấy ngân hàng.</li>
        {/each}
      </ul>
    </dialog>
  </div>
{:else}
  <section class="payment-panel" bind:this={panel}>
    <header class="payment-head">
      <div>
        <h2>Mã chuyển khoản</h2>
        <p class="scan-instruction">
          {#if !entries.length}
            Chọn ít nhất một người để tạo mã.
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
      </div>
      {@render saveButton(false)}
    </header>
    <div class="payment-body">
      {@render qrFrame()}
      {@render paymentDetails()}
    </div>
    {@render paymentTotal()}
    {@render saveFeedback()}
  </section>
{/if}

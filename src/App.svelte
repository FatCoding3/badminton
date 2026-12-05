<script lang="ts">
  import { onMount, tick } from 'svelte'
  import Icon from './lib/Icon.svelte'
  import PaymentPanel from './lib/PaymentPanel.svelte'
  import SessionCard from './lib/SessionCard.svelte'
  import { paymentMemo, type PaymentEntry } from './lib/payment'
  import { dashboardSessions, fetchSheet, money, sessionDate, sheetEndpoint, type SheetData } from './lib/sheets'

  const base = import.meta.env.BASE_URL
  const transferUrl = `${base}transfer`
  const sheetLink = __GOOGLE_SHEET_DATA_LINK__
  const sourceHref = (() => {
    try {
      sheetEndpoint(sheetLink)
      return sheetLink
    } catch {
      return undefined
    }
  })()
  const selectionKey = 'badminton:selection'
  const onTransferRoute = () => location.pathname.replace(/\/$/, '') === transferUrl.replace(/\/$/, '')

  let transfer = $state(onTransferRoute())
  let data = $state<SheetData | null>(null)
  let selected = $state<string[]>(restoreSelection())
  let loading = $state(true)
  let error = $state('')
  let heading: HTMLHeadingElement | undefined = $state()

  const sessions = $derived(data?.sessions ?? [])
  const displayedSessions = $derived(dashboardSessions(sessions))
  const selectionOrder = $derived(new Map(selected.map((id, index) => [id, index])))
  const entries = $derived<PaymentEntry[]>(sessions.flatMap((session) => {
    const amount = session.share
    if (amount === null) return []
    return session.players.flatMap((player) => {
      const order = selectionOrder.get(player.id)
      if (player.paid || player.stt === null || order === undefined) return []
      return [{ id: player.id, name: player.name, stt: player.stt, date: session.date, amount, order }]
    })
  }))
  const memo = $derived(paymentMemo(entries, sessions))
  const total = $derived(entries.reduce((sum, entry) => sum + entry.amount, 0))
  const ready = $derived(data !== null && !error && !loading)

  function restoreSelection(): string[] {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(selectionKey) ?? '[]')
      return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : []
    } catch {
      return []
    }
  }

  function saveSelection(ids: string[]) {
    selected = ids
    try {
      sessionStorage.setItem(selectionKey, JSON.stringify(ids))
    } catch {
      // Selection is still available in the current page.
    }
  }

  function toggle(id: string) {
    saveSelection(selectionOrder.has(id) ? selected.filter((item) => item !== id) : [...selected, id])
  }

  async function load() {
    loading = true
    error = ''
    try {
      const next = await fetchSheet(sheetLink)
      const unpaid = new Set(next.sessions.flatMap((session) =>
        session.share === null ? [] : session.players.filter((player) => !player.paid && player.stt !== null).map((player) => player.id),
      ))
      saveSelection(selected.filter((id) => unpaid.has(id)))
      data = next
    } catch (failure) {
      error = failure instanceof Error && !['TypeError', 'TimeoutError', 'SyntaxError'].includes(failure.name)
        ? failure.message
        : 'Không thể kết nối với Google Sheets. Hãy kiểm tra kết nối và thử lại.'
    } finally {
      loading = false
    }
  }

  async function navigate(event: MouseEvent, target: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (location.pathname === target) return
    history.pushState(null, '', target)
    transfer = onTransferRoute()
    await tick()
    heading?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }

  onMount(() => {
    void load()
    const handlePopstate = () => { transfer = onTransferRoute() }
    window.addEventListener('popstate', handlePopstate)
    return () => window.removeEventListener('popstate', handlePopstate)
  })
</script>

<svelte:head>
  <title>{transfer ? 'Chuyển khoản · Sổ Cầu Lông' : 'Tổng hợp tiền cầu lông'}</title>
</svelte:head>

<header class="site-header">
  <div class="shell header-inner">
    <a class="brand" href={base} onclick={(event) => navigate(event, base)}>
      <span class="brand-icon"><Icon name="shuttle" size={25} /></span>
      <span>Sổ Cầu Lông</span>
    </a>
    <div class="source-actions">
      {#if sourceHref}
        <a class="source-pill" href={sourceHref} target="_blank" rel="noopener noreferrer" aria-label="Google Sheets (mở trong thẻ mới)">
          <Icon name="sheet" size={17} />
          <span>Google Sheets</span>
        </a>
      {/if}
      <button class="refresh-button" type="button" class:spinning={loading} disabled={loading} aria-label="Làm mới dữ liệu" title="Làm mới dữ liệu" onclick={load}>
        <Icon name="refresh" size={18} />
      </button>
    </div>
  </div>
</header>

{#snippet feedback()}
  {#if error}
    <div class="message-card message-error" role="alert">
      <Icon name="info" size={24} />
      <div><strong>Không tải được dữ liệu</strong><p>{error}</p></div>
      <button type="button" class="secondary-button" onclick={load}>Thử lại</button>
    </div>
  {:else if loading && !data}
    <div class="message-card" role="status">
      <Icon name="refresh" size={23} />
      <div><strong>Đang đọc Google Sheets…</strong><p>Đang tải các buổi chơi và thông tin nhận tiền.</p></div>
    </div>
  {/if}
{/snippet}

{#if transfer}
  <main class="shell transfer-page">
    <a class="back-link" href={base} onclick={(event) => navigate(event, base)}>Quay về</a>
    <h1 bind:this={heading} tabindex="-1">Trang thanh toán</h1>
    {@render feedback()}

    {#if data && entries.length}
      <section class="transfer-selection">
        <h2>Bạn đang trả cho</h2>
        <ul>
          {#each entries as entry (entry.id)}
            <li>
              <span class="transfer-calendar"><Icon name="calendar" size={18} /></span>
              <div>
                <strong>{entry.stt}. {entry.name}</strong>
                <span>{sessionDate(entry.date)}</span>
              </div>
              <strong class="entry-amount">{money(entry.amount)}</strong>
            </li>
          {/each}
        </ul>
      </section>
      <PaymentPanel {entries} {memo} receiving={data.receiving} {ready} transferPage />
    {:else if data}
      <div class="message-card">
        <Icon name="players" size={25} />
        <div><strong>Chưa có khoản nào được chọn</strong><p>Về trang tổng hợp và chọn người chơi bạn muốn thanh toán.</p></div>
      </div>
    {/if}
  </main>
{:else}
  <main class="shell dashboard">
    <section class="hero">
      <div class="hero-copy">
        <h1 bind:this={heading} tabindex="-1">Tổng hợp tiền<br class="mobile-break" /> cầu lông</h1>
        <p>Xin vui lòng kiểm tra số tiền và chọn người bạn muốn trả ở dưới.</p>
      </div>
    </section>

    <div class="dashboard-grid">
      <section class="sessions" aria-label="Danh sách buổi chơi" aria-busy={loading}>
        {@render feedback()}
        {#each displayedSessions as session (session.id)}
          <SessionCard {session} {selected} onToggle={toggle} />
        {:else}
          {#if data && !loading && !error}
            <div class="message-card"><Icon name="calendar" size={24} /><strong>Chưa có buổi chơi nào trong bảng tính.</strong></div>
          {/if}
        {/each}
      </section>

      <aside class="desktop-payment">
        <PaymentPanel {entries} {memo} receiving={data?.receiving ?? null} {ready} />
      </aside>
    </div>
  </main>

  <div class="mobile-checkout">
    <div class="mobile-total" aria-live="polite"><span>Tổng tiền</span><strong>{money(total)}</strong></div>
    {#if ready && entries.length}
      <a class="primary-button" href={transferUrl} onclick={(event) => navigate(event, transferUrl)}><Icon name="wallet" size={19} /> Thanh toán</a>
    {:else}
      <button class="primary-button" type="button" disabled><Icon name="wallet" size={19} /> Thanh toán</button>
    {/if}
  </div>
{/if}

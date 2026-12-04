<script lang="ts">
  import Icon from './Icon.svelte'
  import { money, sessionDate, sheetMoney, type Player, type Session } from './sheets'

  let { session, selected, onToggle }: { session: Session; selected: string[]; onToggle: (id: string) => void } = $props()
  let expanded = $state(false)
  const paidCount = $derived(session.players.filter((player) => player.paid).length)
  const complete = $derived(session.players.length > 0 && paidCount === session.players.length)
  const detailsId = $derived(`costs-${session.id}`)
  const quantity = new Intl.NumberFormat('vi-VN')
</script>

{#snippet playerLabel(player: Player)}
  <span title={player.stt === null ? 'Thiếu STT trong Google Sheets' : undefined}>
    {player.stt === null ? player.name : `${player.stt}. ${player.name}`}
  </span>
{/snippet}

<article class="session-card">
  <header class="session-head">
    <div class="session-date">
      <span class="date-icon"><Icon name="calendar" size={22} /></span>
      <div>
        <h2>{sessionDate(session.date)}</h2>
        <p>{session.players.length} người chơi</p>
      </div>
    </div>
    <span class="session-status" class:complete>
      <span class="status-dot"></span>
      {complete ? 'Đã hoàn tất' : `${paidCount}/${session.players.length} đã trả`}
    </span>
  </header>

  <button class="disclosure" class:expanded type="button" aria-controls={detailsId} aria-expanded={expanded} onclick={() => expanded = !expanded}>
    <span>Chi tiết chi phí</span><span class="disclosure-icon"><Icon name="chevron" size={17} /></span>
  </button>

  <div class="cost-details" class:expanded id={detailsId}>
    <section class="cost">
      <h3><Icon name="court" size={17} /> Tiền sân</h3>
      <table>
        <thead><tr><th scope="col">Đơn giá / giờ</th><th scope="col">Số sân</th><th scope="col">Số giờ</th></tr></thead>
        <tbody>
          {#each session.courts as item}
            <tr><td>{sheetMoney(item.rate)}</td><td>{quantity.format(item.courts)}</td><td>{quantity.format(item.hours)}</td></tr>
          {:else}
            <tr><td colspan="3">—</td></tr>
          {/each}
        </tbody>
      </table>
      <div class="cost-total"><span>Tổng</span><strong>{money(session.courtTotal)}</strong></div>
    </section>

    <section class="cost">
      <h3><Icon name="shuttle" size={17} /> Tiền cầu</h3>
      <table>
        <thead><tr><th scope="col">Đơn giá / quả</th><th scope="col">Số cầu</th></tr></thead>
        <tbody>
          {#each session.shuttles as item}
            <tr><td>{sheetMoney(item.rate)}</td><td>{quantity.format(item.quantity)}</td></tr>
          {:else}
            <tr><td colspan="2">—</td></tr>
          {/each}
        </tbody>
      </table>
      <div class="cost-total"><span>Tổng</span><strong>{money(session.shuttleTotal)}</strong></div>
    </section>
  </div>

  <div class="share">
    <span><Icon name="wallet" size={18} /> Chia đầu người</span>
    <strong>{session.share === null ? '—' : money(session.share)}</strong>
  </div>

  {#if session.players.length}
    <div class="players-heading">
      <h3>Người chơi</h3>
      {#if !complete && session.share !== null}<span>Chọn người chưa trả</span>{/if}
    </div>
    <ul class="players-list">
      {#each session.players as player (player.id)}
        <li>
          {#if player.paid}
            <div class="player paid">
              {@render playerLabel(player)}
              <span class="paid-mark" title="Đã trả"><Icon name="check" size={14} /><span class="sr-only">Đã trả</span></span>
            </div>
          {:else}
            <label class="player selectable" class:chosen={selected.includes(player.id)}>
              {@render playerLabel(player)}
              <input type="checkbox" checked={selected.includes(player.id)} disabled={session.share === null || player.stt === null} onchange={() => onToggle(player.id)} />
            </label>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</article>

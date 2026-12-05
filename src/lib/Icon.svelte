<script lang="ts">
  let { name, size = 20 }: { name: string; size?: number } = $props()
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  {#if name === 'shuttle'}
    <path d="m8.9 14.4 4.7 4.7a3.3 3.3 0 0 1-4.7 4.7l-4.7-4.7 4.7-4.7Z" transform="translate(1 -3)"/>
    <path d="m6 16 2.4-8.8 9-4.2-.5 5.1 4.5-.2-3.4 8.4-5.3 2.2M9.1 13l7.8-4.9M11.8 15.5l6.2.8M9.1 13l-.7-5.8"/>
  {:else if name === 'calendar'}
    <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>
  {:else if name === 'court'}
    <rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14M3 9h18M3 15h18"/>
  {:else if name === 'players'}
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.3a4 4 0 0 1 0 7.4"/><circle cx="9" cy="7" r="4"/>
  {:else if name === 'check'}
    <path d="m5 12 4 4L19 6"/>
  {:else if name === 'chevron'}
    <path d="m6 9 6 6 6-6"/>
  {:else if name === 'close'}
    <path d="m6 6 12 12M18 6 6 18"/>
  {:else if name === 'qr'}
    <rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><path d="M14 14h3v3h-3zm7 0v3m-7 4h3m4 0h.01"/>
  {:else if name === 'download'}
    <path d="M12 3v12m-4-4 4 4 4-4M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>
  {:else if name === 'transfer'}
    <path d="M4 8h16m-4-4 4 4-4 4M20 16H4m4-4-4 4 4 4"/>
  {:else if name === 'sheet'}
    <path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10Zm0 0v7h7"/><path d="M8 13h8v5H8zm4 0v5"/>
  {:else if name === 'refresh'}
    <path d="M20 7V3m0 4h-4m4 0a8 8 0 0 0-14-1L4 8m0 9v4m0-4h4m-4 0a8 8 0 0 0 14 1l2-2"/>
  {:else if name === 'loader'}
    <path d="M21 12a9 9 0 1 1-9-9"/>
  {:else if name === 'info'}
    <circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>
  {:else if name === 'wallet'}
    <path d="M20 8V6a2 2 0 0 0-2-2H6a3 3 0 0 0-3 3v11a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-2M3 7a2 2 0 0 0 2 2h15a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a3.5 3.5 0 0 1 0-7m1 3.5h.01"/>
  {/if}
</svg>

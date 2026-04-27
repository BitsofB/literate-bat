<script>
  import Router from 'svelte-spa-router'
  import Upload from './routes/Upload.svelte'
  import Results from './routes/Results.svelte'

  const routes = {
    '/': Upload,
    '/results': Results,
  }
</script>

<button
  id="scrollToTopBtn"
  class="scroll-to-top"
  title="Back to Top"
  on:click={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
>↑</button>

<Router {routes} />

<div class="creator-badge">Created by Yuto Kobayashi</div>

<svelte:window on:scroll={() => {
  const btn = document.getElementById('scrollToTopBtn')
  if (btn) btn.classList.toggle('visible', window.scrollY > 300)
}} />
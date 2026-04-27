<script>
  import { createEventDispatcher } from 'svelte'

  const dispatch = createEventDispatcher()

  export let processing = false

  let isDragOver = false

  function handleDrop(e) {
    e.preventDefault()
    isDragOver = false
    if (e.dataTransfer.files.length > 0) {
      dispatch('files', Array.from(e.dataTransfer.files))
    }
  }

  function handleFileInput(e) {
    if (e.target.files.length > 0) {
      dispatch('files', Array.from(e.target.files))
      e.target.value = ''
    }
  }

  function handleClick() {
    document.getElementById('dropZoneInput').click()
  }
</script>

<div
  class="drop-zone"
  class:dragover={isDragOver}
  class:processing
  on:click={handleClick}
  on:dragover|preventDefault={() => (isDragOver = true)}
  on:dragleave={() => (isDragOver = false)}
  on:drop={handleDrop}
  role="button"
  tabindex="0"
  on:keydown={e => e.key === 'Enter' && handleClick()}
>
  <div style="font-size: 4em; margin-bottom: 20px;">📁</div>
  <p><strong>Drop log files here</strong> or click to select</p>
  <p style="color: #666; font-size: 0.9em;">Supports .log, .txt, .csv — multiple files OK</p>
  <input
    type="file"
    id="dropZoneInput"
    accept=".log,.txt,.csv"
    multiple
    style="display: none"
    on:change={handleFileInput}
  />
</div>
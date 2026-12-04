<!--
	"About" pill button that opens the About page (Contentful Page, slug "about") in a modal.
	Colors come from the inherited --era-color custom property (falls back to grey).
	Pass `page` as returned by $lib/server/contentful-page: { title, body (HTML) }.
	Bind `button` to get the button element, e.g. to move it into a Mapbox control (MapsMapbox).
-->
<script>
	/** @type {{ page: { title: string, body: string }, button?: HTMLButtonElement }} */
	let { page, button = $bindable() } = $props();

	/** @type {HTMLDialogElement} */
	let dialog;

	function open() {
		dialog.showModal();
	}

	function close() {
		dialog.close();
	}

	// Close when clicking the backdrop (the dialog element itself, outside its inner panel)
	/** @param {MouseEvent} event */
	function onDialogClick(event) {
		if (event.target === dialog) close();
	}
</script>

<button bind:this={button} class="about-button" type="button" onclick={open} aria-haspopup="dialog">
	{page.title}
</button>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog class="about-dialog" bind:this={dialog} onclick={onDialogClick} aria-labelledby="about-dialog-title">
	<div class="about-panel">
		<button class="about-close" type="button" onclick={close} aria-label="Close">×</button>
		<h1 id="about-dialog-title">{page.title}</h1>
		<div class="about-body">
			{@html page.body}
		</div>
	</div>
</dialog>

<style>
	/* Figma: 84 x 48 pill, radius 26, padding 13/16, Helvetica Neue Bold 18/100%, fill at 75%.
	   Sized in em so the parent's font-size scales it (see chapter page footer). */
	.about-button {
		box-sizing: border-box;
		height: 2.667em;
		min-width: 4.667em;
		padding: 0.722em 0.889em;
		border: none;
		border-radius: 1.444em;
		background-color: color-mix(in srgb, var(--era-color, grey) 75%, transparent);
		color: white;
		font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
		font-weight: 700;
		font-size: 1em;
		line-height: 1;
		cursor: pointer;
	}

	/* :not(:disabled) so this outranks Mapbox's `.mapboxgl-ctrl button:not(:disabled):hover` */
	.about-button:not(:disabled):hover,
	.about-button:focus-visible {
		background-color: var(--era-color, grey);
	}

	/* Explicit centering: a global reset was zeroing the browser's default dialog margin */
	.about-dialog {
		position: fixed;
		inset: 0;
		margin: auto;
		width: min(900px, calc(100vw - 30px));
		max-height: calc(100vh - 60px);
		padding: 0;
		border: none;
		border-radius: 8px;
		font-family: 'Public Sans', sans-serif;
		font-size: 20px;
	}

	.about-dialog::backdrop {
		background-color: rgba(0, 0, 0, 0.5);
	}

	.about-panel {
		position: relative;
		padding: 30px 5% 40px;
	}

	.about-close {
		position: absolute;
		top: 10px;
		right: 14px;
		border: none;
		background: none;
		font-size: 2em;
		line-height: 1;
		color: var(--era-color, grey);
		cursor: pointer;
	}

	h1 {
		margin: 0 0 30px;
		font-size: 2em;
		font-weight: 600;
		line-height: 1;
		color: var(--era-color, grey);
	}

	.about-body :global(h2),
	.about-body :global(h3),
	.about-body :global(h4) {
		color: var(--era-color, grey);
		font-weight: 600;
		margin: 40px 0 0.5rem;
	}

	.about-body :global(p) {
		font-size: 1em;
		line-height: 1.5em;
		font-weight: 100;
		color: #212121;
		margin: 0 0 1rem;
	}

	.about-body :global(.figure) {
		margin: 0;
		padding: 40px 0;
	}

	.about-body :global(.figure-img) {
		max-width: 100%;
		height: auto;
	}

	.about-body :global(.figure-caption) {
		color: black;
		font-size: 0.7em;
		font-weight: 200;
	}

	@media (max-width: 767px) {
		.about-dialog {
			font-size: 16px;
		}
	}
</style>

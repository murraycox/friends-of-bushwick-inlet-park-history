<script lang="ts">
	/*
	 * The body of a chapter (era label, title, headline image and rich-text content), shared by
	 * the standalone chapter route and the chapter panel on the map.
	 *
	 * Sizing is driven by CSS custom properties so each host can tune it without overriding
	 * selectors here (defaults reproduce the standalone chapter page):
	 *   --chapter-font-size       base font size (default: inherited)
	 *   --chapter-figure-spacing  vertical space around figures (default: 80px)
	 *   --chapter-text-inset      left/right inset for text blocks (default: 5%)
 *   --chapter-paragraph-spacing  space after paragraphs (default: 1rem)
	 *
	 * Side-by-side images switch from stacked to a row based on the width of this component
	 * (container query), not the viewport, so they lay out sensibly in a narrow floating panel.
	 */
	import captionToHtml from '$lib/caption-to-html';

	interface Props {
		chapter: any;
		eraID?: string | null;
	}

	let { chapter, eraID = null }: Props = $props();
</script>

<div class="chapter-content-container">
	<article class="chapter-content {eraID ? `era-${eraID}` : ''}">
		<header class="chapter-context">
			<div class="chapter-era-label">
				{chapter.era?.name ?? ''}
			</div>
			<h1>{chapter.name}</h1>
		</header>
		{#if chapter.headlineImage}
			<figure class="figure chapter-headline-figure">
				<img
					src={chapter.headlineImage.url}
					class="figure-img"
					alt={chapter.headlineImage.title}
				/>
				<figcaption class="figure-caption">
					{@html captionToHtml(chapter.headlineImage.description)}
				</figcaption>
			</figure>
		{/if}
		<div class="chapter-body">
			{@html chapter.content}
		</div>
	</article>
</div>

<style>
	.chapter-content-container {
		container-type: inline-size;
		container-name: chapter;
	}

	.chapter-content {
		font-family: 'Public Sans', sans-serif;
		font-size: var(--chapter-font-size, 1em);
	}

	.chapter-context {
		margin-top: 25px;
		margin-bottom: 30px;
	}

	.chapter-context h1 {
		line-height: 1;
	}

	.chapter-era-label {
		line-height: 1;
		font-size: 0.8em;
	}

	.chapter-content :global(h1) {
		font-size: 2em;
		font-weight: 600;
	}

	.chapter-content :global(h2) {
		color: #4e4e4e;
		font-size: 1.5em;
		font-weight: 600;
	}

	.chapter-body {
		margin: 0 var(--chapter-text-inset, 5%);
	}

	.chapter-content :global(p) {
		font-size: 1em;
		line-height: 1.5em;
		font-weight: 100;
		color: #212121;
	}

	.chapter-content :global(p),
	.chapter-content :global(h2),
	.chapter-content :global(h3),
	.chapter-content :global(h4) {
		margin: 0 var(--chapter-text-inset, 5%);
		margin-bottom: 0.5rem;
	}

	.chapter-content :global(p) {
		margin-bottom: var(--chapter-paragraph-spacing, 1rem);
	}

	.chapter-content :global(h2),
	.chapter-content :global(h3),
	.chapter-content :global(h4) {
		margin-top: 40px;
	}

	.chapter-content :global(h2:has(+ .figure)),
	.chapter-content :global(h3:has(+ .figure)),
	.chapter-content :global(h4:has(+ .figure)) {
		margin-left: 0;
		margin-right: 0;
	}

	.chapter-content :global(.figure) {
		padding-bottom: var(--chapter-figure-spacing, 80px);
	}

	.chapter-body :global(.figure) {
		padding-top: var(--chapter-figure-spacing, 80px);
	}

	.chapter-body :global(h2 + .figure),
	.chapter-body :global(h3 + .figure),
	.chapter-body :global(h4 + .figure) {
		padding-top: 0;
	}

	.chapter-content :global(.figure-caption) {
		text-align: left !important;
		color: black;
		font-size: 0.7em;
		font-weight: 200;
	}

	.chapter-content :global(.figure-img) {
		max-width: 100%;
		height: auto;
	}

	.chapter-content :global(.side-by-side-image) {
		width: 100%;
		display: flex;
		flex-direction: column;
	}

	.chapter-body :global(.side-by-side-image .figure) {
		width: 100%;
		padding-top: 0;
	}

	.chapter-body :global(.side-by-side-image .figure:first-child) {
		padding-top: var(--chapter-figure-spacing, 80px);
	}

	@container chapter (min-width: 500px) {
		.chapter-content :global(.side-by-side-image) {
			flex-direction: row;
		}

		.chapter-content :global(.side-by-side-image .figure) {
			margin-left: 5px;
			margin-right: 5px;
		}

		.chapter-content :global(.side-by-side-image .figure:first-child) {
			margin-left: 0;
		}

		.chapter-content :global(.side-by-side-image .figure:last-child) {
			margin-right: 0;
		}

		.chapter-body :global(.side-by-side-image) {
			padding-top: var(--chapter-figure-spacing, 80px);
		}

		.chapter-body :global(.side-by-side-image .figure:first-child) {
			padding-top: 0;
		}
	}

	/* Era colors for the context label and headings */
	.era-pre-1600s .chapter-context,
	.era-pre-1600s :global(h1),
	.era-pre-1600s :global(h2),
	.era-pre-1600s :global(h3),
	.era-pre-1600s :global(h4) {
		color: var(--color-era-1);
	}

	.era-early-european-settlement .chapter-context,
	.era-early-european-settlement :global(h1),
	.era-early-european-settlement :global(h2),
	.era-early-european-settlement :global(h3),
	.era-early-european-settlement :global(h4) {
		color: var(--color-era-2);
	}

	.era-urban-industrial .chapter-context,
	.era-urban-industrial :global(h1),
	.era-urban-industrial :global(h2),
	.era-urban-industrial :global(h3),
	.era-urban-industrial :global(h4) {
		color: var(--color-era-3);
	}

	.era-deindustrialization .chapter-context,
	.era-deindustrialization :global(h1),
	.era-deindustrialization :global(h2),
	.era-deindustrialization :global(h3),
	.era-deindustrialization :global(h4) {
		color: var(--color-era-4);
	}

	.era-the-future .chapter-context,
	.era-the-future :global(h1),
	.era-the-future :global(h2),
	.era-the-future :global(h3),
	.era-the-future :global(h4) {
		color: var(--color-era-5);
	}
</style>

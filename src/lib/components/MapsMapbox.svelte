<script lang="ts">
	// import IntersectionObserver from './IntersectionObserver.svelte';

	import { createEventDispatcher, onMount, onDestroy, tick } from 'svelte';

	import { preloadData } from '$app/navigation';
	import { base } from '$app/paths';

	import ChapterContent from '$lib/components/ChapterContent.svelte';

	import narrativeMaximizeIcon from '$lib/images/icons/narrative-maximize.svg';
	import narrativeMinimizeIcon from '$lib/images/icons/narrative-minimize.svg';

	import NavErasButton from '$lib/components/NavErasButton.svelte';
	import AboutDialog from '$lib/components/AboutDialog.svelte';

	import { geoAlbers, geoMercator, geoPath } from 'd3';
	import * as d3 from 'd3';

	import mapboxgl from 'mapbox-gl';
	//const {Map} = pkg;

	import 'mapbox-gl/dist/mapbox-gl.css';


	const mapboxPublicToken = import.meta.env.VITE_MAPBOX_PUBLIC_TOKEN;

	let map;
	let mapContainer: HTMLElement | undefined = $state();
	let lng, lat, zoom;

	const addedLayers = [];

	// h- layers stay visibility:'visible' at all times (see onNavigate) so Mapbox GL fetches
	// their tile data as soon as the view loads instead of only on first hover, which otherwise
	// causes a pop-in delay the first time a chapter is highlighted. This filter matches no
	// chapter, so nothing renders until a real chapter filter is applied on hover.
	const HIDE_ALL_CHAPTERS_FILTER = ['==', ['get', 'chapter'], '__no_chapter_selected__'];

	lng = -73.94;
	lat = 40.72;
	zoom = 12;

	import { onScroll } from '$lib/on-scroll';

	import styles from '$lib/styles.js';

	let { story, about = null, initialViewID = 'intro', initialEraID = null, initialChapterID = null } = $props();

	/** About button element (from AboutDialog), moved into a bottom-right Mapbox control */
	let aboutButton = $state(/** @type {HTMLButtonElement | undefined} */ (undefined));

	const dispatch = createEventDispatcher();

	export function onChapterMouseOver(event) {
		console.log('MapsMapbox:onChapterMouseOver(event:' + JSON.stringify(event.detail) + ')');
		//change style of features associated with the chapter, if it's on the screen
		// map.setFeatureState(
		//     {
		//         source: 'era_1_labels',
		//         sourceLayer: 'era_1_labels',
		//         id: 5,
		//     },
		//     {hover: true}
		// );

		// map.setFilter(
		//     'pre-1600s-era-1-labels',
		//     ['==', 'chapter', event.detail.id]
		// ); //e.g. 'the-creek'

		story.views[activeViewID].mapbox?.layers?.forEach((layer) => {
			if (layer.id.substring(0, 2) == 'h-') {
				console.log(`Sending hover vibes to layer ${layer.id}`);
				map.setFilter(`${activeViewID}-${layer.id}`, [
					'match',
					['get', 'chapter'],
					[event.detail.id],
					true,
					false
				]);
			}
		});
	}

	export function onChapterMouseLeave(event) {
		console.log('Maps:onChapterMouseLeave(event:' + JSON.stringify(event.detail) + ')');

		story.views[activeViewID].mapbox?.layers?.forEach((layer) => {
			if (layer.id.substring(0, 2) == 'h-') {
				console.log(`Removing hover vibes from layer ${layer.id}`);
				// h- layers are always visibility:'visible' (see onNavigate); hide by filter instead.
				map.setFilter(`${activeViewID}-${layer.id}`, HIDE_ALL_CHAPTERS_FILTER);
			}
		});
	}

	function logInteractiveLayerChapters(viewID, eraID) {
		const layers = story.views[viewID]?.mapbox?.layers;
		if (!layers) return;

		const hLayers = layers.filter((layer) => layer.sourceId && layer.id.substring(0, 2) === 'h-');
		if (hLayers.length === 0) return;

		const validChapterIds = eraID ? Object.keys(story.eras[eraID]?.chapters ?? {}) : [];

		hLayers.forEach((layer) => {
			const sourceLayerName = layer['source-layer'];
			const features = map.querySourceFeatures(sourceLayerName, { sourceLayer: sourceLayerName });

			const rows = features.map((feature) => {
				const chapter = feature.properties?.chapter ?? '(none)';
				return {
					featureId: feature.id,
					chapter,
					knownChapter: validChapterIds.includes(chapter)
				};
			});

			console.log(
				`🐛 h-layer "${layer.id}" (view: ${viewID}): ${features.length} features loaded. Valid chapters for era "${eraID}": ${validChapterIds.join(', ')}`
			);
			console.table(rows);
		});
	}

	export function onNavigate(event) {
		console.log(`Maps:onNavigate(event:${JSON.stringify(event.detail)})`);

		const nextChapterID = event.detail.chapterID ?? null;
		const previousChapterID = activeChapterID;

		// Opening, closing or switching chapters within the same era view leaves the map exactly
		// as the reader left it (layers, position). Only a real view change, the first navigate,
		// or re-selecting the current era view (which re-fits the map) does the map work below.
		const skipMapUpdate =
			hasNavigated &&
			event.detail.viewID == activeViewID &&
			(nextChapterID || previousChapterID);

		hasNavigated = true;

		//console.log(`story: ${JSON.stringify(story)}`);
		//Updating the current view should automatically change the visibility of the maps?
		//activeView = story.eras[event.detail.id].view;
		const viewChanged = activeViewID !== event.detail.viewID;
		activeViewID = event.detail.viewID;
		activeEraID = event.detail.eraID;
		activeStopID = null; //until we move through the story

		setActiveChapter(nextChapterID);

		if (skipMapUpdate) return;
		// Change the style of the map?
		// if (story.views[activeViewID].mapbox)
		//     map.setStyle(story.views[activeViewID].mapbox.style);

		// Get the Mapbox style for this viee

		// Get all of the Mapbox layers for this style
		addedLayers.forEach((addedLayer) => {
			map.setLayoutProperty(addedLayer, 'visibility', 'none');
		});
		if (story.views[activeViewID].mapbox && story.views[activeViewID].mapbox.layers) {
			let debugMapboxLayersForActiveView = '';
			story.views[activeViewID].mapbox.layers.forEach((layer) => {
				if (layer.sourceId) {
					if (layer.visibility != 'none') {
						if (
							layer.id.substring(0, 2) == 'h-' ||
							!layer.layout ||
							(layer.layout && layer.layout.visibility != 'none')
						) {
							debugMapboxLayersForActiveView += layer['source-layer'] + '\n';
							if (!map.getSource(layer['source-layer'])) {
								const newSource = {
									type: 'vector',
									url: `mapbox://${layer.sourceId}` //era_3_polys"
								};
								map.addSource(layer['source-layer'], newSource);
								console.log(`Adding source:${JSON.stringify(newSource)}`);
							}
							if (!map.getLayer(`${activeViewID}-${layer.id}`)) {
								const newLayer = {
									id: `${activeViewID}-${layer.id}`,
									source: layer['source-layer'],
									'source-layer': layer['source-layer'],
									type: layer.type,
									paint: layer.paint,
									filter: layer.filter ? layer.filter : true
								};
								if (layer.layout) newLayer.layout = layer.layout;
								console.log(newLayer);
								map.addLayer(newLayer);
								addedLayers.push(`${activeViewID}-${layer.id}`);
							}
							if (layer.id.substring(0, 2) != 'h-') {
								map.setLayoutProperty(
									`${activeViewID}-${layer.id}`,
									'visibility',
									layer.visibility
								); //should be 'visible', but may be hidden in the MapBox style?
							} else {
								// Force visible (ignoring whatever the Mapbox style says) so tiles load
								// eagerly; hide by filter instead. Runs on every navigate, including
								// revisits, since re-navigating hides all previously added layers above.
								map.setLayoutProperty(`${activeViewID}-${layer.id}`, 'visibility', 'visible');
								map.setFilter(`${activeViewID}-${layer.id}`, HIDE_ALL_CHAPTERS_FILTER);
							}
						}
					}
				}
			});
			console.log(`Mapbox Layers for View ${activeViewID}:\n${debugMapboxLayersForActiveView}`);
		}

		map.once('idle', () => logInteractiveLayerChapters(activeViewID, activeEraID));

		// Move the map
		if (story.views[activeViewID].extent) {
			moveMap(story.views[activeViewID].extent);
		}

		// Stops are re-evaluated from the top once the narrative scroll resets
		// (see the activeViewID $effect below).
		activeStopIndex = -1;
		lastNarrativeScrollTop = 0;

		// Same view (e.g. initial load once the map is ready): the scroll-reset
		// effect won't re-run, so evaluate the stops here.
		if (!viewChanged) tick().then(updateActiveStop);
	}

	let refs = [];
	let interactiveMap;
	let svgMap;
	let gMap;

	let mapWidth;
	let mapHeight;

	// let zoom;

	let activeViewID = $state(initialViewID);
	let activeEraID = $state(initialEraID);
	let activeStopID = $state(null);

	let storyNarrative: HTMLElement | null = $state(null); // This variable will hold the reference

	let hasNavigated = false;

	/*
	 * Narrative panel modes:
	 *   floating  - the original panel floating over the map (map stays interactive)
	 *   minimized - collapsed to its title
	 *   expanded  - chapters only: takes up most of the screen, map blurred and inert behind it
	 */
	let panelMode = $state(initialChapterID ? 'expanded' : 'floating');

	let isNarrativeMinimized = $derived(panelMode == 'minimized');

	// Switching to or from expanded changes the panel's size in one step (no geometry
	// transition), so the reading position can be restored straight after layout.
	let isPanelResizeInstant = $state(false);

	async function setPanelMode(mode) {
		if (mode == panelMode) return;

		console.log(`Maps:setPanelMode(${panelMode} -> ${mode})`);

		const scrollRatio = getNarrativeScrollRatio();

		isPanelResizeInstant = mode == 'expanded' || panelMode == 'expanded';
		panelMode = mode;

		await tick();

		if (narrativeViewport && mode != 'minimized') {
			narrativeViewport.scrollTop = scrollRatio * getNarrativeMaxScrollTop();
			checkNarrativeScroll();
		}
	}

	function getNarrativeScrollRatio() {
		const maxScrollTop = getNarrativeMaxScrollTop();

		return narrativeViewport && maxScrollTop > 0 ? narrativeViewport.scrollTop / maxScrollTop : 0;
	}

	function toggleNarrativeSize() {
		setPanelMode(isNarrativeMinimized ? 'floating' : 'minimized');
	}

	function onWindowKeydown(event) {
		if (event.key == 'Escape' && panelMode == 'expanded') setPanelMode('floating');
	}

	/*
	 * Chapters
	 */
	let activeChapterID = $state(initialChapterID);

	let activeChapter = $derived(
		activeEraID && activeChapterID ? (story.eras[activeEraID]?.chapters?.[activeChapterID] ?? null) : null
	);

	// The chapter route's load data (chapter, lastChapter, nextChapter, ...), loaded on demand.
	let chapterData = $state<any>(null);
	let chapterLoadError = $state<string | null>(null);

	const chapterDataCache = new Map();
	let chapterLoadToken = 0;
	let chapterLoadingLink: string | null = null;

	function setActiveChapter(chapterID) {
		const chapter =
			activeEraID && chapterID ? (story.eras[activeEraID]?.chapters?.[chapterID] ?? null) : null;

		activeChapterID = chapter ? chapterID : null;

		if (chapter) {
			// Chapters always open expanded, including when re-selected from the timeline or map.
			setPanelMode('expanded');
			loadChapter(chapter);
		} else {
			chapterLoadToken++;
			chapterLoadingLink = null;
			chapterData = null;
			chapterLoadError = null;

			if (panelMode == 'expanded') setPanelMode('floating');
		}
	}

	async function loadChapter(chapter) {
		const link = chapter.link;

		if (chapterDataCache.has(link)) {
			chapterLoadToken++;
			chapterLoadingLink = null;
			chapterData = chapterDataCache.get(link);
			chapterLoadError = null;

			return;
		}

		// Already loading this chapter (e.g. the same navigation arriving via goto and hashchange).
		if (chapterLoadingLink == link) return;

		const token = ++chapterLoadToken;
		chapterLoadingLink = link;

		chapterData = null;
		chapterLoadError = null;

		console.log(`Maps:loadChapter(${link})`);

		try {
			// Runs the chapter route's own load (the prerendered data in a static build), so the
			// map shares one source of chapter content with the standalone chapter pages.
			const result = await preloadData(`${base}${link}`);

			if (token != chapterLoadToken) return;

			chapterLoadingLink = null;

			if (result.type == 'loaded' && result.status == 200) {
				const data = { ...result.data, link };

				chapterDataCache.set(link, data);
				chapterData = data;
			} else {
				console.log(`Maps:loadChapter(${link}): unexpected result`, result);
				chapterLoadError = 'This chapter could not be loaded.';
			}
		} catch (error) {
			if (token != chapterLoadToken) return;

			chapterLoadingLink = null;
			console.log(`Maps:loadChapter(${link}): failed`, error);
			chapterLoadError = 'This chapter could not be loaded.';
		}
	}

	let projection;

	let isLoading = true;

	const ZOOM_DURATION = 4500;

	/*
	 * View style sprites. The map is created with the base style, so only the base style's
	 * sprite is loaded; pattern/icon images that exist only in a view's own Mapbox style
	 * (e.g. dots_2_larger_green, water_green_3) would otherwise be missing and their layers
	 * draw nothing. We preload each view style's @2x sprite before the map is 'ready', then
	 * supply images synchronously from 'styleimagemissing' (adding them asynchronously
	 * doesn't reliably redraw tiles that were already rendered without them).
	 */
	type LoadedSprite = { index: Record<string, any>; context: CanvasRenderingContext2D };
	const viewSprites = new Map<string, LoadedSprite>();

	// mapbox://sprites/{owner}/{styleId}/{hash} -> https://api.mapbox.com/styles/v1/{owner}/{styleId}/{hash}/sprite@2x.{ext}
	function spriteURL(sprite: string, extension: 'json' | 'png') {
		const path = sprite.replace(/^mapbox:\/\/sprites\//, '');
		return `https://api.mapbox.com/styles/v1/${path}/sprite@2x.${extension}?access_token=${mapboxPublicToken}`;
	}

	async function loadSprite(sprite: string): Promise<LoadedSprite> {
		const [indexResponse, imageResponse] = await Promise.all([
			fetch(spriteURL(sprite, 'json')),
			fetch(spriteURL(sprite, 'png'))
		]);
		if (!indexResponse.ok || !imageResponse.ok) {
			throw new Error(`HTTP ${indexResponse.status}/${imageResponse.status}`);
		}
		const index = await indexResponse.json();
		const bitmap = await createImageBitmap(await imageResponse.blob());

		const canvas = document.createElement('canvas');
		canvas.width = bitmap.width;
		canvas.height = bitmap.height;
		const context = canvas.getContext('2d', { willReadFrequently: true });
		if (!context) throw new Error('no 2d canvas context');
		context.drawImage(bitmap, 0, 0);

		return { index, context };
	}

	async function loadViewSprites() {
		const views = Object.values(story.views).filter((view: any) => view.mapbox?.sprite);

		await Promise.all(
			views.map(async (view: any) => {
				try {
					viewSprites.set(view.id, await loadSprite(view.mapbox.sprite));
				} catch (err) {
					console.error(`MapsMapbox: could not load sprite for view ${view.id}`, err);
				}
			})
		);
	}

	function onStyleImageMissing({ id }: { id: string }) {
		if (!id || map.hasImage(id)) return;

		// Prefer the active view's own sprite, then fall back to any other view's.
		const spriteViewIDs = [activeViewID, ...[...viewSprites.keys()].filter((v) => v !== activeViewID)];

		for (const viewID of spriteViewIDs) {
			const sprite = viewSprites.get(viewID);
			const icon = sprite?.index[id];
			if (!icon) continue;

			const imageData = sprite.context.getImageData(icon.x, icon.y, icon.width, icon.height);
			map.addImage(id, imageData, { pixelRatio: icon.pixelRatio ?? 2, sdf: icon.sdf ?? false });
			console.log(`MapsMapbox: added missing image "${id}" from ${viewID} sprite`);
			return;
		}

		console.warn(`MapsMapbox: image "${id}" not found in any view style sprite`);
	}

	onMount(() => {
		// Start fetching a deep-linked chapter straight away rather than waiting for the map.
		if (initialChapterID) setActiveChapter(initialChapterID);

		const initialState = { lng: lng, lat: lat, zoom: zoom };

		console.log(story);
		/* Start with the intro view style */
		map = new mapboxgl.Map({
			container: mapContainer as HTMLElement,
			accessToken: mapboxPublicToken,
			style: story.baseMap.mapbox.style, //'mapbox://styles/fbip/cm03wuvt700av01qve4td1x0q', //story.views.intro.mapbox.style, // `mapbox://styles/fbip/clyhpvk0l01mp01qohk3w15tr`,
			center: [initialState.lng, initialState.lat],
			zoom: initialState.zoom,
			// Keep the map on North Brooklyn: no panning or zooming out beyond this box. It
			// covers every view/stop extent in story.json, with extra room to the east so
			// fitBounds can still shift extents left of the narrative panel.
			maxBounds: MAX_BOUNDS,
			logoPosition: 'bottom-right'
		});

		// Put the About button in a bottom-right Mapbox control. Mapbox stacks bottom controls
		// added later above earlier ones, so it sits directly above the Mapbox logo with the
		// same right margin, and stays there however the attribution resizes.
		if (aboutButton) {
			const button = aboutButton;
			map.addControl(
				{
					onAdd() {
						const container = document.createElement('div');
						container.className = 'mapboxgl-ctrl about-ctrl';
						container.appendChild(button);
						return container;
					},
					onRemove() {}
				},
				'bottom-right'
			);
		}

		map.on('styleimagemissing', onStyleImageMissing);

		map.on('load', async function () {
			// View layers are only added on navigate (after 'ready'), so make sure their
			// images are available before then. A failed sprite just leaves its images missing.
			await loadViewSprites();

			console.log('MapsMapbox: map loaded');

			dispatch('ready');
		});
	});

	/*
	 * Narrative "stops" (intro view): each stop is tied to a heading in the
	 * narrative by its text. The active stop is worked out from the scroll
	 * position on every scroll/resize, rather than from headings entering view:
	 *  - at the very top: the first stop
	 *  - at the very bottom: the last stop
	 *  - scrolling down: a stop activates once its heading passes a line near
	 *    the top of the panel (STOP_TOP_LINE)
	 *  - scrolling up: we step back to the previous stop once the current
	 *    stop's heading drops below a line near the bottom (STOP_BOTTOM_LINE)
	 * Within the last screenful of scroll, the top line slides down to the
	 * bottom of the panel, so headings near the end (which can never reach the
	 * top line) are still passed one by one, in order.
	 */
	const STOP_TOP_LINE = 0.25;
	const STOP_BOTTOM_LINE = 0.75;
	const STOP_EDGE_THRESHOLD = 5;

	let activeStopIndex = -1;
	let lastNarrativeScrollTop = 0;

	function getStopHeadings() {
		const stops = story.views[activeViewID]?.stops;
		if (!stops || !storyNarrative) return [];

		const stopsByHeading = new Map<string, any>(
			Object.values(stops as Record<string, any>).map((stop) => [stop.heading?.trim(), stop])
		);

		return Array.from(storyNarrative.querySelectorAll<HTMLElement>('h1,h2'))
			.map((element) => ({ element, stop: stopsByHeading.get(element.innerText.trim()) }))
			.filter(({ stop }) => stop);
	}

	function updateActiveStop() {
		if (!hasNavigated || !narrativeViewport || isNarrativeMinimized) return;

		const stopHeadings = getStopHeadings();
		if (stopHeadings.length === 0) return;

		const scrollTop = narrativeViewport.scrollTop;
		const maxScrollTop = getNarrativeMaxScrollTop();
		const direction = Math.sign(scrollTop - lastNarrativeScrollTop);
		lastNarrativeScrollTop = scrollTop;

		const viewportRect = narrativeViewport.getBoundingClientRect();
		const height = narrativeViewport.clientHeight;

		// Slide the top line towards the bottom over the last screenful of scroll.
		const remaining = Math.max(0, maxScrollTop - scrollTop);
		const endProgress = height > 0 ? Math.max(0, 1 - remaining / height) : 1;
		const topFraction = STOP_TOP_LINE + (1 - STOP_TOP_LINE) * endProgress;
		const bottomFraction = Math.max(STOP_BOTTOM_LINE, topFraction);
		const topLine = viewportRect.top + height * topFraction;
		const bottomLine = viewportRect.top + height * bottomFraction;

		const headingTop = (index: number) => stopHeadings[index].element.getBoundingClientRect().top;

		// The last heading that has passed the top line.
		let passedIndex = 0;
		stopHeadings.forEach((_, index) => {
			if (headingTop(index) <= topLine) passedIndex = index;
		});

		let newIndex = activeStopIndex;

		if (scrollTop <= STOP_EDGE_THRESHOLD) {
			newIndex = 0;
		} else if (scrollTop >= maxScrollTop - STOP_EDGE_THRESHOLD) {
			newIndex = stopHeadings.length - 1;
		} else if (direction > 0 || activeStopIndex < 0) {
			newIndex = Math.max(activeStopIndex, passedIndex);
		} else if (direction < 0) {
			while (newIndex > 0 && headingTop(newIndex) > bottomLine) newIndex--;
		} else {
			// No scroll movement (resize, content change): use the top line.
			newIndex = passedIndex;
		}

		if (newIndex !== activeStopIndex) {
			activeStopIndex = newIndex;
			activateStop(stopHeadings[newIndex].stop);
		}
	}

	function activateStop(stop: any) {
		console.log(`Maps:activateStop(stop:${stop.id})`);

		activeStopID = stop.id;

		if (stop.extent) moveMap(stop.extent);

		story.views[activeViewID].mapbox?.layers?.forEach((layer: any) => {
			const layerID = `${activeViewID}-${layer.id}`;

			if (layer.id.substring(0, 2) == 'h-' && map.getLayer(layerID)) {
				map.setFilter(layerID, ['match', ['get', 'chapter'], [stop.heading], true, false]);
				map.setLayoutProperty(layerID, 'visibility', 'visible');
			}
		});
	}

	function onNarrativeScroll() {
		checkNarrativeScroll();
		updateActiveStop();
	}

	// onDestroy(() => {
	//     map.remove();
	// });

	// zoom = d3.zoom()
	//     .on("zoom", zoomed);

	// const dispatch = createEventDispatcher();

	function moveMap(extent) {
		console.log(`Maps:moveMap(extent:${JSON.stringify(extent)}`);

		map.fitBounds(
			[
				[extent.nwLng, extent.nwLat], // [lng, lat] - southwestern corner of the bounds
				[extent.seLng, extent.seLat] // [lng, lat] - northeastern corner of the bounds
			],
			{ padding: getMapPadding() }
		);
	}

	// [[west, south], [east, north]]
	const MAX_BOUNDS: [[number, number], [number, number]] = [
		[-74.005, 40.675],
		[-73.85, 40.752]
	];

	const MAP_PADDING_GAP = 20;
	const HEADER_HEIGHT = 75;

	// Padding for fitBounds so extents are centered in the part of the map that
	// isn't covered by the floating narrative panel: to its left on desktop, or
	// below it on mobile (where the panel spans the full width at the top).
	function getMapPadding() {
		const noPadding = { top: 0, right: 0, bottom: 0, left: 0 };

		if (!mapContainer) return noPadding;

		const mapRect = mapContainer.getBoundingClientRect();
		let padding = {
			top: HEADER_HEIGHT,
			right: MAP_PADDING_GAP,
			bottom: MAP_PADDING_GAP,
			left: MAP_PADDING_GAP
		};

		if (narrativeContainer) {
			const panelRect = narrativeContainer.getBoundingClientRect();
			const panelSpansWidth = panelRect.width >= mapRect.width * 0.8;

			if (panelSpansWidth) {
				padding.top = Math.max(padding.top, panelRect.bottom - mapRect.top + MAP_PADDING_GAP);
			} else {
				padding.right = Math.max(padding.right, mapRect.right - panelRect.left + MAP_PADDING_GAP);
			}
		}

		// Mapbox rejects padding that leaves no room for the bounds.
		const minVisible = 100;
		if (
			padding.left + padding.right > mapRect.width - minVisible ||
			padding.top + padding.bottom > mapRect.height - minVisible
		) {
			return noPadding;
		}

		return padding;
	}

	// Need to use Mercator projection when using tiles, or at least I couldn't get the tiles to work with geoAlbers and the examples in the documentaiton

	function onFeatureMouseOver(event) {
		console.log('Maps:onFeatureMouseOver(event.detail:' + JSON.stringify(event.detail) + ')');

		// TODO, add info about which map?
		dispatch('featureMouseOver', event.detail);
	}

	function onFeatureMouseOut(event) {
		console.log('Maps:onFeatureMouseOut(event.detail:' + JSON.stringify(event.detail) + ')');

		// TODO, add info about which map?
		dispatch('featureMouseOut', event.detail);
	}

	function onFeatureClick(event) {
		console.log('Maps:onFeatureClick(event.detail:' + JSON.stringify(event.detail) + ')');

		// TODO, add info about which map?
		dispatch('featureClick', event.detail);
	}

	//console.log(JSON.stringify(story.eras[activeView].maps));
	function onStop(stopId) {
		//A "stop" on the narrative
		console.log(`Maps:onStop(stopID:${stopId})`);
		activeStopID = stopId;
		//look up the stop
		if (!stopId) {
			if (story.views[activeViewID].extent) moveMap(story.views[activeViewID].extent);
		} else if (story.views[activeViewID].stops && story.views[activeViewID].stops[activeStopID]) {
			moveMap(story.views[activeViewID].stops[activeStopID].extent);
		}
	}

	function scrollNarrativeDown() {
		if (storyNarrative) {
			storyNarrative.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'end' });
		}
	}

	let narrativeViewport: HTMLElement | undefined = $state();
	let narrativeContainer: HTMLElement | undefined = $state();
	let isAtBottom = $state(false);

	async function waitForNarrativeImages() {
		if (!narrativeViewport) return;

		const images = Array.from(narrativeViewport.querySelectorAll('img'));

		await Promise.all(
			images.map((img) => {
				if (img.complete) return Promise.resolve();

				return new Promise((resolve) => {
					img.addEventListener('load', resolve, { once: true });
					img.addEventListener('error', resolve, { once: true });
				});
			})
		);
	}

	$effect(() => {
		activeViewID;
		activeChapterID;
		chapterData;

		(async () => {
			await tick();

			if (!narrativeViewport) return;

			narrativeViewport.scrollTop = 0;
			isAtBottom = false;

			await waitForNarrativeImages();

			narrativeViewport.scrollTop = 0;
			lastNarrativeScrollTop = 0;
			checkNarrativeScroll();
			updateActiveStop();
		})();
	});

	// Re-check the bottom state whenever the panel or its content changes size
	// (window resize, late-loading images, minimize/maximize), since none of those
	// fire a scroll event.
	// Watches whichever content is in the panel (era/intro narrative or a chapter),
	// re-attaching when it is swapped.
	$effect(() => {
		if (!narrativeViewport) return;

		// Dependencies: the panel's content element changes with these.
		storyNarrative;
		activeChapterID;
		chapterData;

		const content = narrativeViewport.firstElementChild;

		const resizeObserver = new ResizeObserver(() => {
			checkNarrativeScroll();
			updateActiveStop();
		});
		resizeObserver.observe(narrativeViewport);
		if (content) resizeObserver.observe(content);

		return () => resizeObserver.disconnect();
	});

	function getNarrativeMaxScrollTop() {
		if (!narrativeViewport) return 0;

		return narrativeViewport.scrollHeight - narrativeViewport.clientHeight;
	}

	function checkNarrativeScroll() {
		if (!narrativeViewport) return;

		const threshold = 50;
		const maxScrollTop = narrativeViewport.scrollHeight - narrativeViewport.clientHeight;

		// Content that fits (or nearly fits) the panel counts as "at bottom", so the
		// next button still appears even though no scroll event will ever fire.
		isAtBottom = narrativeViewport.scrollTop >= maxScrollTop - threshold;

		console.log({
			scrollTop: narrativeViewport.scrollTop,
			maxScrollTop,
			clientHeight: narrativeViewport.clientHeight,
			scrollHeight: narrativeViewport.scrollHeight,
			difference: maxScrollTop - narrativeViewport.scrollTop,
			isAtBottom
		});
	}

	function getFirstEraID() {
		console.log(`routes/map:getFirstEraID()`);

		const firstEraID = Object.keys(story.eras)[0] ?? null;

		console.log(`routes/map:getFirstEraID():${firstEraID}`);

		return firstEraID;
	}

	const firstEraID = getFirstEraID();
	const firstEra = firstEraID ? story.eras[firstEraID] : null;

	function navigateToFirstEra() {
		if (!firstEra) return;

		dispatch('navigate', {
			viewID: firstEra.view,
			eraID: firstEraID
		});
	}

	function getFirstChapterForEra(eraID) {
		console.log(`routes/map:getFirstChapterForEra(eraID:${eraID})`);

		const era = story.eras[eraID];

		if (!era) {
			console.log(`routes/map:getFirstChapterForEra(): Could not find era ${eraID}`);

			return null;
		}

		const firstChapter = Object.values(era.chapters ?? {})[0] ?? null;

		console.log(`routes/map:getFirstChapterForEra():${JSON.stringify(firstChapter)}`);

		return firstChapter;
	}

	function getLastChapterForEra(eraID) {
		console.log(`routes/map:getLastChapterForEra(eraID:${eraID})`);

		const era = story.eras[eraID];

		if (!era) {
			console.log(`routes/map:getLastChapterForEra(): Could not find era ${eraID}`);

			return null;
		}

		const chapters = Object.values(era.chapters ?? {});

		return chapters[chapters.length - 1] ?? null;
	}

	function getPreviousEraID(eraID) {
		console.log(`routes/map:getPreviousEraID(eraID:${eraID})`);

		const eraIDs = Object.keys(story.eras);
		const index = eraIDs.indexOf(eraID);

		if (index <= 0) return null;

		return eraIDs[index - 1];
	}

	function getNextEraID(eraID) {
		const eraIDs = Object.keys(story.eras);
		const index = eraIDs.indexOf(eraID);

		if (index < 0 || index >= eraIDs.length - 1) return null;

		return eraIDs[index + 1];
	}

	function getAdjacentChapter(eraID, chapterID, offset) {
		const chapters = Object.values(story.eras[eraID]?.chapters ?? {});
		const index = chapters.findIndex((chapter) => chapter.id == chapterID);

		if (index < 0) return null;

		return chapters[index + offset] ?? null;
	}

	function chapterDestination(eraID, chapter) {
		return { viewID: story.eras[eraID].view, eraID: eraID, chapterID: chapter.id };
	}

	function eraDestination(eraID) {
		return { viewID: story.eras[eraID].view, eraID: eraID };
	}

	/*
	 * Where the panel's "next" button goes, and the label it shows once scrolled to the bottom:
	 *   intro         -> first era map view (labelled with that era's name)
	 *   era map view  -> that era's first chapter
	 *   chapter       -> next chapter in the era, otherwise the next era's map view
	 */
	function getNextContent(viewID, eraID, chapterID) {
		if (viewID == 'intro') {
			return firstEra
				? { label: firstEra.name ?? null, destination: eraDestination(firstEraID) }
				: null;
		}

		if (!eraID) return null;

		if (chapterID) {
			const nextChapter = getAdjacentChapter(eraID, chapterID, 1);

			if (nextChapter) {
				return { label: nextChapter.name, destination: chapterDestination(eraID, nextChapter) };
			}

			const nextEraID = getNextEraID(eraID);

			return nextEraID
				? { label: story.eras[nextEraID].name, destination: eraDestination(nextEraID) }
				: null;
		}

		const firstChapter = getFirstChapterForEra(eraID);

		return firstChapter
			? { label: firstChapter.name, destination: chapterDestination(eraID, firstChapter) }
			: null;
	}

	/*
	 * Where the panel's "back" button goes:
	 *   chapter       -> previous chapter in the era, otherwise the era's map view
	 *   era map view  -> previous era's last chapter, otherwise the intro
	 */
	function getBackDestination(eraID, chapterID) {
		if (!eraID) return null;

		if (chapterID) {
			const previousChapter = getAdjacentChapter(eraID, chapterID, -1);

			return previousChapter ? chapterDestination(eraID, previousChapter) : eraDestination(eraID);
		}

		const previousEraID = getPreviousEraID(eraID);

		if (!previousEraID) return { viewID: 'intro', eraID: null };

		const lastChapter = getLastChapterForEra(previousEraID);

		return lastChapter ? chapterDestination(previousEraID, lastChapter) : eraDestination(previousEraID);
	}

	let nextContent = $derived(getNextContent(activeViewID, activeEraID, activeChapterID));

	let showNextButton = $derived(isAtBottom && !!nextContent);

	// The era whose color the next button takes: on the intro it leads to the
	// first era, so it uses that era's color.
	let nextButtonEraID = $derived(activeViewID == 'intro' ? firstEraID : activeEraID);

	function navigateBack() {
		const destination = getBackDestination(activeEraID, activeChapterID);

		console.log(`routes/map:navigateBack(): ${JSON.stringify(destination)}`);

		if (destination) dispatch('navigate', destination);
	}

	function navigateToNextContent() {
		console.log(`routes/map:navigateToNextContent(): ${JSON.stringify(nextContent)}`);

		if (nextContent) dispatch('navigate', nextContent.destination);
	}

	function handleDownButtonClick() {
		if (showNextButton) {
			console.log('Next button clicked');
			navigateToNextContent();

			return;
		}

		narrativeViewport?.scrollTo({
			top: getNarrativeMaxScrollTop(),
			behavior: 'smooth'
		});
	}
</script>

<svelte:window onkeydown={onWindowKeydown} />

<div
	id="map"
	class="{`view-${activeViewID}`} {`era-${activeEraID}`} {`stop-${activeStopID}`}"
	style="--color-era-urban-industrial: {styles.colorEraUrbanIndustrial}; --color-era-early-european-settlement: {styles.colorEraEarlyEuropeanSettlement}"
>
	<div id="header">
		<div id="story-context-container">
			{#if activeEraID}
				<!-- <div id="era-short-label">
                    {story.eras[activeEraID].shortLabel}
                </div> -->
				<div id="era-long-label">
					{story.eras[activeEraID].longLabel}
				</div>
			{:else}
				<div id="era-long-label">The History of Bushwick Inlet Park</div>
			{/if}
		</div>
		<div id="header-logo">
			<img src="images/fbip_logo_wh.png" alt="Friends of Bushwick Inlet Park Logo" />
		</div>
	</div>
	{#snippet eraFooterNav()}
		<div id="era-footer-nav" class={`era-${activeEraID}`}>
			<hr />
			<div id="era-footer-nav-buttons">
				<button
					type="button"
					id="era-footer-back-button"
					onclick={navigateBack}
					aria-label="Back"
				></button>
			</div>
		</div>
	{/snippet}

	{#if activeChapter && panelMode == 'expanded'}
		<!-- The map stays visible (blurred) behind an expanded chapter; clicking it, or pressing
		     Escape, drops the chapter back to the floating panel so the map can be used. -->
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div id="map-backdrop" onclick={() => setPanelMode('floating')}></div>
	{/if}
	{#if activeChapter || story.views[activeViewID].introContent || story.views[activeViewID].story}
		<div
			id="story-narrative-container"
			class:minimized={isNarrativeMinimized}
			class:expanded={panelMode == 'expanded'}
			class:chapter={!!activeChapter}
			class:instant-resize={isPanelResizeInstant}
			bind:this={narrativeContainer}
		>
			<div id="story-narrative-controls">
				{#if activeChapter && panelMode == 'expanded'}
					<button
						type="button"
						id="story-narrative-show-map-button"
						onclick={() => setPanelMode('floating')}
						title="Show the map (Esc)"
					>
						<span id="story-narrative-show-map-icon"></span>
						Show map
					</button>
				{:else}
					{#if activeChapter && panelMode == 'floating'}
						<button
							type="button"
							class="story-narrative-control-button"
							onclick={() => setPanelMode('expanded')}
							aria-label="Expand chapter"
							title="Expand"
						>
							<svg viewBox="0 0 36 36" aria-hidden="true">
								<rect x="0.75" y="0.75" width="34.5" height="34.5" rx="17.25" fill="white" />
								<rect
									x="0.75"
									y="0.75"
									width="34.5"
									height="34.5"
									rx="17.25"
									fill="none"
									stroke="#8A8A8A"
									stroke-width="1.5"
								/>
								<path
									d="M20 10.5H25.5V16M25.5 10.5L19.5 16.5M16 25.5H10.5V20M10.5 25.5L16.5 19.5"
									fill="none"
									stroke="#8A8A8A"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
						</button>
					{/if}
					<button
						type="button"
						id="story-narrative-minmax-button"
						class="story-narrative-control-button"
						onclick={toggleNarrativeSize}
						aria-label={isNarrativeMinimized ? 'Maximize narrative' : 'Minimize narrative'}
						title={isNarrativeMinimized ? 'Maximize' : 'Minimize'}
					>
						{#if isNarrativeMinimized}
							<img src={narrativeMaximizeIcon} alt="" />
						{:else}
							<img src={narrativeMinimizeIcon} alt="" />
						{/if}
					</button>
				{/if}
			</div>

			<div
				id="story-narrative-viewport"
				bind:this={narrativeViewport}
				onscroll={onNarrativeScroll}
			>
				{#if activeChapter}
					<div id="chapter-narrative" class={`era-${activeEraID}`}>
						<div class="chapter-column">
							{#if chapterData}
								<ChapterContent chapter={chapterData.chapter} eraID={activeEraID} />
							{:else}
								<div class="chapter-placeholder">
									<div class="chapter-placeholder-era">{story.eras[activeEraID].name}</div>
									<h1>{activeChapter.name}</h1>
									{#if chapterLoadError}
										<p>
											{chapterLoadError}
											<a href={`${base}${activeChapter.link}`}>Open the chapter page</a>
										</p>
									{:else}
										<p class="chapter-loading">Loading…</p>
									{/if}
								</div>
							{/if}
							{@render eraFooterNav()}
						</div>
					</div>
				{:else}
					<div id="story-narrative" bind:this={storyNarrative}>
						<!-- <h1 use:onScroll={onStop}>
	                        {story.views[activeViewID].name}
	                    </h1> -->
						<h1>
							{story.views[activeViewID].name}
						</h1>
						{@html story.views[activeViewID].introContent}

						{#if activeViewID === 'intro' && firstEra}
							<div id="start-here">
								<hr />
								<div id="start-here-label">START HERE</div>
								<div id="start-here-era" class={`era-${firstEraID}`}>
									<NavErasButton
										eraID={firstEraID}
										viewID={firstEra.view}
										active={true}
										on:navigate={(event) => dispatch('navigate', event.detail)}
									/>
									<button
										type="button"
										id="start-here-era-label"
										onclick={navigateToFirstEra}
									>
										{firstEra.shortLabel}
									</button>
								</div>
							</div>
						{/if}

						{#if activeEraID}
							{@render eraFooterNav()}
						{/if}

						<!-- {#each story.views[activeViewID].story as storyElement}
	                            {#if storyElement.type == "h"}
	                                {#if storyElement.stop}
	                                    <h2 use:onScroll={onStop} data-id={storyElement.stop}>{@html storyElement.text}</h2>
	                                {:else}
	                                    <h2>{@html storyElement.text}</h2>
	                                {/if}
	                            {:else if storyElement.type == "p"}
	                                <p>{@html storyElement.text}</p>
	                            {/if}
	                        {/each} -->
					</div>
				{/if}
			</div>
			{#if !isNarrativeMinimized}
				<button
					type="button"
					id="story-narrative-button-down"
					class={nextButtonEraID ? `era-${nextButtonEraID}` : ''}
					class:next-button={showNextButton && !nextContent?.label}
					class:era-next-button={showNextButton && !!nextContent?.label}
					onclick={handleDownButtonClick}
					aria-label={showNextButton
						? nextContent?.label
							? `Next: ${nextContent.label}`
							: 'Next'
						: 'Scroll down'}
				>
					{#if showNextButton && nextContent?.label}
						<span id="story-narrative-button-down-label">{nextContent.label}</span>
					{/if}
					<span id="story-narrative-button-down-icon"></span>
				</button>
			{/if}
		</div>
	{/if}
	<div class="map" bind:this={mapContainer}></div>
	{#if about}
		<AboutDialog page={about} bind:button={aboutButton} />
	{/if}
</div>

<style>
	#map,
	.map {
		position: absolute;
		width: 100%;
		height: 100%;
	}

	#header {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: auto;
		height: 75px;
		background-color: #ffffff66;
		z-index: 88;
	}

	#header-logo {
		text-align: right;
		margin: 10px 40px;
	}

	#story-narrative-container {
		position: absolute;
		z-index: 999;
		top: 40px;
		height: 40%;
		width: 100%;
		border-bottom: 1px solid lightgray;
		transition: height 0.25s ease;
	}

	#story-narrative-container.minimized {
		height: 75px;
	}

	#story-narrative-container.minimized #story-narrative-viewport {
		overflow: hidden;
	}

	#story-narrative-container.minimized #story-narrative {
		max-height: 55px;
		overflow: hidden;
	}

	#story-narrative-container.minimized #story-narrative h1 {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		padding-right: 45px;
	}

	#story-narrative-container.minimized #story-narrative p,
	#story-narrative-container.minimized #story-narrative h2,
	#story-narrative-container.minimized #story-narrative img {
		display: none;
	}

	#story-narrative-controls {
		position: absolute;
		top: 8px;
		right: 12px;
		z-index: 1000;
		display: flex;
		flex-direction: row;
		gap: 6px;
	}

	.story-narrative-control-button {
		width: 36px;
		height: 36px;
		padding: 0;
		border: none;
		background: none;
		cursor: pointer;
	}

	.story-narrative-control-button img,
	.story-narrative-control-button svg {
		display: block;
		width: 100%;
		height: 100%;
	}

	#story-narrative-show-map-button {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 36px;
		padding: 0 16px 0 12px;
		border: 1.5px solid #8a8a8a;
		border-radius: 18px;
		background-color: white;
		color: #4e4e4e;
		font-family: inherit;
		font-size: 0.85em;
		font-weight: 700;
		cursor: pointer;
	}

	#story-narrative-show-map-button:hover {
		background-color: #f2f2f2;
	}

	/* A small "collapse" glyph: two corners pointing inwards. */
	#story-narrative-show-map-icon {
		width: 16px;
		height: 16px;
		background:
			linear-gradient(#8a8a8a, #8a8a8a) 0 5px / 7px 2px no-repeat,
			linear-gradient(#8a8a8a, #8a8a8a) 5px 0 / 2px 7px no-repeat,
			linear-gradient(#8a8a8a, #8a8a8a) 9px 9px / 7px 2px no-repeat,
			linear-gradient(#8a8a8a, #8a8a8a) 9px 9px / 2px 7px no-repeat;
	}

	/*
	 * Expanded chapter: the panel takes up most of the screen, leaving the map visible (blurred,
	 * and inert) around it so it's clear the chapter sits on top of the map.
	 */
	#map-backdrop {
		position: absolute;
		inset: 0;
		z-index: 998;
		background-color: rgba(255, 255, 255, 0.25);
		-webkit-backdrop-filter: blur(3px);
		backdrop-filter: blur(3px);
		cursor: zoom-out;
		animation: fade-in 0.2s ease;
	}

	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}

	#story-narrative-container.instant-resize {
		transition: none;
	}

	#story-narrative-container.expanded {
		top: 40px;
		bottom: 145px;
		height: auto;
		box-shadow: 0 4px 24px rgba(0, 0, 0, 0.2);
	}

	#story-narrative-container.expanded #story-narrative-viewport {
		opacity: 1;
		background-color: rgba(255, 255, 255, 0.97);
		padding: 10px 20px;
	}

	/* Chapter content sizing (see ChapterContent.svelte): compact in the floating panel,
	   closer to the standalone chapter page when expanded. */
	#chapter-narrative {
		--chapter-font-size: 16px;
		--chapter-figure-spacing: 30px;
		--chapter-text-inset: 0;
		padding: 5px 10px;
	}

	#story-narrative-container.expanded #chapter-narrative {
		--chapter-font-size: 18px;
		--chapter-figure-spacing: 60px;
		--chapter-text-inset: 5%;
	}

	.chapter-column {
		max-width: 900px;
		margin: 0 auto;
	}

	/* Keeps the panel controls clear of the chapter's era label and title. */
	#chapter-narrative :global(.chapter-context),
	.chapter-placeholder {
		margin-top: 0;
		padding-right: 45px;
	}

	#story-narrative-container.expanded #chapter-narrative :global(.chapter-context),
	#story-narrative-container.expanded .chapter-placeholder {
		margin-top: 15px;
		padding-right: 130px;
	}

	.chapter-placeholder h1 {
		font-size: 2em;
		font-weight: 600;
		line-height: 1;
	}

	.chapter-placeholder-era {
		font-size: 0.8em;
		line-height: 1;
	}

	.chapter-placeholder p {
		margin-top: 30px;
		color: #707070;
	}

	.chapter-loading {
		animation: pulse 1.2s ease-in-out infinite;
	}

	@keyframes pulse {
		50% {
			opacity: 0.4;
		}
	}

	#chapter-narrative.era-pre-1600s .chapter-placeholder {
		color: var(--color-era-1);
	}

	#chapter-narrative.era-early-european-settlement .chapter-placeholder {
		color: var(--color-era-2);
	}

	#chapter-narrative.era-urban-industrial .chapter-placeholder {
		color: var(--color-era-3);
	}

	#chapter-narrative.era-deindustrialization .chapter-placeholder {
		color: var(--color-era-4);
	}

	#chapter-narrative.era-the-future .chapter-placeholder {
		color: var(--color-era-5);
	}

	/* Minimized chapter: title only. */
	#story-narrative-container.minimized #chapter-narrative {
		max-height: 55px;
		overflow: hidden;
	}

	#story-narrative-container.minimized #chapter-narrative :global(.chapter-era-label),
	#story-narrative-container.minimized #chapter-narrative :global(.chapter-headline-figure),
	#story-narrative-container.minimized #chapter-narrative :global(.chapter-body),
	#story-narrative-container.minimized #chapter-narrative .chapter-placeholder-era,
	#story-narrative-container.minimized #chapter-narrative .chapter-placeholder p,
	#story-narrative-container.minimized #chapter-narrative #era-footer-nav {
		display: none;
	}

	#story-narrative-container.minimized #chapter-narrative :global(h1),
	#story-narrative-container.minimized .chapter-placeholder h1 {
		font-size: 1.6em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	#story-narrative-viewport {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
		right: 0;
		opacity: 0.95;
		background-color: white;
		padding: 10px;

		/* background:#7f7f7f; */
		overflow-x: hidden;
		overflow-y: auto;
	}

	#story-narrative {
		padding: 5px 10px;
	}

	/* The circle's corner radius (18px, i.e. height / 2) never changes: only
	   width/padding/color animate, so it always reads as the same "capsule"
	   whether it's a plain circle or expanded into a labeled pill. */
	/* right/bottom mirror era-footer-back-button's left/bottom offset exactly
	   (viewport padding + narrative padding), so the two buttons sit level
	   with each other once scrolled to the bottom. */
	#story-narrative-button-down {
		height: 36px;
		width: 36px;
		position: absolute;
		right: 21px;
		bottom: 17px;
		background-color: white;
		border: 1.5px solid var(--color-icon-grey);
		border-radius: 18px;
		padding: 0;
		display: flex;
		align-items: center;
		cursor: pointer;
		font-family: inherit;
		overflow: hidden;
		transition:
			width 0.25s ease,
			padding-left 0.25s ease,
			padding-right 0.25s ease,
			background-color 0.25s ease,
			border-color 0.25s ease;
	}

	/* A left-pointing arrow (arrow.svg, the designer's 36px down/right arrow) used
	   for both the scroll-down indicator and the era "next" state, via CSS mask
	   so it can be rotated and recolored instead of swapping image files.
	   Rotating -90deg turns "left" into "down"; rotating -180deg turns "left"
	   into "right" (the glyph is vertically symmetric, so -180deg reads
	   identically to +180deg/a horizontal mirror, but keeps both states within
	   90deg of each other so the transition animates the short way). Drawn at
	   arrow.svg's own size (21.3px box, 1.5px line), as in the 36px design. */
	#story-narrative-button-down-icon {
		position: absolute;
		top: 50%;
		/* centred in the 33px padding box: (33 - 21.3) / 2 */
		right: 5.85px;
		width: 21.3px;
		height: 21.3px;
		background-color: var(--color-icon-grey);
		-webkit-mask-image: url($lib/images/icons/arrow.svg);
		mask-image: url($lib/images/icons/arrow.svg);
		-webkit-mask-repeat: no-repeat;
		mask-repeat: no-repeat;
		-webkit-mask-position: center;
		mask-position: center;
		-webkit-mask-size: 21.3px;
		mask-size: 21.3px;
		transform: translateY(-50%) rotate(-90deg);
		transition:
			transform 0.25s ease,
			background-color 0.25s ease,
			right 0.25s ease;
	}

	#story-narrative-button-down.next-button #story-narrative-button-down-icon,
	#story-narrative-button-down.era-next-button #story-narrative-button-down-icon {
		transform: translateY(-50%) rotate(-180deg);
	}

	#story-narrative-button-down.era-next-button #story-narrative-button-down-icon {
		background-color: white;
		right: 12px;
	}

	/* Era views: instead of just rotating, the same button widens, takes on the
	   era color and swaps in the next chapter name once scrolled to the bottom. */
	#story-narrative-button-down.era-next-button {
		width: auto;
		min-width: 36px;
		max-width: 280px;
		padding-left: 16px;
		padding-right: 42px;
		border-color: transparent;
	}

	#story-narrative-button-down-label {
		color: white;
		font-weight: 700;
		font-size: 0.75em;
		/* Long chapter names wrap onto a second line (sized to fit the 36px button)
		   rather than running under the arrow icon. */
		line-height: 1.1;
		text-align: left;
		white-space: normal;
	}

	#story-narrative-button-down.era-pre-1600s.era-next-button {
		background-color: #5199c7;
	}

	#story-narrative-button-down.era-early-european-settlement.era-next-button {
		background-color: #70ac00;
	}

	#story-narrative-button-down.era-urban-industrial.era-next-button {
		background-color: #9762af;
	}

	#story-narrative-button-down.era-deindustrialization.era-next-button {
		background-color: #d0b000;
	}

	#story-narrative-button-down.era-the-future.era-next-button {
		background-color: #e36900;
	}

	:global(#story-narrative img) {
		width: 100%;
	}

	#story-narrative h1 {
		font-size: 2em;
		font-weight: 600;
		margin-top: 0;
	}

	#story-narrative h2 {
		font-size: 1.25em;
		font-weight: 500;
		margin-top: 0;
	}

	/* Styles for .view-intro */
	.view-intro #story-narrative h1,
	:global(.view-intro #story-narrative h2),
	.view-intro #era-long-label {
		color: var(--color-intro) !important;
	}

	/* Era color for the About button and popup; the intro has no era, so it falls back to grey */
	#map.era-pre-1600s {
		--era-color: var(--color-era-1);
	}
	#map.era-early-european-settlement {
		--era-color: var(--color-era-2);
	}
	#map.era-urban-industrial {
		--era-color: var(--color-era-3);
	}
	#map.era-deindustrialization {
		--era-color: var(--color-era-4);
	}
	#map.era-the-future {
		--era-color: var(--color-era-5);
	}

	/* About button control (see onMount); sized in em, shrinking in proportion like the chapter footer */
	:global(.about-ctrl) {
		font-size: clamp(13px, 1.4vw, 18px);
	}

	/* Styles for .era-pre-colonial */
	.era-pre-1600s #story-narrative h1,
	:global(.era-pre-1600s #story-narrative h2),
	.era-pre-1600s #era-long-label {
		color: var(--color-era-1) !important;
	}

	/* .era-pre-1600s #era-short-label {
        background-color: var(--color-era-1) !important;
    } */

	/* Styles for .era-early-european-settlement */
	.era-early-european-settlement #story-narrative h1,
	:global(.era-early-european-settlement #story-narrative h2),
	.era-early-european-settlement #era-long-label {
		color: var(--color-era-2) !important;
	}

	/* .era-early-european-settlement #era-short-label {
        background-color: var(--color-era-early-european-settlement) !important;
    } */

	/* Styles for .era-urban-industrial-era */
	.era-urban-industrial #story-narrative h1,
	:global(.era-urban-industrial #story-narrative h2),
	.era-urban-industrial #era-long-label {
		color: var(--color-era-3) !important;
	}

	/* .era-urban-industrial #era-short-label {
        background-color: var(--color-era-urban-industrial) !important;
    } */

	/* Styles for .era-migration */
	.era-era-migration #story-narrative h1,
	:global(.era-era-pre-colonial #story-narrative h2) {
		color: var(--color-era-4) !important;
	}

	/* Styles for .era-activism-deindustrialization */
	.era-activism-deindustrialization #story-narrative h1,
	:global(.era-era-pre-colonial #story-narrative h2) {
		color: var(--color-era-5) !important;
	}

	#start-here hr,
	#era-footer-nav hr {
		border: none;
		border-top: 2px dashed lightgrey;
		margin: 40px 0 25px;
	}

	#start-here-label {
		color: #8d8e8e;
		font-weight: 700;
		font-size: 0.7em;
		letter-spacing: 0.05em;
		margin-bottom: 10px;
	}

	#start-here-era {
		display: flex;
		flex-direction: row;
		align-items: center;
	}

	#start-here-era-label {
		background: none;
		border: none;
		padding: 0;
		margin-left: 10px;
		font-size: 1em;
		font-weight: 700;
		cursor: pointer;
	}

	#start-here-era.era-pre-1600s #start-here-era-label {
		color: #5199c7;
	}

	#start-here-era.era-early-european-settlement #start-here-era-label {
		color: #70ac00;
	}

	#start-here-era.era-urban-industrial #start-here-era-label {
		color: #9762af;
	}

	#start-here-era.era-deindustrialization #start-here-era-label {
		color: #d0b000;
	}

	#start-here-era.era-the-future #start-here-era-label {
		color: #e36900;
	}

	#era-footer-nav-buttons {
		display: flex;
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
	}

	#era-footer-back-button {
		flex: 0 0 auto;
		position: relative;
		width: 36px;
		height: 36px;
		border-radius: 50%;
		border: none;
		cursor: pointer;
	}

	/* Same arrow.svg as the down/next button, at the same size, masked so it draws in
	   white on top of the era-colour circle. */
	#era-footer-back-button::before {
		content: '';
		position: absolute;
		top: 50%;
		left: 50%;
		width: 21.3px;
		height: 21.3px;
		transform: translate(-50%, -50%);
		background-color: white;
		-webkit-mask: url($lib/images/icons/arrow.svg) center / 21.3px no-repeat;
		mask: url($lib/images/icons/arrow.svg) center / 21.3px no-repeat;
	}

	#era-footer-nav.era-pre-1600s #era-footer-back-button {
		background-color: #5199c7;
	}

	#era-footer-nav.era-early-european-settlement #era-footer-back-button {
		background-color: #70ac00;
	}

	#era-footer-nav.era-urban-industrial #era-footer-back-button {
		background-color: #9762af;
	}

	#era-footer-nav.era-deindustrialization #era-footer-back-button {
		background-color: #d0b000;
	}

	#era-footer-nav.era-the-future #era-footer-back-button {
		background-color: #e36900;
	}

	@media screen and (min-width: 768px) {
		#map-svg,
		#map-svg.story {
			height: 100%;
		}

		#story-narrative-container {
			top: 90px;
			right: 20px;
			height: 60%;
			width: 30%;
			min-width: 250px;
		}

		/* Clear of the era buttons on the left and the timeline at the bottom, with a strip
		   of map showing on every side. */
		#story-narrative-container.expanded {
			top: 90px;
			left: 110px;
			right: 60px;
			bottom: 150px;
			width: auto;
			height: auto;
			border-radius: 15px;
		}

		#story-narrative-container.expanded #story-narrative-viewport {
			padding: 20px 40px;
		}

		#story-narrative-viewport {
			background-color: rgba(255, 255, 255, 0.8);
			border: 1px solid gray;
			border-radius: 15px;
		}

		#story-context-container {
			display: block;
			position: absolute;
			z-index: 999;
			top: 14px;
			height: 50px;
			left: 110px;
		}

		#story-context-container #era-short-label,
		#story-context-container #era-long-label {
			/* display: inline-block; */
			font-size: 2em;
			font-weight: 700;
			color: darkgray;
		}
	}

	/* @media screen and (min-width: 1200px) {

        #story-narrative-container {
            right: 80px;
        }

        #story-context-container {
            left: 150px;
        }

    } */
</style>

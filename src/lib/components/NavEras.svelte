<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import { goto } from '$app/navigation';

	import { page } from '$app/stores';
	import { base } from '$app/paths';

	import NavErasButton from '$lib/components/NavErasButton.svelte';

	interface Props {
		navigateWithinMap?: boolean;
		activeEraID?: any;
	}

	let { navigateWithinMap = true, activeEraID = $bindable(null) }: Props = $props();

	//exported "method" called by parent
	export function navigate(event) {
		console.log(`NavEras:navigate(event:${JSON.stringify(event.detail)})`);
		//Updating the current view should automatically change the visibility of the maps?
		activeViewID = event.detail.viewID;
		activeEraID = event.detail.eraID;
		//activeStopID = null; //until we move through the story
	}

	let activeViewID = 'intro';
	let activeStopID = null;

	const dispatch = createEventDispatcher();

	//dispatch function called by children
	function onNavigate(event) {
		console.log(`NavEras:onNavigate(event: ${JSON.stringify(event)}`);

		//Tell the page to change view
		if (navigateWithinMap) {
			dispatch('navigate', event.detail);
		} else {
			console.log(`NavEras:onNavigate(): navigating to map view ${event.detail.viewID}`);

			goto(`${base == '' ? '/' : `${base}/`}#/view/${encodeURIComponent(event.detail.viewID)}`);
		}
	}
</script>

<div id="story-navigation" class="position-fixed">
	<NavErasButton viewID="intro" buttonText="Intro" on:navigate={onNavigate} />
	<NavErasButton
		eraID="pre-1600s"
		active={activeEraID == 'pre-1600s'}
		labelText="pre 1600s"
		on:navigate={onNavigate}
	/>
	<NavErasButton
		eraID="early-european-settlement"
		active={activeEraID == 'early-european-settlement'}
		labelText="1620-1855"
		on:navigate={onNavigate}
	/>
	<NavErasButton
		eraID="urban-industrial"
		active={activeEraID == 'urban-industrial'}
		labelText="1855-1950"
		on:navigate={onNavigate}
	/>
	<NavErasButton eraID="deindustrialization" labelText="1950-2005" on:navigate={onNavigate} />
	<NavErasButton eraID="the-future" labelText="2005-Future" on:navigate={onNavigate} />
	<!-- Mobile header only: the same green logo as the map page header -->
	<a id="story-navigation-logo" href={base + '/'} aria-label="Friends of Bushwick Inlet Park: back to the start">
		<img src="{base}/images/fbip_logo_wh.png" alt="Friends of Bushwick Inlet Park logo" />
	</a>
</div>

<style>
	/* Mobile first positioning */

	#story-navigation {
		top: 0;
		width: 100%;
		display: flex;
		flex-direction: row;
		z-index: 9999;
		background-color: white;
		align-items: center;
		padding: 5px 15px;
		border-bottom: 1px solid lightgray;
		opacity: 0.9;
	}

	#story-navigation-logo {
		margin-left: auto;
		display: block;
	}

	#story-navigation-logo img {
		display: block;
		height: 30px;
		width: auto;
	}

	/* Mobile first */

	/* Breakpoints at 576px, 768px, 992px, and 1200px (Bootstrap). */

	@media (min-width: 576px) {
	}

	@media (min-width: 768px) {
		#story-navigation {
			left: 20px;
			top: 24px;
			width: fit-content;
			flex-direction: column;
			background-color: inherit;
			padding: 0;
			border-bottom: none;
		}

		#story-navigation-logo {
			display: none;
		}
	}

	/* @media (min-width: 1200px){

        #story-navigation {
            left: 80px;
        } 

    } */
</style>

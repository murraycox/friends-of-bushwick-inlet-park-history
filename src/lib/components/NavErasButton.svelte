<script lang="ts">

    import { createEventDispatcher } from 'svelte';

    import { base } from '$app/paths';

  interface Props {
    navigateToMap?: any;
    navigateToPage?: any;
    viewID?: any;
    eraID?: any;
    buttonText?: any;
    labelText?: any;
    active?: boolean;
  }

  let {
    navigateToMap = null,
    navigateToPage = null,
    viewID = null,
    eraID = null,
    buttonText = null,
    labelText = null,
    active = false
  }: Props = $props();

    let hover = $state(false);

    const dispatch = createEventDispatcher();

    function onClick(e){
        console.log(`NavErasButton:onClick()`);
        console.log(`NavErasButton:onClick(e.pointerType: ${e.pointerType})`);
        if ((!labelText) || (e.pointerType == "mouse") ||  ((e.pointerType != "mouse") && hover)) {
            console.log(`NavErasButton:dispatch: navigate, viewID: ${viewID}, eraID: ${eraID}`);
            //Tell the Nav to change view. If an era is clicked, on navigate to that view
            dispatch('navigate', {
                viewID: viewID ? viewID : eraID,
                eraID: eraID
            });
        } else if ((e.pointerType != "mouse") && !hover) {
            hover = true;
        }


    };

    function onMouseLeave(){
        console.log(`NavErasButton:onMouseLeave()`);
        hover = false;
    };
  
</script>

    <a onclick={e => onClick(e)} onmouseleave={onMouseLeave}>
        <div class="{`story-navigation-button-and-label era-${eraID}`}" class:hover={hover} class:active={active}>
            <div class="story-navigation-button">
                {#if buttonText}
                    {buttonText}
                {/if}
            </div>
            {#if labelText}
            <div class="story-navigation-label">
                <span>{labelText}</span>
            </div>            
            {/if}
        </div>
    </a>

<style>

    a {
        text-decoration: none;
    }

    .story-navigation-button-and-label{
        display: flex;
        flex-direction: row;
    }

    .story-navigation-button {
        background-color: white;
        border: 1.25px solid var(--color-icon-grey);
        /* Icons are drawing-only SVGs (no circle): centre each one and fit it inside the same
           square, so tall/wide drawings and slightly different export sizes all line up. */
        background-repeat: no-repeat;
        background-position: center;
        background-size: 70% 70%;
    }

    /* Styles for .era-pre-colonial */
    .era-pre-1600s .story-navigation-button {
        background-image: url($lib/images/icons/era1_icon_grey.svg);
    }
    .era-pre-1600s.active .story-navigation-button, .era-pre-1600s:hover .story-navigation-button {
        background-image: url($lib/images/icons/era1_icon_white.svg);
        border-color: #5199C7;
    }

    .story-navigation-button-and-label.era-pre-1600s, .era-pre-1600s.active .story-navigation-button, .era-pre-1600s:hover .story-navigation-button {
        background-color: #5199C7;
    }

    /* Styles for .era-early-european-settlement */
    .era-early-european-settlement .story-navigation-button {
        background-image: url($lib/images/icons/era2_icon_grey.svg);
    }
    
    .era-early-european-settlement.active .story-navigation-button, .era-early-european-settlement:hover .story-navigation-button {
        background-image: url($lib/images/icons/era2_icon_white.svg);
        border-color: #70AC00;
    }

    .story-navigation-button-and-label.era-early-european-settlement, .era-early-european-settlement.active .story-navigation-button, .era-early-european-settlement:hover .story-navigation-button {
        background-color: #70AC00;
    }
  
    /* Styles for .era-urban-industrial */
    .era-urban-industrial .story-navigation-button {
        background-image: url($lib/images/icons/era3_icon_grey.svg);
    }
    
    .era-urban-industrial.active .story-navigation-button, .era-urban-industrial:hover .story-navigation-button {
        background-image: url($lib/images/icons/era3_icon_white.svg);
        border-color: #9762AF;
    }

    .story-navigation-button-and-label.era-urban-industrial, .era-urban-industrial.active .story-navigation-button, .era-urban-industrial:hover .story-navigation-button {
        background-color: #9762AF;
    }
    
    /* Styles for .era-migration */
    .era-deindustrialization .story-navigation-button {
        background-image: url($lib/images/icons/era4_icon_grey.svg);
    }
    
    .era-deindustrialization:hover .story-navigation-button {
        background-image: url($lib/images/icons/era4_icon_white.svg);
        border-color: #D0B000;
    }

    .story-navigation-button-and-label.era-deindustrialization, .story-navigation-button-and-label.era-deindustrialization:hover .story-navigation-button {
        background-color: #D0B000;
    }

    /* Styles for .era-activism-deindustrialization */
    .era-the-future .story-navigation-button {
        background-image: url($lib/images/icons/era5_icon_grey.svg);
    }
    .era-the-future.active .story-navigation-button, .era-the-future:hover .story-navigation-button {
        background-image: url($lib/images/icons/era5_icon_white.svg);
        border-color: #E36900;
    }

    .story-navigation-button-and-label.era-the-future, .era-the-future.active .story-navigation-button, .era-the-future:hover .story-navigation-button {
        background-color: #E36900;
    }

    .story-navigation-button img {
        width: 50px;
        height: 50px;
    }

    /* Mobile first positioning */

    .story-navigation-button-and-label {
        /* display: block; */
        background-color: white;
        border-radius: 18px;
        width: fit-content;
        /* height: 36px; */
    }

    .story-navigation-button {
        background-color: white;
        border-radius: 50%;
        width: 36px;
        height: 36px;
        line-height: 36px;
        cursor: pointer;
        text-align: center;
        color: #8D8E8E;
        font-size: 10px;
        font-weight: bold;
        /* margin: 3px; */
    }

    .story-navigation-label{
        height: 36px;
        line-height: 36px;
        color: white;
        font-size: 10px;
        font-weight: bold;
        /* margin: 3px; */
    }

    .story-navigation-label{
        border-radius: 18px;
        height: 36px;
        width: 36px;
        padding: 0 10px;
    }

    .story-navigation-button-and-label {
        margin: 0 3px;
    }

    .story-navigation-button {
        padding-right: 3px;
    }

    .story-navigation-button-group .story-navigation-button {
        display: block;
    }

    .story-navigation-label{
        display: none;
        border: none; 
        width: auto;
        margin-right: 15px;
    }

    .story-navigation-label span{
        display: inline;
    }

    .story-navigation-button-and-label:hover .story-navigation-label {
        display: block;
    }
    
    /* Breakpoints at 576px, 768px, 992px, and 1200px (Bootstrap). */

    @media (min-width: 576px){

    }

    @media (min-width: 768px){
  
        .story-navigation-button-and-label {
            margin: 3px 0;
        }
        
    }
    
    @media (min-width: 1200px){

    }


</style>

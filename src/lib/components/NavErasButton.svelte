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
            <div class="story-navigation-button" class:has-text={!!buttonText}>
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
        --button-border: 1.25px;
        position: relative;
        background-color: white;
        border: var(--button-border) solid var(--color-icon-grey);
    }

    /* Era icon: each SVG is the designer's 36x36 frame with the circle left out, used as a
       mask so CSS sets its colour (--icon-colour). The layer covers the whole button, border
       included, so the drawing sits exactly where it was placed in the frame. Buttons without
       an --icon (Intro) get a fully transparent mask, i.e. no icon. */
    .story-navigation-button::before {
        content: "";
        position: absolute;
        inset: calc(-1 * var(--button-border));
        pointer-events: none;
        background-color: var(--icon-colour, var(--color-icon-grey));
        -webkit-mask: var(--icon, linear-gradient(transparent, transparent)) center / 100% 100% no-repeat;
        mask: var(--icon, linear-gradient(transparent, transparent)) center / 100% 100% no-repeat;
    }

    /* Styles for .era-pre-colonial */
    .era-pre-1600s .story-navigation-button {
        --icon: url($lib/images/icons/era1.svg);
    }
    .era-pre-1600s.active .story-navigation-button, .era-pre-1600s:hover .story-navigation-button {
        --icon-colour: white;
        border-color: #5199C7;
    }

    .story-navigation-button-and-label.era-pre-1600s, .era-pre-1600s.active .story-navigation-button, .era-pre-1600s:hover .story-navigation-button {
        background-color: #5199C7;
    }

    /* Styles for .era-early-european-settlement */
    .era-early-european-settlement .story-navigation-button {
        --icon: url($lib/images/icons/era2.svg);
    }
    
    .era-early-european-settlement.active .story-navigation-button, .era-early-european-settlement:hover .story-navigation-button {
        --icon-colour: white;
        border-color: #70AC00;
    }

    .story-navigation-button-and-label.era-early-european-settlement, .era-early-european-settlement.active .story-navigation-button, .era-early-european-settlement:hover .story-navigation-button {
        background-color: #70AC00;
    }
  
    /* Styles for .era-urban-industrial */
    .era-urban-industrial .story-navigation-button {
        --icon: url($lib/images/icons/era3.svg);
    }
    
    .era-urban-industrial.active .story-navigation-button, .era-urban-industrial:hover .story-navigation-button {
        --icon-colour: white;
        border-color: #9762AF;
    }

    .story-navigation-button-and-label.era-urban-industrial, .era-urban-industrial.active .story-navigation-button, .era-urban-industrial:hover .story-navigation-button {
        background-color: #9762AF;
    }
    
    /* Styles for .era-migration */
    .era-deindustrialization .story-navigation-button {
        --icon: url($lib/images/icons/era4.svg);
    }
    
    .era-deindustrialization:hover .story-navigation-button {
        --icon-colour: white;
        border-color: #D0B000;
    }

    .story-navigation-button-and-label.era-deindustrialization, .story-navigation-button-and-label.era-deindustrialization:hover .story-navigation-button {
        background-color: #D0B000;
    }

    /* Styles for .era-activism-deindustrialization */
    .era-the-future .story-navigation-button {
        --icon: url($lib/images/icons/era5.svg);
    }
    .era-the-future.active .story-navigation-button, .era-the-future:hover .story-navigation-button {
        --icon-colour: white;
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

    /* Text buttons (Intro): no padding, and centre the text in the circle inside the border. */
    .story-navigation-button.has-text {
        padding: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        line-height: 1;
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

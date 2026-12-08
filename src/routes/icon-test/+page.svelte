<!--
    Hidden page for checking era icon exports with the designer. Not linked from anywhere.
    It renders the icons with the same CSS the era buttons use (36px border-box button,
    1.25px ring, SVG as a mask coloured by CSS) and shows how 1x and 2x screens rasterise them.
-->
<script>
    import { onMount } from 'svelte';
    import era1 from '$lib/images/icons/era1.svg';
    import era2 from '$lib/images/icons/era2.svg';
    import era3 from '$lib/images/icons/era3.svg';
    import era4 from '$lib/images/icons/era4.svg';
    import era5 from '$lib/images/icons/era5.svg';
    // The era 1 icon before the 36x36 re-export, kept here for comparison.
    import era1Previous from './era1-previous.svg';

    const eras = [era1, era2, era3, era4, era5];

    let newUrl = $state(era1);
    let newLabel = $state('New export');
    let status = $state('');
    let tried = $state(false);
    let dpr = $state(1);
    let fileInput;

    // Each loupe draws one 36px button onto a real pixel grid, then is shown enlarged without smoothing.
    const loupes = [
        { key: 'old', scale: 1, colour: 'black', caption: '1× screen, black' },
        { key: 'old', scale: 1, colour: 'grey', caption: '1× screen, site grey' },
        { key: 'old', scale: 2, colour: 'grey', caption: '2× screen, site grey' },
        { key: 'new', scale: 1, colour: 'black', caption: '1× screen, black' },
        { key: 'new', scale: 1, colour: 'grey', caption: '1× screen, site grey' },
        { key: 'new', scale: 2, colour: 'grey', caption: '2× screen, site grey' }
    ];
    let canvases = $state([]);

    // Give an SVG without width/height a size from its viewBox, so every browser can draw it to a canvas.
    function sized(text) {
        const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
        const svg = doc.documentElement;
        if (svg.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null;
        const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
        if (!svg.getAttribute('width') && vb.length === 4) {
            svg.setAttribute('width', String(vb[2]));
            svg.setAttribute('height', String(vb[3]));
        }
        return { text: new XMLSerializer().serializeToString(svg), vb };
    }

    async function loadImage(url) {
        const s = sized(await (await fetch(url)).text());
        const src = URL.createObjectURL(new Blob([s.text], { type: 'image/svg+xml' }));
        return new Promise((resolve, reject) => {
            const im = new Image();
            im.onload = () => resolve(im);
            im.onerror = reject;
            im.src = src;
        });
    }

    // Compose a button the way the site does: ring first, then the icon layer coloured through its shape.
    function drawButton(canvas, im, scale, colour, fitPrevious) {
        const css = getComputedStyle(document.documentElement);
        const grey = css.getPropertyValue('--color-icon-grey').trim() || '#8A8A8A';
        const px = 36 * scale;
        canvas.width = px;
        canvas.height = px;
        const c = canvas.getContext('2d');
        c.fillStyle = '#fff';
        c.fillRect(0, 0, px, px);
        c.beginPath();
        c.arc(px / 2, px / 2, (18 - 0.625) * scale, 0, Math.PI * 2);
        c.lineWidth = 1.25 * scale;
        c.strokeStyle = grey;
        c.stroke();

        const t = document.createElement('canvas');
        t.width = px;
        t.height = px;
        const tc = t.getContext('2d');
        if (fitPrevious) {
            // The previous icon was fitted into 70% of the 33.5px area inside the ring, centred.
            const box = 0.7 * (36 - 2.5) * scale;
            const k = Math.min(box / im.width, box / im.height);
            const w = im.width * k;
            const h = im.height * k;
            tc.drawImage(im, (px - w) / 2, (px - h) / 2, w, h);
        } else {
            tc.drawImage(im, 0, 0, px, px);
        }
        tc.globalCompositeOperation = 'source-in';
        tc.fillStyle = colour === 'black' ? '#000' : grey;
        tc.fillRect(0, 0, px, px);
        c.drawImage(t, 0, 0);
    }

    async function drawLoupes() {
        const images = { old: await loadImage(era1Previous), new: await loadImage(newUrl) };
        loupes.forEach((l, i) => {
            if (canvases[i]) drawButton(canvases[i], images[l.key], l.scale, l.colour, l.key === 'old');
        });
    }

    async function onFile(event) {
        const file = event.currentTarget.files?.[0];
        if (!file) return;
        const s = sized(await file.text());
        if (!s) {
            status = 'That file isn’t a readable SVG.';
            return;
        }
        newUrl = URL.createObjectURL(new Blob([s.text], { type: 'image/svg+xml' }));
        newLabel = 'Your file';
        const frame = s.vb.length === 4 ? `${s.vb[2]}×${s.vb[3]} frame` : 'no viewBox';
        status = `Showing ${file.name} (${frame}).`;
        tried = true;
        drawLoupes();
    }

    function reset() {
        newUrl = era1;
        newLabel = 'New export';
        status = '';
        tried = false;
        if (fileInput) fileInput.value = '';
        drawLoupes();
    }

    onMount(() => {
        dpr = window.devicePixelRatio || 1;
        drawLoupes();
    });
</script>

<svelte:head>
    <title>Era icon rendering test</title>
    <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main style={`--old: url("${era1Previous}"); --new: url("${newUrl}");`}>
    <section>
        <h1>Era 1 icon at its real size</h1>
        <p class="lede">
            The site draws the exported shapes as they are: it doesn’t thin, scale or redraw them. The icon
            reads lighter for three reasons you can see below. The site shows it in mid grey rather than black;
            many of its lines are thinner than in the previous version; and on a standard (1×) screen, lines
            under a pixel wide are drawn as paler pixels.
        </p>
        <p class="note">
            {#if dpr >= 2}
                This screen draws {dpr} device pixels per CSS pixel (Retina), so the 36px buttons below use
                {Math.round(36 * dpr)} pixels across.
            {:else}
                This screen draws 1 device pixel per CSS pixel, so the 36px buttons below use 36 pixels across.
            {/if}
        </p>
    </section>

    <section>
        <h2>At 36px, as the site draws it</h2>
        <p class="note">
            Each button uses the site’s own CSS: a 36×36 box, a 1.25px ring, and the SVG used as a mask so
            CSS sets its colour. View this page at 100% browser zoom.
        </p>
        <div class="scroll">
            <table>
                <thead>
                    <tr>
                        <th></th>
                        <th>Black, no circle</th>
                        <th>Black, with circle</th>
                        <th>Grey, with circle<br />(site at rest)</th>
                        <th>White on era colour<br />(hover and active)</th>
                    </tr>
                </thead>
                <tbody>
                    {#each [{ cls: 'old', label: 'Previous' }, { cls: 'new', label: newLabel }] as row}
                        <tr>
                            <th scope="row">{row.label}</th>
                            <td><span class="cell"><span class="btn {row.cls}" style="--c: #000"></span></span></td>
                            <td><span class="cell"><span class="btn ring {row.cls}" style="--c: #000"></span></span></td>
                            <td><span class="cell"><span class="btn ring {row.cls}" style="--c: var(--color-icon-grey)"></span></span></td>
                            <td><span class="cell blue"><span class="btn ring {row.cls}" style="--c: #fff"></span></span></td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
    </section>

    <section>
        <h2>Under the loupe: what each screen pixel gets</h2>
        <p>
            Each square below is the same 36px button, drawn by this browser onto a real pixel grid and then
            enlarged without smoothing. On a standard (1×) screen the whole icon has 36×36 pixels; a line
            thinner than one pixel is spread over a pixel as a paler shade. On a Retina (2×) screen it has
            72×72, so thin lines hold their darkness better.
        </p>
        <div class="loupes">
            {#each loupes as l, i}
                {#if i === 0}<div class="rowlab">Previous</div>{/if}
                {#if i === 3}<div class="rowlab">{newLabel}</div>{/if}
                <figure>
                    <canvas bind:this={canvases[i]} width="36" height="36" aria-label="Enlarged pixels"></canvas>
                    <figcaption>{l.caption}</figcaption>
                </figure>
            {/each}
        </div>
    </section>

    <section>
        <h2>All five at rest</h2>
        <p class="note">Line weight is easiest to judge side by side, in the grey the site uses.</p>
        <div class="five">
            {#each eras as url, i}
                <figure>
                    <span class="cell">
                        <span class="btn ring" style={`--c: var(--color-icon-grey); --i: url("${i === 0 ? newUrl : url}")`}></span>
                    </span>
                    <figcaption>Era {i + 1}</figcaption>
                </figure>
            {/each}
        </div>
    </section>

    <section>
        <h2>Try a new export</h2>
        <p>
            Choose an SVG with a 36×36 artboard and no circle. It replaces the new era 1 icon everywhere on
            this page, so you can compare it with the previous version straight away. Its colours don’t
            matter: the site uses only its shape. Nothing is uploaded; the file stays in your browser.
        </p>
        <div class="try">
            <label>
                Choose SVG
                <input bind:this={fileInput} type="file" accept=".svg,image/svg+xml" onchange={onFile} />
            </label>
            {#if tried}
                <button type="button" onclick={reset}>Back to the current export</button>
            {/if}
            <span class="note" aria-live="polite">{status}</span>
        </div>
    </section>

    <section class="facts">
        <p class="note"><b>Previous</b>: a drawing with 1-unit strokes in a 27×25 frame, which the site scaled to fit the circle.</p>
        <p class="note"><b>New export</b>: outlined shapes in a 36×36 frame, drawn at exactly 36px.</p>
    </section>
</main>

<style>
    main {
        max-width: 1100px;
        margin: 0 auto;
        padding: 32px max(5vw, 16px) 48px;
        color: #14171a;
        background: #fff;
        font: 16px/1.55 system-ui, -apple-system, 'Segoe UI', sans-serif;
    }
    section {
        margin-bottom: 40px;
    }
    h1 {
        font-size: clamp(28px, 4.4vw, 42px);
        line-height: 1.05;
        letter-spacing: -0.02em;
        margin-bottom: 12px;
    }
    h2 {
        font-size: 22px;
        line-height: 1.2;
        margin-bottom: 6px;
    }
    p {
        max-width: 68ch;
        margin-bottom: 12px;
    }
    .lede {
        font-size: 17px;
    }
    .note {
        color: #5b636b;
        font-size: 14px;
    }
    .scroll {
        overflow-x: auto;
    }
    table {
        border-collapse: collapse;
        width: 100%;
        min-width: 560px;
    }
    th,
    td {
        padding: 14px 12px;
        text-align: center;
        border-bottom: 1px solid #e6e9ec;
        font-size: 14px;
    }
    thead th {
        font-weight: 600;
        color: #5b636b;
        font-size: 13px;
        vertical-align: bottom;
    }
    tbody th {
        text-align: left;
        font-weight: 600;
        white-space: nowrap;
    }
    tbody tr:last-child > * {
        border-bottom: 0;
    }
    .cell {
        display: inline-grid;
        place-items: center;
        padding: 8px;
        border-radius: 8px;
    }
    .cell.blue {
        background: var(--color-era-1);
    }

    /* The site's era button: 36px border-box, 1.25px ring, icon layer over the whole box. */
    .btn {
        --b: 1.25px;
        position: relative;
        display: block;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: var(--b) solid transparent;
    }
    .btn.ring {
        border-color: var(--color-icon-grey);
    }
    .blue .btn.ring {
        border-color: var(--color-era-1);
    }
    .btn::before {
        content: '';
        position: absolute;
        inset: calc(-1 * var(--b));
        background: var(--c);
        -webkit-mask: var(--i) center / 100% 100% no-repeat;
        mask: var(--i) center / 100% 100% no-repeat;
    }
    .btn.old {
        --i: var(--old);
    }
    .btn.new {
        --i: var(--new);
    }
    /* The previous icon as the site drew it: fitted into 70% of the area inside the ring. */
    .btn.old::before {
        inset: 0;
        -webkit-mask-size: 70% 70%;
        mask-size: 70% 70%;
    }

    .loupes {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 20px 16px;
        margin-top: 18px;
    }
    .rowlab {
        grid-column: 1 / -1;
        font-weight: 700;
        font-size: 15px;
        border-top: 1px solid #e6e9ec;
        padding-top: 14px;
    }
    .rowlab:first-child {
        border-top: 0;
        padding-top: 0;
    }
    figure {
        margin: 0;
    }
    canvas {
        display: block;
        width: 100%;
        max-width: 288px;
        aspect-ratio: 1;
        image-rendering: pixelated;
        image-rendering: crisp-edges;
        border: 1px solid #e6e9ec;
        border-radius: 6px;
    }
    figcaption {
        font-size: 14px;
        margin-top: 6px;
        color: #5b636b;
    }

    .five {
        display: flex;
        flex-wrap: wrap;
        gap: 18px;
        padding: 16px;
        margin-top: 14px;
        border: 1px solid #e6e9ec;
        border-radius: 10px;
    }
    .five figure {
        text-align: center;
    }
    .five .cell {
        padding: 4px;
    }

    .try {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: center;
        margin-top: 12px;
    }
    .try label,
    .try button {
        font: 600 15px/1 inherit;
        font-family: inherit;
        min-height: 44px;
        padding: 0 18px;
        border-radius: 22px;
        border: 1.5px solid var(--color-era-1);
        background: var(--color-era-1);
        color: #fff;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
    }
    .try button {
        background: transparent;
        color: #14171a;
        border-color: #d5dade;
    }
    .try label:focus-within,
    .try button:focus-visible {
        outline: 3px solid color-mix(in srgb, var(--color-era-1) 50%, transparent);
        outline-offset: 2px;
    }
    .try input {
        position: absolute;
        opacity: 0;
        width: 1px;
        height: 1px;
    }

    .facts {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px 32px;
        border-top: 1px solid #e6e9ec;
        padding-top: 18px;
    }
    .facts p {
        margin: 0;
    }

    @media (max-width: 700px) {
        .loupes {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .facts {
            grid-template-columns: minmax(0, 1fr);
        }
    }
    @media (max-width: 420px) {
        .loupes {
            grid-template-columns: minmax(0, 1fr);
        }
    }
</style>

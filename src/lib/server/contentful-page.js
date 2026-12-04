import { BLOCKS } from '@contentful/rich-text-types';
import { documentToHtmlString } from '@contentful/rich-text-html-renderer';

import contentfulFetch from '$lib/contentful-fetch';
import captionToHtml from '$lib/caption-to-html';

/**
 * Fetch a "Page" entry (content type: Page; fields: title, slug, body) by slug
 * and return { title, slug, body } with body rendered to HTML.
 *
 * Returns null (and logs a warning) if the entry isn't found or published, or the
 * request fails, so a missing page hides its UI rather than breaking the build.
 *
 * @param {string} slug
 * @returns {Promise<{ title: string, slug: string, body: string } | null>}
 */
export default async function fetchPage(slug) {
	const query = `
	{
		pageCollection(where: {slug: ${JSON.stringify(slug)}}, limit: 1) {
			items {
				title
				slug
				body {
					json
					links {
						assets {
							block {
								title
								description
								url
								sys {
									id
								}
							}
						}
					}
				}
			}
		}
	}`;

	try {
		const response = await contentfulFetch(query);
		if (!response.ok) {
			console.warn(`WARNING: Contentful page "${slug}" request failed: ${response.status} ${response.statusText}`);
			return null;
		}

		const { data, errors } = await response.json();
		if (errors) console.warn(`WARNING: Contentful page "${slug}" query errors:`, errors);

		const page = data?.pageCollection?.items?.[0];
		if (!page) {
			console.warn(`WARNING: No published Page found in CMS for slug: ${slug}`);
			return null;
		}

		const assetMap = new Map();
		for (const asset of page.body?.links?.assets?.block ?? []) {
			if (asset) assetMap.set(asset.sys.id, asset);
		}

		const body = page.body
			? documentToHtmlString(page.body.json, {
					renderNode: {
						[BLOCKS.EMBEDDED_ASSET]: (node) => {
							const asset = assetMap.get(node.data.target.sys.id);
							if (!asset) return '';
							return `<figure class="figure">
								<img src="${asset.url}" class="figure-img" alt="${asset.title}">
								<figcaption class="figure-caption">${captionToHtml(asset.description)}</figcaption>
							</figure>`;
						}
					}
				})
			: '';

		return { title: page.title, slug: page.slug, body };
	} catch (err) {
		console.warn(`WARNING: Could not load Contentful page "${slug}":`, err);
		return null;
	}
}

// Converts a plain-text Contentful asset description into safe HTML for a <figcaption>.
// Text is HTML-escaped, then Markdown-style links [text](https://...) become <a> tags.
// Only http(s) URLs are linked; anything else is left as plain text.

const escapeHtml = (text) =>
	text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');

export default function captionToHtml(description) {
	if (!description) return '';
	return escapeHtml(description).replace(
		/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
		(_, text, url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`
	);
}

/**
 * Move keyboard focus to the page's main heading. Used when the button someone just pressed
 * disappears (closing the guide, resetting the demo), so focus doesn't fall back to the top of the
 * document. Waits a frame so React has finished re-rendering the page first.
 */
export const focusMainHeading = () =>
	requestAnimationFrame(() => document.querySelector<HTMLElement>("main h1")?.focus());

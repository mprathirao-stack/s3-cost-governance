/**
 * The app's own mark: three storage shelves, each shorter than the one above, for data moved to
 * cheaper tiers and trimmed. Drawn for this app; it is not an AWS logo. Fixed colours, like any
 * logo, so it looks the same in light and dark mode.
 */
export function AppMark({ className }: { className?: string }) {
	return (
		<svg aria-hidden="true" viewBox="0 0 28 28" className={className}>
			<rect width="28" height="28" rx="7" fill="#1d2840" />
			<rect x="6.5" y="7.5" width="15" height="3.2" rx="1.6" fill="#ffffff" />
			<rect x="6.5" y="12.4" width="11" height="3.2" rx="1.6" fill="#ffffff" fillOpacity="0.7" />
			<rect x="6.5" y="17.3" width="6.5" height="3.2" rx="1.6" fill="#5cc3d6" />
		</svg>
	);
}

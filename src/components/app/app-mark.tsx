/**
 * The app's own mark: a little iceberg on a wave, because most stored data sits cold, below the
 * waterline, and Glacier is one of the storage classes. One of a family of mascots across these
 * demos; generated on a local image model for this app, it is not an AWS logo. It sits on a light
 * tile so its navy outline reads on the navy header.
 */
export function AppMark({ className }: { className?: string }) {
	return (
		<span aria-hidden="true" className={className}>
			<img
				src="/brand/iceberg-64.png"
				alt=""
				width={32}
				height={32}
				className="size-full rounded-lg bg-white p-0.5"
			/>
		</span>
	);
}

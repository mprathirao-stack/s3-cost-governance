import { photoFor } from "#/lib/people";
import { teamIcon } from "#/lib/teams";
import { initials } from "#/lib/tones";

/** What Recharts passes to a custom axis tick. */
export type TickProps = { x?: number | string; y?: number | string; payload?: { value?: unknown } };

const num = (v: number | string | undefined) => (typeof v === "number" ? v : Number(v ?? 0));

/**
 * A person's face and name for a chart's category axis (a vertical bar chart). The name is the
 * label screen readers get from the chart's data; the face is decoration.
 */
export function PersonTick({ x, y, payload, width }: TickProps & { width: number }) {
	const name = String(payload?.value ?? "");
	const photo = photoFor(name);
	const left = num(x) - width + 4;
	const cy = num(y);
	const clip = `tick-face-${name.replace(/\W+/g, "-")}`;
	return (
		<g>
			<clipPath id={clip}>
				<circle cx={left + 10} cy={cy} r={10} />
			</clipPath>
			<circle cx={left + 10} cy={cy} r={10} className="fill-muted" />
			{photo ? (
				<image href={photo} x={left} y={cy - 10} width={20} height={20} clipPath={`url(#${clip})`} />
			) : (
				<text
					x={left + 10}
					y={cy}
					textAnchor="middle"
					dominantBaseline="central"
					className="fill-foreground text-[8px]"
				>
					{initials(name)}
				</text>
			)}
			<text x={left + 28} y={cy} dominantBaseline="central" className="fill-foreground text-xs">
				{name}
			</text>
		</g>
	);
}

/** A team's icon above its name, for a chart's category axis (a column chart). */
export function TeamTick({ x, y, payload, ids }: TickProps & { ids: Record<string, string> }) {
	const team = String(payload?.value ?? "");
	const id = ids[team];
	const icon = id ? teamIcon(id) : undefined;
	const cx = num(x);
	const top = num(y);
	return (
		<g>
			{icon && <image href={icon} x={cx - 10} y={top + 2} width={20} height={20} />}
			<text x={cx} y={top + (icon ? 36 : 12)} textAnchor="middle" className="fill-muted-foreground text-xs">
				{team}
			</text>
		</g>
	);
}

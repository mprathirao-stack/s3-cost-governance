import { useId, useState } from "react";
import { Button } from "#/components/ui/button";
import { Label } from "#/components/ui/label";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import type { UnownedPrefix } from "#/lib/model";
import { employeesOf } from "#/lib/rules";
import { useDemo } from "./demo";

/** Pick who owns an unowned prefix; it starts on the team the hint points to. */
export function ClaimForm({
	prefix,
	onClaimed,
}: {
	prefix: UnownedPrefix;
	onClaimed: (employeeId: string) => void;
}) {
	const { portfolio: p, claim } = useDemo();
	const likely = prefix.likelyManagerId ? employeesOf(p, prefix.likelyManagerId)[0]?.id : undefined;
	const [owner, setOwner] = useState(likely ?? "");
	const [error, setError] = useState<string | null>(null);
	const id = useId();

	return (
		<form
			className="flex flex-wrap items-end gap-3"
			onSubmit={(e) => {
				e.preventDefault();
				if (!owner) {
					setError("Pick who owns it.");
					return;
				}
				try {
					claim(prefix.id, owner);
					onClaimed(owner);
				} catch (err) {
					setError(err instanceof Error ? err.message : "That claim couldn't be saved.");
				}
			}}
		>
			<div className="space-y-1.5">
				<Label htmlFor={id}>Owner for {prefix.name}</Label>
				<Select
					value={owner}
					onValueChange={(v) => {
						setOwner(v);
						setError(null);
					}}
				>
					<SelectTrigger id={id} className="w-56" aria-invalid={error ? true : undefined}>
						<SelectValue placeholder="Choose a person" />
					</SelectTrigger>
					<SelectContent>
						{p.managers.map((m) => (
							<SelectGroup key={m.id}>
								<SelectLabel>{m.team}</SelectLabel>
								{employeesOf(p, m.id).map((e) => (
									<SelectItem key={e.id} value={e.id}>
										{e.name}
									</SelectItem>
								))}
							</SelectGroup>
						))}
					</SelectContent>
				</Select>
			</div>
			<Button type="submit" className="rounded-full px-5">
				Claim<span className="sr-only"> {prefix.name}</span>
			</Button>
			{error && (
				<p role="alert" className="w-full text-destructive text-sm">
					{error}
				</p>
			)}
		</form>
	);
}

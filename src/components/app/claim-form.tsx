import { useForm } from "@tanstack/react-form";
import { useId, useState } from "react";
import { z } from "zod";
import { FieldError } from "#/components/app/field-error";
import { PersonChip } from "#/components/app/person-chip";
import { TeamMark } from "#/components/app/team-mark";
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
import { errorText } from "#/lib/form-errors";
import type { UnownedPrefix } from "#/lib/model";
import { employeesOf } from "#/lib/rules";
import { useDemo } from "./demo";

const Owner = z.string().min(1, "Pick who owns it.");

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
	const [refused, setRefused] = useState<string | null>(null);
	const id = useId();
	const form = useForm({
		defaultValues: { owner: likely ?? "" },
		onSubmit: ({ value }) => {
			try {
				claim(prefix.id, value.owner);
				onClaimed(value.owner);
			} catch (err) {
				setRefused(err instanceof Error ? err.message : "That claim couldn't be saved.");
			}
		},
	});

	return (
		<form
			noValidate
			onSubmit={(e) => {
				e.preventDefault();
				void form.handleSubmit();
			}}
		>
			<form.Field name="owner" validators={{ onSubmit: Owner }}>
				{(field) => {
					const message = errorText(field.state.meta.errors) ?? refused ?? undefined;
					return (
						<div className="flex flex-wrap items-end gap-3">
							<div className="space-y-1.5">
								<Label htmlFor={id}>Owner for {prefix.name}</Label>
								<Select
									name={field.name}
									value={field.state.value}
									onValueChange={(v) => {
										field.handleChange(v);
										setRefused(null);
									}}
								>
									<SelectTrigger
										id={id}
										className="w-56"
										onBlur={field.handleBlur}
										aria-invalid={message ? true : undefined}
										aria-describedby={message ? `${id}-error` : undefined}
									>
										<SelectValue placeholder="Choose a person" />
									</SelectTrigger>
									<SelectContent>
										{p.managers.map((m) => (
											<SelectGroup key={m.id}>
												<SelectLabel className="flex items-center gap-2">
													<TeamMark managerId={m.id} team={m.team} size="xs" />
													{m.team}
												</SelectLabel>
												{employeesOf(p, m.id).map((e) => (
													<SelectItem key={e.id} value={e.id}>
														<PersonChip name={e.name} size="xs" />
													</SelectItem>
												))}
											</SelectGroup>
										))}
									</SelectContent>
								</Select>
							</div>
							<Button type="submit">
								Claim<span className="sr-only"> {prefix.name}</span>
							</Button>
							<FieldError id={`${id}-error`} message={message} className="w-full text-sm" />
						</div>
					);
				}}
			</form.Field>
		</form>
	);
}

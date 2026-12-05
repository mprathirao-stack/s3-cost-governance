import { useNavigate } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { useDemo } from "./demo";
import { PersonChip } from "./person-chip";

/** Pretend to be any manager: picks whose team "My team" opens. A demo stand-in for sign-in. */
export function ViewAsMenu() {
	const { portfolio, viewAs, setViewAs } = useDemo();
	const navigate = useNavigate();
	const current = portfolio.managers.find((m) => m.id === viewAs);

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="outline" size="sm">
					<span className="text-muted-foreground">Viewing as</span>{" "}
					{current ? <PersonChip name={current.name} size="xs" /> : "nobody"}
					<ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-64">
				<DropdownMenuLabel className="text-muted-foreground text-xs">
					View the app as a manager
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<DropdownMenuRadioGroup
					value={viewAs}
					onValueChange={(id) => {
						setViewAs(id);
						void navigate({ to: "/teams/$managerId", params: { managerId: id } });
					}}
				>
					{portfolio.managers.map((m) => (
						<DropdownMenuRadioItem key={m.id} value={m.id}>
							<PersonChip name={m.name} team={{ managerId: m.id, name: m.team }} />
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

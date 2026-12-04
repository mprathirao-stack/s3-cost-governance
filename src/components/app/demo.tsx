import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import type { Approval, Portfolio, ReviewNote } from "#/lib/model";
import { decideApproval, proposeRetentionChange } from "#/lib/rules";

/**
 * The demo's working state. The server sends the synthetic portfolio; anything changed here
 * (budgets, decisions, new requests, notes) lives in this browser tab only and resets on reload,
 * so every visitor starts from the same story.
 */
type Demo = {
	/** The portfolio with this tab's budget changes and notes applied. */
	portfolio: Portfolio;
	approvals: Approval[];
	viewAs: string;
	setViewAs: (managerId: string) => void;
	decide: (approvalId: string, decision: "approved" | "rejected") => void;
	/** Throws with a plain message when the proposal breaks a rule; the form shows it. */
	propose: (datasetId: string, newDays: number) => void;
	setBudget: (managerId: string, budget: number) => void;
	addNote: (datasetId: string, note: ReviewNote) => void;
	reset: () => void;
	changed: boolean;
	/** Goes up by one on every reset; the page is keyed on it so half-typed forms start fresh too. */
	generation: number;
	/** The first-visit guide on the overview; closing it lasts for this tab. */
	tourOpen: boolean;
	closeTour: () => void;
};

const DemoContext = createContext<Demo | null>(null);

export function DemoProvider({ initial, children }: { initial: Portfolio; children: ReactNode }) {
	const firstManager = initial.managers[0]?.id ?? "";
	const [approvals, setApprovals] = useState(initial.approvals);
	const [budgets, setBudgets] = useState<Record<string, number>>({});
	const [notes, setNotes] = useState<Record<string, ReviewNote[]>>({});
	const [viewAs, setViewAs] = useState(firstManager);
	const [generation, setGeneration] = useState(0);
	const [tourOpen, setTourOpen] = useState(true);
	const closeTour = useCallback(() => setTourOpen(false), []);

	const portfolio = useMemo<Portfolio>(
		() => ({
			...initial,
			approvals,
			managers: initial.managers.map((m) => ({ ...m, budget: budgets[m.id] ?? m.budget })),
			datasets: initial.datasets.map((d) => {
				const added = notes[d.id];
				return added ? { ...d, reviewNotes: [...d.reviewNotes, ...added] } : d;
			}),
		}),
		[initial, approvals, budgets, notes],
	);

	const decide = useCallback(
		(id: string, decision: "approved" | "rejected") =>
			setApprovals((list) => decideApproval(list, id, decision)),
		[],
	);
	const propose = useCallback(
		(datasetId: string, newDays: number) =>
			setApprovals(proposeRetentionChange(portfolio, approvals, datasetId, newDays)),
		[portfolio, approvals],
	);
	const setBudget = useCallback(
		(managerId: string, budget: number) => setBudgets((b) => ({ ...b, [managerId]: budget })),
		[],
	);
	const addNote = useCallback(
		(datasetId: string, note: ReviewNote) =>
			setNotes((n) => ({ ...n, [datasetId]: [...(n[datasetId] ?? []), note] })),
		[],
	);
	const reset = useCallback(() => {
		setApprovals(initial.approvals);
		setBudgets({});
		setNotes({});
		setViewAs(firstManager);
		setGeneration((g) => g + 1);
	}, [initial, firstManager]);

	const changed =
		approvals !== initial.approvals || Object.keys(budgets).length > 0 || Object.keys(notes).length > 0;

	return (
		<DemoContext.Provider
			value={{
				portfolio,
				approvals,
				viewAs,
				setViewAs,
				decide,
				propose,
				setBudget,
				addNote,
				reset,
				changed,
				generation,
				tourOpen,
				closeTour,
			}}
		>
			{children}
		</DemoContext.Provider>
	);
}

export function useDemo() {
	const demo = useContext(DemoContext);
	if (!demo) throw new Error("useDemo must be used inside <DemoProvider>.");
	return demo;
}

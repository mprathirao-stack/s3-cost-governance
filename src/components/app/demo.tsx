import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import type { Approval, Dataset, Policy, Portfolio, ReviewNote } from "#/lib/model";
import { claimPrefix, decideApproval, proposeRetentionChange, proposeTierChange } from "#/lib/rules";

/**
 * The demo's working state. The server sends the synthetic portfolio; anything changed here
 * (budgets, decisions, new requests, notes, policy, claims) lives in this browser tab only and resets on reload,
 * so every visitor starts from the same story.
 */
type Demo = {
	/** The portfolio with this tab's budget changes and notes applied. */
	portfolio: Portfolio;
	approvals: Approval[];
	viewAs: string;
	setViewAs: (managerId: string) => void;
	/** The approver whose turn it is signs; throws (rejecting without a reason) for the form to show. */
	decide: (approvalId: string, decision: "approved" | "rejected", comment?: string) => void;
	/** Throws with a plain message when the proposal breaks a rule; the form shows it. */
	propose: (datasetId: string, newDays: number) => void;
	proposeTier: (datasetId: string) => void;
	/** Give an unowned prefix to a person: it becomes one of their datasets. */
	claim: (prefixId: string, employeeId: string) => void;
	setPolicy: (changes: Partial<Policy>) => void;
	resetPolicy: () => void;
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
	const [policy, setPolicyState] = useState<Partial<Policy>>({});
	const [claims, setClaims] = useState<Record<string, string>>({});
	const [viewAs, setViewAs] = useState(firstManager);
	const [generation, setGeneration] = useState(0);
	const [tourOpen, setTourOpen] = useState(true);
	const closeTour = useCallback(() => setTourOpen(false), []);

	const portfolio = useMemo<Portfolio>(() => {
		const base: Portfolio = {
			...initial,
			approvals,
			policy: { ...initial.policy, ...policy },
			managers: initial.managers.map((m) => ({ ...m, budget: budgets[m.id] ?? m.budget })),
			unowned: initial.unowned.filter((u) => !claims[u.id]),
		};
		// A claimed prefix becomes a dataset of the person who claimed it, notes and all.
		const claimed: Dataset[] = Object.entries(claims).map(([prefixId, employeeId]) =>
			claimPrefix(initial, prefixId, employeeId),
		);
		return {
			...base,
			datasets: [...initial.datasets, ...claimed].map((d) => {
				const added = notes[d.id];
				return added ? { ...d, reviewNotes: [...d.reviewNotes, ...added] } : d;
			}),
		};
	}, [initial, approvals, budgets, notes, policy, claims]);

	const decide = useCallback(
		(id: string, decision: "approved" | "rejected", comment?: string) =>
			setApprovals(decideApproval(portfolio, approvals, id, decision, comment)),
		[portfolio, approvals],
	);
	const proposeTier = useCallback(
		(datasetId: string) => setApprovals(proposeTierChange(portfolio, approvals, datasetId)),
		[portfolio, approvals],
	);
	const claim = useCallback(
		(prefixId: string, employeeId: string) => {
			claimPrefix(initial, prefixId, employeeId); // throws on an unknown prefix or person
			setClaims((c) => ({ ...c, [prefixId]: employeeId }));
		},
		[initial],
	);
	const setPolicy = useCallback(
		(changes: Partial<Policy>) => setPolicyState((p) => ({ ...p, ...changes })),
		[],
	);
	const resetPolicy = useCallback(() => setPolicyState({}), []);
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
		setPolicyState({});
		setClaims({});
		setViewAs(firstManager);
		setGeneration((g) => g + 1);
	}, [initial, firstManager]);

	const changed =
		approvals !== initial.approvals ||
		[budgets, notes, policy, claims].some((edits) => Object.keys(edits).length > 0);

	return (
		<DemoContext.Provider
			value={{
				portfolio,
				approvals,
				viewAs,
				setViewAs,
				decide,
				propose,
				proposeTier,
				claim,
				setPolicy,
				resetPolicy,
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

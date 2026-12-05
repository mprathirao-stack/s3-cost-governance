import type { ApprovalStatus, ApprovalType, StorageClass } from "./model";
import type { Tone } from "./rules";

/** The words and tone for each status, so every page labels the same thing the same way. */
export const budgetLabel = (over: boolean): { tone: Tone; label: string } =>
	over ? { tone: "critical", label: "Over budget" } : { tone: "good", label: "Within budget" };

export const reviewLabel = (overdue: boolean): { tone: Tone; label: string } =>
	overdue ? { tone: "critical", label: "Review overdue" } : { tone: "good", label: "Reviewed" };

const APPROVAL: Record<ApprovalStatus, { tone: Tone; label: string }> = {
	pending: { tone: "warning", label: "Pending" },
	approved: { tone: "good", label: "Approved" },
	rejected: { tone: "neutral", label: "Rejected" },
};

export const approvalLabel = (status: ApprovalStatus) => APPROVAL[status];

const TYPES: Record<ApprovalType, string> = {
	retention_change: "Retention change",
	deletion: "Partition deletion",
	tier_change: "Storage class change",
};

export const approvalTypeLabel = (type: ApprovalType) => TYPES[type];

/** Initials for an avatar: "Renee Castellanos" → "RC", "Maya" → "M". */
export const initials = (name: string) =>
	name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("");

/** Each storage class in its water colour from the iceberg mark: warm (Standard) to cold (Glacier). */
export const TIER_COLOR: Record<StorageClass, string> = {
	Standard: "var(--tier-standard)",
	"Infrequent Access": "var(--tier-ia)",
	"Glacier Instant Retrieval": "var(--tier-glacier)",
};

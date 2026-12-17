const MAX_SLUG_WORDS = 5;

export function plansFolderFor(topic: string, today: Date): string {
	return `docs/plans/${isoDate(today)}-${slugFor(topic)}`;
}

function isoDate(date: Date): string {
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${date.getFullYear()}-${month}-${day}`;
}

function slugFor(topic: string): string {
	const words = topic.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
	if (words.length === 0) throw new Error(`Can't name a plans folder for topic "${topic}"`);
	return words.slice(0, MAX_SLUG_WORDS).join("-");
}

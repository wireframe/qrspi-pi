export function createLineSplitter(onRecord: (record: unknown) => void): (chunk: string) => void {
	let buffered = "";
	return (chunk) => {
		buffered += chunk;
		const lines = buffered.split("\n");
		buffered = lines.pop() ?? "";
		for (const line of lines) parseLine(line, onRecord);
	};
}

function parseLine(line: string, onRecord: (record: unknown) => void) {
	const trimmed = line.endsWith("\r") ? line.slice(0, -1) : line;
	if (trimmed.trim() === "") return;
	onRecord(JSON.parse(trimmed));
}

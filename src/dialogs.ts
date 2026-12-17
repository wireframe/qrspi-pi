/** The extension dialogs QRSPI uses: the subset that works in both the TUI and RPC mode (bb). */
export interface Dialogs {
	select(title: string, options: string[]): Promise<string | undefined>;
	editor(title: string, prefill?: string): Promise<string | undefined>;
}

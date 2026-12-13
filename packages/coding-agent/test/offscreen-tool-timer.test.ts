import { Container, Spacer, TuiMainScreen } from "@earendil-works/pi-tui";
import { expect, test, vi } from "vitest";
import { VirtualTerminal } from "../../tui/test/virtual-terminal.ts";
import { createBashToolDefinition } from "../src/core/tools/bash.ts";
import { ToolExecutionComponent } from "../src/modes/interactive/components/tool-execution.ts";
import { initTheme } from "../src/modes/interactive/theme/theme.ts";

// JeanphiloGong/pi#2: a timer on an earlier parallel tool replayed the transcript every second.
test("regular mode ticks visible tools and writes the final duration of a tool in scrollback", () => {
	initTheme("dark");
	vi.useFakeTimers();
	const terminal = new VirtualTerminal(83, 40);
	const write = vi.spyOn(terminal, "write");
	const ui = new TuiMainScreen(terminal);
	const chat = new Container();
	const tool = new ToolExecutionComponent(
		"bash",
		"slow-test",
		{ command: "run-tests" },
		{},
		createBashToolDefinition(process.cwd(), { exposeSessionEnvironment: false }),
		ui,
		process.cwd(),
	);
	try {
		ui.addChild(chat);
		chat.addChild(tool);
		tool.markExecutionStarted();
		tool.updateResult({ content: [], isError: false }, true);
		ui.renderNow();
		vi.advanceTimersByTime(1000);
		ui.renderNow();
		expect(tool.render(83).join("\n")).toContain("Elapsed 1.0s");

		const laterOutput = new Spacer(45);
		chat.addChild(laterOutput);
		ui.renderNow();
		const baseline = ui.fullRedraws;
		write.mockClear();
		vi.advanceTimersByTime(3000);
		ui.renderNow();
		expect(ui.fullRedraws).toBe(baseline);
		expect(write.mock.calls.join("")).not.toContain("\x1b[3J");

		chat.removeChild(laterOutput);
		ui.renderNow();
		vi.advanceTimersByTime(1000);
		ui.renderNow();
		expect(tool.render(83).join("\n")).toContain("Elapsed 5.0s");

		chat.addChild(laterOutput);
		ui.renderNow();
		write.mockClear();
		tool.updateResult({ content: [{ type: "text", text: "tests passed" }], isError: false, durationMs: 5200 });
		ui.renderNow();
		expect(write.mock.calls.join("")).toContain("tests passed");
		expect(write.mock.calls.join("")).toContain("Took 5.2s");
	} finally {
		vi.useRealTimers();
		write.mockRestore();
	}
});

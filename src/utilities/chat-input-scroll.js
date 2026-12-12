// Twitch scrolls the Slate editor to the bottom even for a selection-only change.
// Undo that jump only if it hid the caret the user just placed in the visible text.
export function preserveChatInputScroll(event) {
	if (event.button !== 0 || event.shiftKey) return;
	const input = event.target.closest?.('[data-a-target="chat-input"][contenteditable="true"]');
	if (!input || input.scrollTop + input.clientHeight >= input.scrollHeight - 1) return;

	const top = input.scrollTop;
	const restore = () => {
		if (input.scrollTop + input.clientHeight < input.scrollHeight - 1) return;
		const selection = document.getSelection();
		if (!selection?.isCollapsed || !selection.rangeCount || !input.contains(selection.focusNode)) return;

		const caret = selection.getRangeAt(0).getBoundingClientRect();
		const hiddenBy = input.getBoundingClientRect().top - caret.bottom;
		if (caret.height && hiddenBy > 0 && hiddenBy < input.scrollTop - top) {
			input.scrollTop = top;
		}
	};
	const controller = new AbortController();
	const options = {once: true, signal: controller.signal, passive: true};
	const cancel = () => controller.abort();
	input.addEventListener('scroll', restore, options);
	input.addEventListener('keydown', cancel, options);
	input.addEventListener('wheel', cancel, options);
	setTimeout(cancel, 350);
}

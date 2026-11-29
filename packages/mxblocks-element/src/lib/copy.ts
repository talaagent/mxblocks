/** Copy exactly the displayed text; no transport, prompt, or legacy clipboard fallback. */
export async function copyDisplayedText(
  text: string,
  clipboard: Pick<Clipboard, "writeText"> = navigator.clipboard,
): Promise<void> {
  return clipboard.writeText(text);
}

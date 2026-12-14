/**
 * Copies text that is still being fetched. The clipboard write starts inside the click (or keypress)
 * that asked for it, so Safari keeps the user activation while the text arrives.
 * Rejects with the fetch's own error when the text fails.
 */
export async function copyWhenReady(text: Promise<string>): Promise<void> {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    await navigator.clipboard.writeText(await text)
    return
  }
  const blob = text.then((value) => new Blob([value], { type: 'text/plain' }))
  const writing = navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })])
  try {
    await text
  } catch (error) {
    writing.catch(() => undefined)
    throw error
  }
  await writing
}

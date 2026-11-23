export function cycleFocus(event, panel, trigger) {
  if (event.key !== 'Tab' || !panel) return
  const controls = [...panel.querySelectorAll('a[href],button:enabled,input:enabled,select:enabled,textarea:enabled')]
    .filter(node => node.tabIndex >= 0 && node.getClientRects().length)
  if (trigger) controls.unshift(trigger)
  const index = controls.indexOf(document.activeElement)
  if (index === -1 || (event.shiftKey ? index === 0 : index === controls.length - 1)) {
    event.preventDefault()
    controls[event.shiftKey ? controls.length - 1 : 0]?.focus()
  } else if (trigger && (index === 0 || (index === 1 && event.shiftKey))) {
    event.preventDefault()
    controls[event.shiftKey ? 0 : 1]?.focus()
  }
}

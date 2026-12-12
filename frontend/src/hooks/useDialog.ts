import { useEffect, useRef, useState } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Open dialogs, oldest first. Only the last one reacts to the keyboard.
const openDialogs: HTMLElement[] = [];

const focusable = (node: HTMLElement) =>
  Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);

/**
 * Keyboard behaviour shared by dialogs and drawers: moves focus in, keeps Tab
 * inside, closes on Escape and returns focus to whatever opened it.
 * Pass `trap: false` for a side panel that leaves the page usable.
 * Returns a callback ref for the dialog panel.
 */
export function useDialog<T extends HTMLElement = HTMLDivElement>(
  open: boolean,
  onClose: () => void,
  { trap = true }: { trap?: boolean } = {},
) {
  const [node, setNode] = useState<T | null>(null);
  const closeRef = useRef(onClose);
  const openerRef = useRef<HTMLElement | null>(null);

  // Read during render: an autoFocus field inside the dialog takes focus before effects run.
  if (!open) openerRef.current = null;
  else if (!openerRef.current) openerRef.current = document.activeElement as HTMLElement | null;

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open || !node) return;
    const opener = openerRef.current;
    openDialogs.push(node);

    if (!node.contains(document.activeElement)) {
      const first = focusable(node)[0];
      if (first) first.focus();
      else {
        node.tabIndex = -1;
        node.focus();
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== node) return;
      const inside = node.contains(document.activeElement);

      if (e.key === 'Escape' && (trap || inside)) {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !trap) return;

      const items = focusable(node);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (!inside || (e.shiftKey && document.activeElement === first)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      openDialogs.splice(openDialogs.lastIndexOf(node), 1);
      const hadFocus = node.contains(document.activeElement) || document.activeElement === document.body;
      // Deferred so React's development double-run does not bounce focus.
      queueMicrotask(() => {
        if (hadFocus && !openDialogs.includes(node) && opener?.isConnected) opener.focus();
      });
    };
  }, [open, node, trap]);

  return setNode;
}

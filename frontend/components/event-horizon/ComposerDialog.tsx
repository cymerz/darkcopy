'use client';

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

interface DialogProps { title: string; children: ReactNode }

// The root-level interception matcher also runs on soft links from docs and viewers.
// Only layer the dialog over an already-mounted Event Horizon landing page.
const subscribe = () => () => {};
const hasLanding = () => Boolean(document.querySelector('main > .horizon'));

export function ComposerDialog(props: DialogProps) {
  const overlay = useSyncExternalStore(subscribe, hasLanding, () => false);
  return overlay ? <Modal {...props} /> : props.children;
}

function Modal({ title, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement === document.body
      ? document.querySelector(`.eh-actions a[href="${window.location.pathname}"]`)
      : document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('textarea:not(:disabled), .dc-drop:not(:disabled)')?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  function dismiss() {
    const dialog = ref.current;
    const busy = dialog?.querySelector('[data-busy="true"]');
    if (busy || dialog?.querySelector('[data-draft="true"]')) {
      const question = busy ? 'Leave while sharing? The transfer may be interrupted.' : 'Discard this draft?';
      if (!window.confirm(question)) return;
    }
    router.back();
  }

  return (
    <dialog ref={ref} aria-label={title} className="eh-dialog"
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}>
      <div className="eh-dialog-inner">
        <button type="button" className="eh-close" aria-label="Close editor" onClick={dismiss}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7"><path d="M5 5l14 14M5 19 19 5" /></svg>
        </button>
        {children}
      </div>
    </dialog>
  );
}

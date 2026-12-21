import { useEffect, useRef, type ReactNode } from "react";

export function Dialog({ title, children, close }: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return <dialog ref={ref} aria-label={title} onCancel={close}>
    <div className="row">
      <h2>{title}</h2>
      <button onClick={close}>Fermer</button>
    </div>
    {children}
  </dialog>;
}

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Button } from "./ui.jsx";

/** Side panel built on <dialog>, which handles Escape, focus and the backdrop. */
export function Drawer({ label, onClose, children }) {
  const ref = useRef(null);

  useEffect(() => {
    ref.current.showModal?.();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-lg border-l border-line bg-surface text-ink backdrop:bg-black/40"
    >
      <div className="min-h-full p-6">
        <div className="-mt-2 mb-1 flex justify-end">
          <Button variant="ghost" icon={X} onClick={onClose} aria-label="Close details" />
        </div>
        {children}
      </div>
    </dialog>
  );
}

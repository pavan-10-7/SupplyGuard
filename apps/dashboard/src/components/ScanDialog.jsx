import { useEffect, useRef, useState } from "react";
import { ArrowUp, Folder, Package } from "lucide-react";
import { api } from "../lib/api.js";
import { getFolderName } from "../lib/format.js";
import { Button, Notice } from "./ui.jsx";

function useElapsedSeconds(isRunning) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!isRunning) return undefined;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);
  return seconds;
}

function FolderList({ folder, onOpen }) {
  return (
    <ul aria-label="Folders" className="h-64 overflow-y-auto rounded-lg border border-line bg-sunken p-1.5 text-sm">
      {folder.parent && (
        <li>
          <button type="button" onClick={() => onOpen(folder.parent)} className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-muted hover:bg-surface">
            <ArrowUp size={16} aria-hidden="true" /> Up one folder
          </button>
        </li>
      )}
      {folder.folders.map(({ name, path, isProject }) => (
        <li key={path}>
          <button type="button" onClick={() => onOpen(path)} className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left hover:bg-surface">
            {isProject ? <Package size={16} aria-hidden="true" className="flex-none text-accent" /> : <Folder size={16} aria-hidden="true" className="flex-none text-muted" />}
            <span className="min-w-0 flex-1 truncate">{name}</span>
            {isProject && <span className="text-[13px] text-muted">npm project</span>}
          </button>
        </li>
      ))}
      {folder.folders.length === 0 && <li className="p-2.5 text-muted">No folders here.</li>}
    </ul>
  );
}

/** Lets the user pick a project folder and runs the scan. */
export function ScanDialog({ onClose, onScan }) {
  const dialogRef = useRef(null);
  const [folder, setFolder] = useState(null);
  const [path, setPath] = useState("");
  const [error, setError] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const seconds = useElapsedSeconds(isScanning);

  // Counts folder requests and edits, so a slow answer can't replace something newer.
  const requestCount = useRef(0);
  const editCount = useRef(0);

  const openFolder = async (nextPath) => {
    const request = ++requestCount.current;
    const edits = editCount.current;
    try {
      const next = await api.listFolder(nextPath);
      if (request !== requestCount.current) return;
      setFolder(next);
      if (edits === editCount.current) setPath(next.path);
      setError(null);
    } catch (cause) {
      if (request === requestCount.current) setError(cause.message);
    }
  };

  useEffect(() => {
    dialogRef.current.showModal?.();
    openFolder();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsScanning(true);
    setError(null);
    try {
      await onScan(path.trim());
    } catch (cause) {
      setError(cause.message);
      setIsScanning(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="scan-title"
      onCancel={(event) => isScanning && event.preventDefault()}
      // Browsers close the dialog on a second Escape even when the first was prevented.
      onClose={() => (isScanning ? dialogRef.current.showModal() : onClose())}
      className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-line bg-surface p-6 text-ink shadow-2xl backdrop:bg-black/50"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <h2 id="scan-title" className="text-xl font-semibold">Scan a project</h2>
          <p className="mt-1 text-sm text-muted">
            Choose a folder with a package-lock.json. Your source code stays on this computer. Package names and versions are sent to OSV.
          </p>
        </div>
        <label className="block text-sm font-medium">
          Project folder
          <input
            value={path}
            onChange={(event) => {
              editCount.current += 1;
              setPath(event.target.value);
            }}
            disabled={isScanning}
            spellCheck="false"
            className="mt-1.5 h-10 w-full rounded-lg border border-line-strong bg-surface px-3 font-mono text-[13px]"
          />
        </label>
        {folder && !isScanning && <FolderList folder={folder} onOpen={openFolder} />}
        {isScanning && (
          <div role="status" className="rounded-lg bg-sunken p-4 text-sm">
            <p className="font-medium">Scanning {getFolderName(path)}</p>
            <p className="text-muted">Reading packages, checking OSV and analyzing source files. {seconds}s</p>
            <div className="mt-3 h-1 overflow-hidden rounded-full bg-line"><div className="h-full w-1/3 animate-[slide_1.400s_ease-in-out_infinite] rounded-full bg-accent" /></div>
          </div>
        )}
        {error && <Notice tone="error" title="The scan could not start"><p>{error}</p></Notice>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose} disabled={isScanning}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={isScanning || path.trim() === ""}>Start scan</Button>
        </div>
      </form>
    </dialog>
  );
}

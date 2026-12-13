"use client";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, X, AlertCircle } from "lucide-react";

type Notice = { id: number; message: string; tone: "success" | "error" };
type Confirmation = { message: string; resolve: (accepted: boolean) => void };
export function notify(message: string, tone: Notice["tone"] = "error") {
  window.dispatchEvent(
    new CustomEvent("scds:notice", {
      detail: { message, tone, id: Date.now() + Math.random() },
    }),
  );
}
export function confirmAction(message: string): Promise<boolean> {
  return new Promise((resolve) =>
    window.dispatchEvent(
      new CustomEvent("scds:confirm", { detail: { message, resolve } }),
    ),
  );
}

export function Feedback() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const pending = useRef<Confirmation | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const onNotice = (event: Event) => {
      const notice = (event as CustomEvent<Notice>).detail;
      setNotices((previous) => [...previous.slice(-2), notice]);
      const timer = setTimeout(() => {
        setNotices((previous) => previous.filter((n) => n.id !== notice.id));
        timers.delete(timer);
      }, 8000);
      timers.add(timer);
    };
    const onConfirm = (event: Event) => {
      pending.current?.resolve(false);
      pending.current = (event as CustomEvent<Confirmation>).detail;
      setConfirmation(pending.current);
    };
    window.addEventListener("scds:notice", onNotice);
    window.addEventListener("scds:confirm", onConfirm);
    return () => {
      window.removeEventListener("scds:notice", onNotice);
      window.removeEventListener("scds:confirm", onConfirm);
      timers.forEach(clearTimeout);
      pending.current?.resolve(false);
    };
  }, []);
  useEffect(() => {
    if (confirmation) dialog.current?.showModal();
    else dialog.current?.close();
  }, [confirmation]);
  const finish = (accepted: boolean) => {
    pending.current?.resolve(accepted);
    pending.current = null;
    setConfirmation(null);
  };
  return (
    <>
      <div
        className="fixed bottom-5 right-5 left-5 sm:left-auto sm:w-96 z-[100] flex flex-col gap-3"
        aria-live="polite"
        aria-atomic="false"
      >
        {notices.map((notice) => (
          <div
            key={notice.id}
            role={notice.tone === "error" ? "alert" : "status"}
            className={`feedback-notice ${notice.tone === "error" ? "border-error" : "border-success"}`}
          >
            {notice.tone === "error" ? (
              <AlertCircle className="w-5 h-5 text-error shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
            )}
            <p className="text-sm flex-1">{notice.message}</p>
            <button
              aria-label="Dismiss notification"
              onClick={() =>
                setNotices((previous) =>
                  previous.filter((n) => n.id !== notice.id),
                )
              }
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="confirmation-title"
        aria-describedby="confirmation-message"
        className="confirmation-dialog"
        onCancel={(event) => {
          event.preventDefault();
          finish(false);
        }}
      >
        <h2 id="confirmation-title" className="heading-md mb-3">
          Confirm your action
        </h2>
        <p
          id="confirmation-message"
          className="body-md text-text-secondary mb-6"
        >
          {confirmation?.message}
        </p>
        <div className="flex justify-end gap-3">
          <button
            autoFocus
            className="btn btn-secondary"
            onClick={() => finish(false)}
          >
            Cancel
          </button>
          <button className="btn btn-primary" onClick={() => finish(true)}>
            Continue
          </button>
        </div>
      </dialog>
    </>
  );
}

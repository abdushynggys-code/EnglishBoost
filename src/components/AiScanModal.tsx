import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { loadClassOverview } from "../lib/classes";
import type { ClassMember } from "../lib/classes";
import { useI18n } from "../lib/i18n";
import { ClassStudentRoster } from "./ClassStudentRoster";
import { Icon } from "./Icon";
import { PhotoCourseAssignment } from "./PhotoCourseAssignment";

export function AiScanModal({ classId, className, onClose }: {
  classId: string;
  className: string;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  const closeTimer = useRef<number>();
  const [students, setStudents] = useState<ClassMember[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [closing, setClosing] = useState(false);
  close.current = onClose;

  function requestClose() {
    if (closing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      close.current();
      return;
    }
    setClosing(true);
    closeTimer.current = window.setTimeout(() => close.current(), 150);
  }

  async function loadStudents(active = () => true) {
    try {
      const overview = await loadClassOverview(classId);
      if (!active()) return;
      setStudents(overview.members);
      setSelectedIds((current) => current.filter((id) => overview.members.some((member) => member.user_id === id)).length
        ? current.filter((id) => overview.members.some((member) => member.user_id === id))
        : overview.members.map((member) => member.user_id));
      setError("");
    } catch (cause) {
      if (active()) setError(cause instanceof Error ? cause.message : "Could not load this class.");
    }
  }

  useEffect(() => {
    let mounted = true;
    void loadStudents(() => mounted);
    return () => { mounted = false; };
  }, [classId]);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.showModal();
    const frame = window.requestAnimationFrame(() => dialog.current?.querySelector<HTMLElement>(".ai-scan-modal-close")?.focus());
    return () => {
      window.cancelAnimationFrame(frame);
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
      if (dialog.current?.open) dialog.current.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);

  return createPortal(
      <dialog className="ai-scan-modal" aria-labelledby="ai-scan-modal-title" ref={dialog} data-closing={closing}
        onCancel={(event) => { event.preventDefault(); requestClose(); }}
        onMouseDown={(event) => { if (event.target === event.currentTarget) requestClose(); }}>
        <header>
          <div><p className="eyebrow">{t("AI WORKFLOW")}</p><h2 id="ai-scan-modal-title">{t("Scan homework")}</h2><span>{className}</span></div>
          <button type="button" className="secondary ai-scan-modal-close" onClick={requestClose} aria-label={t("Close scanner")}><Icon name="close" /></button>
        </header>
        {error ? <div className="message" role="alert">{t(error)} <button className="text-button" onClick={() => void loadStudents()}>{t("Try again")}</button></div>
          : students ? <div className="ai-scan-modal-content">
            <ClassStudentRoster members={students} selectedIds={selectedIds} onChange={setSelectedIds} />
            <PhotoCourseAssignment classId={classId} students={students} selectedIds={selectedIds} onComplete={() => void loadStudents()} />
          </div>
          : <div className="ai-scan-modal-loading" role="status"><Icon name="loading" className="spin" /><span>{t("Opening AI scanner…")}</span></div>}
      </dialog>,
    document.body,
  );
}

import { useState } from "react";
import type { LearningClass } from "../lib/platform";
import type { Profile } from "../lib/types";
import { useI18n } from "../lib/i18n";
import { Icon } from "./Icon";
import { SelectMenu } from "./SelectMenu";
import { StartLiveLesson } from "./StartLiveLesson";
import { AiScanModal } from "./AiScanModal";

export function TutorToolLibrary({ classes, students }: { classes: LearningClass[]; students: Profile[] }) {
  const { t } = useI18n();
  const [classId, setClassId] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const selectedClass = classes.some((room) => room.id === classId) ? classId : (classes[0]?.id ?? "");
  const selectedRoom = classes.find((room) => room.id === selectedClass);
  return (
    <section className="tutor-library">
      <div className="tutor-library-heading"><div><p className="eyebrow">{t("TEACHING LIBRARY")}</p><h2>{t("Choose a tool")}</h2></div><span>{t("{count} tools", { count: 2 })}</span></div>
      <div className="tutor-library-grid">
        <section className="tutor-library-card ai-scan-tile">
          <div className="tutor-library-icon"><Icon name="camera" size={28} /></div>
          <p className="tutor-library-label">{t("AI WORKFLOW")}</p>
          <h2>{t("Scan homework")}</h2>
          <p>{t("Photograph student work. AI extracts the text, creates the assignment and vocabulary, then recalculates the student course.")}</p>
          <div className="tutor-library-form">
            <SelectMenu label={t("Class")} value={selectedClass} onChange={setClassId} placeholder={t("Create a class first")}
              options={classes.map((room) => ({ value: room.id, label: room.title }))} />
            {selectedClass ? <button onClick={() => setScannerOpen(true)}>{t("Open AI scanner")}<Icon name="arrow" size={16} /></button>
              : <span className="button tutor-library-disabled" aria-disabled="true">{t("Create a class first")}</span>}
          </div>
        </section>
        <StartLiveLesson students={students} />
      </div>
      {scannerOpen && selectedRoom && <AiScanModal classId={selectedRoom.id} className={selectedRoom.title} onClose={() => setScannerOpen(false)} />}
    </section>
  );
}

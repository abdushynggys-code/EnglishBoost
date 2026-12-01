import { useCallback, useEffect, useState } from "react";
import { Link } from "wouter";
import { loadClassOverview } from "../lib/classes";
import type { ClassOverview } from "../lib/classes";
import { useI18n } from "../lib/i18n";
import { useLearning } from "../lib/learningContext";
import { useLiveSync } from "../lib/liveSync";
import { usePlatform } from "../lib/platform";
import { ClassHomework } from "./ClassHomework";
import { Icon } from "./Icon";
import { PageHeading } from "./PageHeading";

type AssignmentGroup = { id: string; title: string; overview: ClassOverview };

export function TutorCourseWorkspace() {
  const { t } = useI18n();
  const { profile, demo, preview } = useLearning();
  const { state, loading: platformLoading } = usePlatform();
  const classes = state.classes.filter((room) => room.user_id === profile?.id);
  const classKey = classes.map((room) => room.id).join(",");
  const [groups, setGroups] = useState<AssignmentGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    if (!classes.length) { setGroups([]); setLoading(false); return; }
    try {
      const overviews = await Promise.all(classes.map((room) => loadClassOverview(room.id)));
      setGroups(classes.map((room, index) => ({ id: room.id, title: room.title, overview: overviews[index] })));
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load assignments.");
    } finally {
      setLoading(false);
    }
  }, [classKey]);

  useEffect(() => { setLoading(true); void reload(); }, [reload]);
  useLiveSync(profile?.id, demo || preview, ["homework_assignments", "homework_submissions"], reload);
  const assignments = groups.flatMap((group) => group.overview.work);
  const aiCount = assignments.filter((work) => work.practice_path.startsWith("/lessons/personal-")).length;
  const pending = assignments.filter((work) => work.status !== "submitted").length;

  return (
    <div className="tutor-course-page">
      <PageHeading eyebrow="TUTOR COURSE" title={t("Assignments & course")}
        description={t("Check AI-created work, correct anything that needs attention, and keep every learner's next step clear.")} />
      <div className="tutor-course-overview">
        <section className="tutor-course-tile">
          <div className="tutor-course-icon"><Icon name="homework" size={27} /></div>
          <p className="eyebrow">{t("ASSIGNMENT REVIEW")}</p>
          <h2>{t("Check before students continue")}</h2>
          <p>{t("Review the extracted instructions and edit the title, task, or due date whenever AI makes a mistake.")}</p>
          <div className="tutor-course-stats"><span><strong>{assignments.length}</strong>{t("Assignments")}</span><span><strong>{aiCount}</strong>{t("AI-created")}</span><span><strong>{pending}</strong>{t("Open")}</span></div>
          <a className="button" href="#tutor-assignment-list">{t("Review assignments")}<Icon name="arrow" size={16} /></a>
        </section>
        <section className="tutor-course-tile tutor-training-card" aria-disabled="true">
          <div className="tutor-course-card-top"><div className="tutor-course-icon"><Icon name="tutor" size={27} /></div><span className="status-badge gray">{t("Coming soon")}</span></div>
          <p className="eyebrow">{t("PROFESSIONAL DEVELOPMENT")}</p>
          <h2>{t("Tutor personal training")}</h2>
          <p>{t("Short guided training for stronger lessons, safer AI review, and feedback that helps students improve.")}</p>
          <ul><li><Icon name="check" />{t("Lesson planning")}</li><li><Icon name="check" />{t("Checking AI-generated work")}</li><li><Icon name="check" />{t("Useful student feedback")}</li></ul>
        </section>
      </div>
      <section id="tutor-assignment-list" className="tutor-assignment-library">
        <div className="tutor-assignment-heading"><div><p className="eyebrow">{t("STUDENT WORK")}</p><h2>{t("Assignments by class")}</h2></div><Link className="text-link" href="/classroom">{t("Open classes")}<Icon name="arrow" size={15} /></Link></div>
        {loading || platformLoading ? <div className="card tutor-course-loading"><Icon name="loading" className="spin" />{t("Loading assignments…")}</div>
          : error ? <div className="card message" role="alert">{t(error)} <button className="text-button" onClick={() => void reload()}>{t("Try again")}</button></div>
          : !classes.length ? <div className="card quiet-empty"><Icon name="tutor" /><h3>{t("Create a class first")}</h3><p>{t("Assignments will appear here after students join your class.")}</p><Link className="button" href="/classroom">{t("Create a class")}</Link></div>
          : groups.map((group) => <ClassHomework key={group.id} work={group.overview.work} tutor title={group.title}
              description={t("Review assignments for this class and correct AI-generated instructions before students continue.")} onChanged={() => void reload()} />)}
      </section>
    </div>
  );
}

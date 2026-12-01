import { buildCourseUnits } from "../data/course/units";
import { courseLevels } from "./course/levels";
import type { CourseUnit } from "./course/types";
import { supabase } from "./supabase";

export const premadeLiveUnits = courseLevels.flatMap((level) => buildCourseUnits(level, "everyday"));
export const liveCourseValue = (unit: CourseUnit) => `course:${unit.id}`;

export function liveCourseUnit(value: string) {
  return premadeLiveUnits.find((unit) => liveCourseValue(unit) === value);
}

export async function ensureLiveCourseUnit(tutorId: string, unit: CourseUnit) {
  const moduleNumber = Number(unit.id.match(/unit(\d+)$/)?.[1] ?? 1);
  const id = `live-course-${tutorId}-${unit.id}`;
  const writing = unit.lessons.find((lesson) => lesson.writing_prompt)?.writing_prompt;
  const activities = unit.lessons.map((lesson) => {
    const detail = lesson.text || lesson.writing_prompt || lesson.speaking_prompt || lesson.description;
    return `${lesson.title}\n${detail}`;
  }).join("\n\n");
  const { data, error } = await supabase.from("lessons").upsert({
    id,
    user_id: tutorId,
    week: Math.min(8, Math.max(1, moduleNumber)),
    title: unit.title,
    description: unit.description,
    objectives: unit.lessons.map((lesson) => lesson.title),
    activities,
    homework: writing || unit.lessons[unit.lessons.length - 1]?.description || "Review the lesson.",
    duration: 35,
    skill: "Reading",
    practice_path: `/materials/${unit.level}/${moduleNumber}`,
  }).select("id").single<{ id: string }>();
  if (error) throw new Error(error.message);
  const questions = unit.lessons.flatMap((lesson) => lesson.questions.filter((question) => question.type !== "order").slice(0, 2))
    .slice(0, 12)
    .map((question, index) => ({
      id: `${id}-q-${index + 1}`,
      user_id: tutorId,
      lesson_id: id,
      topic: unit.title,
      difficulty: question.level,
      type: question.type === "blank" ? "blank" : "choice",
      prompt: question.prompt,
      options: question.type === "blank" ? [] : question.options,
      answer: question.answer,
      explanation: question.explanation,
    }));
  if (questions.length) {
    const savedQuestions = await supabase.from("quiz_questions").upsert(questions);
    if (savedQuestions.error) throw new Error(savedQuestions.error.message);
  }
  return data.id;
}

import { useState } from 'react';
import { Card } from './Card';
import { QuestionCard } from './QuestionCard';
import { useI18n } from '../lib/i18n';
import { useLearning } from '../lib/learningContext';
import { sendClassroomAnswer } from '../lib/classroomApi';
import type { Question } from '../lib/types';
import type { ClassroomRoom, ClassroomResponse } from '../lib/classroomTypes';

export function ClassroomQuiz({
  question,
  room,
  submitted,
  refresh,
}: {
  question: Question;
  room: ClassroomRoom;
  submitted?: ClassroomResponse;
  refresh: () => Promise<void>;
}) {
  const { t } = useI18n();
  const { setNotice } = useLearning();
  const [response, setResponse] = useState(submitted?.response ?? '');
  const [checked, setChecked] = useState(!!submitted);
  const [busy, setBusy] = useState(false);
  const [id] = useState(() => crypto.randomUUID());
  async function check() {
    setBusy(true);
    try {
      await sendClassroomAnswer(room, response, id);
      setChecked(true);
      await refresh();
    } catch (cause) {
      setNotice(t(cause instanceof Error ? cause.message : 'Could not send your answer.'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      {checked ? (
        <p className="spaced">
          {t('Answer sent.')} {t('Your tutor will see your answer.')}
        </p>
      ) : (
        <fieldset disabled={busy} className="live-answer-fieldset">
          <QuestionCard question={question} response={response} checked={false} onChange={setResponse} onCheck={() => void check()} />
        </fieldset>
      )}
    </Card>
  );
}

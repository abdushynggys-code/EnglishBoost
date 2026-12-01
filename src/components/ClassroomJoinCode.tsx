import { useEffect, useState } from 'react';
import { Card } from './Card';
import { loadClassroomJoinCode } from '../lib/classroomApi';
import { useI18n } from '../lib/i18n';

export function ClassroomJoinCode({ roomId }: { roomId: string }) {
  const { t } = useI18n();
  const [code, setCode] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  useEffect(() => {
    void loadClassroomJoinCode(roomId)
      .then((value) => {
        setCode(value.code);
        setExpiresAt(value.expires_at);
      })
      .catch(() => setCode(''));
  }, [roomId]);
  return <Card title={t('Student join code')}>
    <p className="classroom-join-code">{code || '••••••••'}</p>
    <p className="muted">{t('Only the assigned student can use this code.')} {expiresAt && `${t('Expires')} ${new Date(expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`}</p>
  </Card>;
}

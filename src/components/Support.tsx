// Contact the developer (supabase/migrations/20261214000000_recovery_backup_and_support.sql):
//  - Support: a member's one conversation with the admin
//  - Inbox: the admin's list of conversations, and replying in one
//  - RecoveryRequests: members asking for their recovery key; the admin sends it (the key goes
//    straight to the member's app and is never shown here) or declines
//  - useSupportUnread: messages waiting to be read, for the menu

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { backend, type RecoveryRequest, type SupportMessage, type SupportThread } from '../lib/backend';
import { errorText, useT } from '../lib/i18n';
import './support.css';

const messageOf = (err: unknown) => (err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : String(err));

/** How often an open conversation, and the menu's count, look for new messages. */
const REFRESH_MS = 20000;

export function useSupportUnread(signedIn: boolean) {
  const [count, setCount] = useState(0);
  const refresh = useCallback(() => {
    backend.supportUnread().then(setCount, () => {});
  }, []);
  useEffect(() => {
    if (!signedIn) return;
    refresh();
    const timer = window.setInterval(refresh, REFRESH_MS * 3);
    return () => window.clearInterval(timer);
  }, [signedIn, refresh]);
  return { count, refresh };
}

function Conversation({
  messages,
  mine,
  theirName,
  placeholder,
  onSend,
}: {
  messages: SupportMessage[] | null;
  /** whether a message is from this side */
  mine(m: SupportMessage): boolean;
  theirName: string;
  placeholder: string;
  onSend(body: string): Promise<void>;
}) {
  const t = useT();
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const timeFmt = useMemo(() => new Intl.DateTimeFormat(t.locale, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), [t.locale]);

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'nearest' });
  }, [messages?.length]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onSend(draft);
      setDraft('');
    } catch (err) {
      setError(errorText(t, messageOf(err)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="chat-log" aria-live="polite">
        {messages === null && <p className="muted">{t.loading}</p>}
        {messages?.length === 0 && <p className="muted">{t.noMessages}</p>}
        {messages?.map((m) => (
          <div key={m.id} className={`chat-msg ${mine(m) ? 'is-mine' : ''}`}>
            <span className="chat-who">
              {mine(m) ? t.you : theirName} · {timeFmt.format(new Date(m.created_at))}
            </span>
            <p className="chat-body">{m.body}</p>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form className="chat-compose" onSubmit={send}>
        <textarea
          aria-label={placeholder}
          placeholder={placeholder}
          maxLength={2000}
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <button className="btn btn-primary" disabled={busy || !draft.trim()}>
          {busy ? t.sending : t.send}
        </button>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/** A member's conversation with the developer. */
export function Support({ onRead }: { onRead(): void }) {
  const t = useT();
  const [messages, setMessages] = useState<SupportMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setMessages(await backend.supportMessages());
      await backend.markSupportRead();
      onRead();
    } catch (err) {
      setMessages((m) => m ?? []);
      setError(messageOf(err));
    }
  }, [onRead]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  return (
    <section className="px-panel support" aria-labelledby="contact-title">
      <div className="composer-head">
        <h2 id="contact-title" className="panel-title">
          {t.contactTitle}
        </h2>
      </div>
      <p className="muted">{t.contactIntro}</p>
      {error && (
        <p className="form-error" role="alert">
          {errorText(t, error)}
        </p>
      )}
      <Conversation
        messages={messages}
        mine={(m) => !m.from_admin}
        theirName={t.developer}
        placeholder={t.messagePlaceholder}
        onSend={async (body) => {
          const sent = await backend.sendSupportMessage(body);
          setMessages((m) => [...(m ?? []), sent]);
        }}
      />
    </section>
  );
}

/** The admin's messages from members. */
export function Inbox({ onRead }: { onRead(): void }) {
  const t = useT();
  const [threads, setThreads] = useState<SupportThread[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dateFmt = useMemo(() => new Intl.DateTimeFormat(t.locale, { month: 'short', day: 'numeric' }), [t.locale]);
  const current = threads?.find((x) => x.member_id === open) ?? null;

  const loadThreads = useCallback(async () => {
    try {
      setThreads(await backend.supportThreads());
    } catch (err) {
      setThreads((x) => x ?? []);
      setError(messageOf(err));
    }
  }, []);

  const loadOpen = useCallback(async () => {
    if (!open) return;
    try {
      setMessages(await backend.supportMessages(open));
      await backend.markSupportRead(open);
      onRead();
    } catch (err) {
      setError(messageOf(err));
    }
  }, [open, onRead]);

  useEffect(() => {
    void loadThreads();
    const timer = window.setInterval(() => void loadThreads(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [loadThreads]);

  useEffect(() => {
    setMessages(null);
    void loadOpen().then(loadThreads);
    const timer = window.setInterval(() => void loadOpen(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [loadOpen, loadThreads]);

  return (
    <section className="px-panel support" aria-labelledby="inbox-title">
      <div className="composer-head">
        <h2 id="inbox-title" className="panel-title">
          {t.inboxTitle}
        </h2>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {errorText(t, error)}
        </p>
      )}
      <div className="inbox">
        <ul className="inbox-list">
          {threads?.length === 0 && <li className="muted">{t.inboxEmpty}</li>}
          {threads?.map((x) => (
            <li key={x.member_id}>
              <button className={`inbox-thread ${open === x.member_id ? 'is-on' : ''}`} onClick={() => setOpen(x.member_id)}>
                <span className="inbox-name">
                  {x.display_name}
                  {x.username && <span className="muted small"> @{x.username}</span>}
                  {x.unread > 0 && <span className="mod-count">{x.unread}</span>}
                </span>
                <span className="muted small inbox-last">
                  {dateFmt.format(new Date(x.last.created_at))} · {x.last.body}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="inbox-open">
          {current ? (
            <Conversation
              messages={messages}
              mine={(m) => m.from_admin}
              theirName={current.display_name}
              placeholder={t.replyTo(current.display_name)}
              onSend={async (body) => {
                const sent = await backend.sendSupportMessage(body, current.member_id);
                setMessages((m) => [...(m ?? []), sent]);
                void loadThreads();
              }}
            />
          ) : (
            <p className="muted">{t.pickThread}</p>
          )}
        </div>
      </div>
    </section>
  );
}

/** Members asking for their recovery key, for the admin. */
export function RecoveryRequests({ backups, onError, onSent }: { backups: Set<string> | null; onError(msg: string): void; onSent(): void }) {
  const t = useT();
  const [requests, setRequests] = useState<RecoveryRequest[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const dateFmt = useMemo(() => new Intl.DateTimeFormat(t.locale, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), [t.locale]);

  const load = useCallback(() => {
    backend.adminRecoveryRequests().then(setRequests, (err) => {
      setRequests([]);
      onError(messageOf(err));
    });
  }, [onError]);
  useEffect(load, [load]);

  async function give(r: RecoveryRequest) {
    const name = r.display_name ?? '—';
    if (!window.confirm(t.giveKeyConfirm(name))) return;
    setBusy(r.id);
    try {
      await backend.adminSendRecoveryKey(r.user_id);
      setDone(t.keyGiven(name));
      onSent();
      load();
    } catch (err) {
      onError(messageOf(err));
    } finally {
      setBusy(null);
    }
  }

  async function decline(r: RecoveryRequest) {
    setBusy(r.id);
    try {
      await backend.adminDeclineRecovery(r.id);
      load();
    } catch (err) {
      onError(messageOf(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="recovery-requests">
      <h3 className="panel-subtitle">{t.recoveryRequests}</h3>
      {done && (
        <p className="form-info" role="status">
          {done}
        </p>
      )}
      {requests?.length === 0 && <p className="muted small">{t.noRecoveryRequests}</p>}
      {!!requests?.length && (
        <ul className="request-list">
          {requests.slice(0, 20).map((r) => (
            <li key={r.id} className="request-row">
              <span>
                <strong>{r.display_name}</strong>
                {r.username && <span className="muted small"> @{r.username}</span>}
                <span className="muted small"> · {t.askedOn(dateFmt.format(new Date(r.created_at)))}</span>
              </span>
              {r.status === 'pending' ? (
                <span className="request-actions">
                  {backups && !backups.has(r.user_id) && <span className="tag">{t.keyNotSaved}</span>}
                  <button className="btn btn-small btn-primary" disabled={busy === r.id} onClick={() => give(r)}>
                    {busy === r.id ? t.pleaseWait : t.giveKey}
                  </button>
                  <button className="btn btn-small" disabled={busy === r.id} onClick={() => decline(r)}>
                    {t.decline}
                  </button>
                </span>
              ) : (
                <span className="tag">{t.requestStatus[r.status]}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

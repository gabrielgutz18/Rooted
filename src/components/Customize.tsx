// Menu → Profile customization: put your church (src/lib/church.ts) and pick a profile cover
// (src/lib/covers.ts). It opens in the menu in
// place of the links, like Decorations. At the top, your card as friends will see it in their
// Friends list; under it the covers, the Christmas edition, each tagged with how rare it is. The
// legendary ones move. While covers are tried out only the admin has them, and the admin's switch
// (Only me / Everyone) gives them to every member.

import { useEffect, useId, useRef, useState } from 'react';
import type { Profile } from '../lib/backend';
import { COVERS, coverInfo, type CoverId, type Rarity } from '../lib/covers';
import type { EventTask } from '../lib/event';
import { useEventWords } from './ChristmasEvent';
import { useLang, useT, type Lang } from '../lib/i18n';
import { Avatar } from './Avatar';
import { ChurchForm, ChurchLine, type SaveChurch } from './Church';
import { Cover } from './Cover';
import { VerifiedBadge } from './VerifiedBadge';
import './customize.css';

const TEXT = {
  en: {
    title: 'Profile customization',
    testing: 'Testing · only you can see this',
    yourCard: 'Your card, as friends see it',
    noCover: 'No cover yet',
    covers: 'Profile covers',
    edition: 'Christmas edition',
    none: 'None',
    rarity: { common: 'Common', rare: 'Rare', legendary: 'Legendary' } satisfies Record<Rarity, string>,
    moves: 'Moves',
    locked: 'Locked',
    ended: 'The Christmas event has ended.',
    names: {
      gifts: 'Gifts',
      snowman: 'Snowman',
      tree: 'Christmas tree',
      cat: 'Cat with a gift',
      star: 'Shooting star',
      waving: 'Waving snowman',
      david: 'David and Goliath',
      jesus: 'Jesus and the candy canes',
      aurora: 'Northern lights',
      bible: 'Holy Bible',
    } satisfies Record<CoverId, string>,
    saving: 'Saving…',
    deviceOnly: 'Kept on this device for now: friends will see it once the database update for covers has been run (supabase/migrations/20261130000000_profile_covers.sql).',
    admin: 'Admin',
    whoHas: 'Who has profile covers?',
    onlyMe: { name: 'Only me', note: 'Hidden from everyone else, your cover too. They see Profile customization as “Soon”.' },
    everyone: { name: 'Everyone', note: 'Every member can pick a cover, and friends see each other’s.' },
  },
  tl: {
    title: 'I-customize ang profile',
    testing: 'Sinusubukan · ikaw lang ang nakakakita nito',
    yourCard: 'Ang card mo, gaya ng nakikita ng mga kaibigan',
    noCover: 'Wala pang cover',
    covers: 'Mga profile cover',
    edition: 'Pamaskong edisyon',
    none: 'Wala',
    rarity: { common: 'Karaniwan', rare: 'Bihira', legendary: 'Maalamat' } satisfies Record<Rarity, string>,
    moves: 'Gumagalaw',
    locked: 'Nakakandado',
    ended: 'Tapos na ang Pamaskong event.',
    names: {
      gifts: 'Mga regalo',
      snowman: 'Snowman',
      tree: 'Christmas tree',
      cat: 'Pusang may dalang regalo',
      star: 'Bulalakaw',
      waving: 'Kumakaway na snowman',
      david: 'David at Goliath',
      jesus: 'Si Hesus at ang mga candy cane',
      aurora: 'Northern lights',
      bible: 'Banal na Bibliya',
    } satisfies Record<CoverId, string>,
    saving: 'Sine-save…',
    deviceOnly: 'Nasa device na ito muna: makikita ito ng mga kaibigan kapag napatakbo na ang database update para sa mga cover (supabase/migrations/20261130000000_profile_covers.sql).',
    admin: 'Admin',
    whoHas: 'Sino ang may profile cover?',
    onlyMe: { name: 'Ako lang', note: 'Nakatago sa iba, pati ang cover mo. “Malapit na” ang nakikita nila sa I-customize ang profile.' },
    everyone: { name: 'Lahat', note: 'Puwedeng pumili ng cover ang bawat miyembro, at makikita ng magkakaibigan ang cover ng isa’t isa.' },
  },
} satisfies Record<Lang, unknown>;

export interface CoversRelease {
  everyone: boolean;
  /** saves the admin's choice; returns why it couldn't be saved, or null */
  onChange(everyone: boolean): Promise<string | null>;
}

/** Your card with your cover behind it, drawn like your row in friends' Friends lists. */
function CoverCard({ me, cover, meta }: { me: Profile; cover: CoverId | null; meta: string }) {
  return (
    <div className={`cover-card ${cover ? 'has-cover' : ''}`}>
      {cover && <Cover id={cover} className="cover-behind" />}
      <Avatar value={me.avatar} name={me.display_name} />
      <span className="cover-card-name">
        {me.display_name}
        <VerifiedBadge show={me.is_admin} />
      </span>
      <ChurchLine church={me.church} />
      <span className="cover-card-meta">{meta}</span>
    </div>
  );
}

/** A cover not won yet: the Christmas event's task that wins it, and how far they've got. */
export interface CoverLock {
  task: EventTask;
  /** the event is over, so it can't be won now */
  ended?: boolean;
  have: number;
  need: number;
}

export default function CustomizePanel({
  me,
  cover,
  onChoose,
  deviceOnly,
  release,
  released,
  lockOf,
  onChurch,
  onBack,
}: {
  me: Profile;
  cover: CoverId | null;
  /** saves the choice; returns why it couldn't be saved, or null */
  onChoose(cover: CoverId | null): Promise<string | null>;
  /** the database can't keep a cover yet, so it's kept on this device */
  deviceOnly: boolean;
  /** the admin's switch */
  release?: CoversRelease;
  /** released to everyone */
  released: boolean;
  /** a member's covers not won yet (src/lib/event.ts); left out, every cover can be picked */
  lockOf?: (id: CoverId) => CoverLock | null;
  /** saves your church; left out, it can't be changed yet (the database update hasn't been run) */
  onChurch?: SaveChurch;
  onBack(): void;
}) {
  const t = useT();
  const x = TEXT[useLang()];
  const ev = useEventWords();
  const ids = useId();
  const backBtn = useRef<HTMLButtonElement>(null);
  const back = useRef(onBack);
  back.current = onBack;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // keyboard: start on Back (the menu was just replaced), Escape goes back to the menu
  useEffect(() => {
    backBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && back.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const choose = async (id: CoverId | null) => {
    if (id === cover) return;
    setSaving(true);
    setError(null);
    setError(await onChoose(id));
    setSaving(false);
  };

  const meta = cover ? `${x.names[cover]} · ${x.rarity[coverInfo(cover).rarity]}` : x.noCover;
  return (
    <section className="side-profile custom" aria-labelledby={`${ids}-title`}>
      <div className="side-profile-head">
        <button ref={backBtn} className="btn btn-small" onClick={onBack}>
          ← {t.back}
        </button>
        <h2 id={`${ids}-title`} className="side-title">
          {x.title}
        </h2>
      </div>
      {!released && <p className="muted small custom-testing">{x.testing}</p>}

      {release && <ReleaseBox release={release} />}

      <figure className="custom-preview">
        <CoverCard me={me} cover={cover} meta={meta} />
        <figcaption className="custom-caption">{x.yourCard}</figcaption>
      </figure>

      {onChurch && <ChurchForm current={me.church} onSave={onChurch} />}

      <div className="custom-group" role="radiogroup" aria-labelledby={`${ids}-covers`} aria-busy={saving}>
        <p id={`${ids}-covers`} className="custom-group-name">
          {x.covers} · <span>{x.edition}</span>
        </p>
        <div className="custom-grid">
          <label className={`custom-tile is-none ${cover === null ? 'is-on' : ''}`}>
            <input type="radio" name={`${ids}-cover`} checked={cover === null} onChange={() => void choose(null)} />
            <span className="custom-art custom-art-none" aria-hidden="true" />
            <span className="custom-name">{x.none}</span>
          </label>
          {COVERS.map((c) => {
            const lock = lockOf?.(c.id) ?? null;
            return (
              <label key={c.id} className={`custom-tile is-${c.rarity} ${cover === c.id ? 'is-on' : ''} ${lock ? 'is-locked' : ''}`}>
                <input type="radio" name={`${ids}-cover`} checked={cover === c.id} disabled={!!lock} onChange={() => void choose(c.id)} />
                <span className="custom-art">
                  <Cover id={c.id} />
                  {lock && (
                    <span className="custom-lock" aria-hidden="true">
                      🔒
                    </span>
                  )}
                </span>
                <span className="custom-name">{x.names[c.id]}</span>
                <span className="custom-tags">
                  <span className={`custom-rarity is-${c.rarity}`}>{x.rarity[c.rarity]}</span>
                  {c.moving && <span className="custom-moves">{x.moves}</span>}
                </span>
                {lock && (
                  <span className="custom-task">
                    <b>{x.locked}:</b> {lock.ended ? x.ended : `${ev.task(lock.task)} · ${ev.days(lock.have, lock.need)}`}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </div>
      {saving && (
        <p className="muted small custom-hint" role="status">
          {x.saving}
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {deviceOnly && !error && <p className="muted small custom-device">{x.deviceOnly}</p>}
    </section>
  );
}

/** The admin's switch: Only me, or Everyone. */
function ReleaseBox({ release }: { release: CoversRelease }) {
  const x = TEXT[useLang()];
  const ids = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const choose = async (everyone: boolean) => {
    if (saving || everyone === release.everyone) return;
    setSaving(true);
    setError(null);
    setError(await release.onChange(everyone));
    setSaving(false);
  };
  return (
    <div className="custom-admin" role="radiogroup" aria-labelledby={`${ids}-who`} aria-busy={saving}>
      <p id={`${ids}-who`} className="custom-admin-title">
        <span className="tag custom-admin-tag">{x.admin}</span> {x.whoHas}
      </p>
      <div className="custom-choices">
        {([false, true] as const).map((everyone) => {
          const c = everyone ? x.everyone : x.onlyMe;
          return (
            <label key={String(everyone)} className={`custom-choice ${release.everyone === everyone ? 'is-on' : ''}`}>
              <input type="radio" name={`${ids}-release`} checked={release.everyone === everyone} onChange={() => void choose(everyone)} />
              <span className="custom-choice-name">{c.name}</span>
              <span className="custom-choice-note">{c.note}</span>
            </label>
          );
        })}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

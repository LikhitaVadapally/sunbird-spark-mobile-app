import React, { useMemo, useState } from 'react';
import { IonModal, IonSpinner } from '@ionic/react';
import useDebounce from '../../hooks/useDebounce';
import { useFrameworkNames, useLearnerFrameworkSearch } from '../../hooks/useLearnerFrameworks';
import { useSkillFrameworks } from '../../hooks/useSkillProfile';
import { targetCounts } from '../../services/skill/roleReadiness';
import type { FrameworkOption } from '../../services/skill/learnerFrameworks';
import type { SkillGap } from '../../types/skillServiceTypes';
import type { LPTFunction } from '../learningPath/lpTFunction';
import './TargetRoleSheet.css';

interface TargetRoleSheetProps {
  gap: SkillGap | undefined;
  /** Where the sheet opens: the current role's framework, else the one the learner has most skills in. */
  homeFrameworkId?: string;
  onAdd: (frameworkId: string, code: string) => void;
  disabled?: boolean;
  t: LPTFunction;
}

const k = (key: string) => `mySkills.targetPicker.${key}`;

/**
 * "Add a target role" from any of the org's frameworks, as a full-height sheet in two searchable
 * steps - framework, then role. Listing every role at once would take a `role/list` per framework,
 * which does not scale to an org with many. Ported from the portal's `targetPicker/TargetRolePicker`.
 */
export const TargetRoleSheet: React.FC<TargetRoleSheetProps> = ({ gap, homeFrameworkId, onAdd, disabled, t }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string>();
  const searchFor = useDebounce(query, 300);
  const { frameworks, isLoading, isError } = useLearnerFrameworkSearch(searchFor, open);
  const nameOf = useFrameworkNames(homeFrameworkId ? [homeFrameworkId] : []);

  // The current role's framework is pinned first while nothing is searched.
  let list: FrameworkOption[] = frameworks;
  if (homeFrameworkId && !searchFor.trim()) {
    const home = frameworks.find((f) => f.id === homeFrameworkId) ?? { id: homeFrameworkId, name: nameOf(homeFrameworkId) };
    list = [home, ...frameworks.filter((f) => f.id !== homeFrameworkId)];
  }
  // One framework in the org: nothing to choose, so go straight to its roles.
  const onlyOne = !searchFor.trim() && !isLoading && list.length === 1 ? list[0]?.id : undefined;
  const selected = picked ?? onlyOne;
  const counts = targetCounts(gap);

  const close = () => {
    setOpen(false);
    setQuery('');
    setPicked(undefined);
  };

  let frameworkBody: React.ReactNode;
  if (isError) frameworkBody = <p className="trs-note trs-note--error" role="alert">{t(k('loadError'))}</p>;
  else if (isLoading && list.length === 0) frameworkBody = <div className="trs-spinner"><IonSpinner name="crescent" /></div>;
  else if (list.length === 0) frameworkBody = <p className="trs-note">{t(k('noFrameworks'))}</p>;
  else {
    frameworkBody = (
      <ul className="trs-list" data-testid="target-picker-frameworks">
        {list.map((f) => {
          const count = counts[f.id] ?? 0;
          const sub = [f.id === homeFrameworkId ? t(k('yourFramework')) : '', count > 0 ? t(k('targetCount'), { count }) : '']
            .filter(Boolean)
            .join(' · ');
          return (
            <li key={f.id}>
              <button type="button" className="trs-row" onClick={() => setPicked(f.id)} data-testid={`target-picker-framework-${f.id}`}>
                <span className="trs-row-text">
                  <span className="trs-row-title">{f.name}</span>
                  {sub && <span className="trs-row-sub">{sub}</span>}
                </span>
                <span className="trs-chevron" aria-hidden="true">›</span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <>
      <button type="button" className="trs-open" onClick={() => setOpen(true)} disabled={disabled} data-testid="add-target-role">
        <span className="trs-open-plus" aria-hidden="true">+</span>
        {t('mySkills.addTarget')}
      </button>
      <IonModal isOpen={open} onDidDismiss={close} initialBreakpoint={1} breakpoints={[0, 1]} className="trs-sheet">
        <div className="trs-inner" data-testid="target-picker">
          <div className="trs-header">
            {selected && !onlyOne ? (
              <button type="button" className="trs-back" onClick={() => setPicked(undefined)} data-testid="target-picker-back">
                ‹ {t(k('back'))}
              </button>
            ) : (
              <span />
            )}
            <button type="button" className="trs-close" onClick={close} aria-label={t('close')}>
              ×
            </button>
          </div>
          <h2 className="trs-title">
            {selected ? t(k('roles'), { framework: list.find((f) => f.id === selected)?.name ?? nameOf(selected) }) : t('mySkills.addTarget')}
          </h2>
          {selected ? (
            <RoleStep
              key={selected}
              frameworkId={selected}
              gap={gap}
              disabled={disabled}
              onPick={(code) => {
                onAdd(selected, code);
                close();
              }}
              t={t}
            />
          ) : (
            <>
              <input
                type="search"
                className="trs-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(k('searchFrameworks'))}
                aria-label={t(k('searchFrameworks'))}
                data-testid="target-picker-framework-search"
              />
              <div className="trs-body">{frameworkBody}</div>
            </>
          )}
        </div>
      </IonModal>
    </>
  );
};

interface RoleStepProps {
  frameworkId: string;
  gap: SkillGap | undefined;
  onPick: (code: string) => void;
  disabled?: boolean;
  t: LPTFunction;
}

/** Step 2: one framework's live roles, filtered on the device as the learner types. */
const RoleStep: React.FC<RoleStepProps> = ({ frameworkId, gap, onPick, disabled, t }) => {
  const [query, setQuery] = useState('');
  const { metas, isLoading } = useSkillFrameworks([frameworkId]);
  const meta = metas[frameworkId];
  const added = new Set((gap?.targets ?? []).filter((x) => x.frameworkId === frameworkId).map((x) => x.role));
  const currentRole = gap?.current?.frameworkId === frameworkId ? gap.current.role : undefined;

  const roles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (meta?.roleCodes ?? [])
      .map((code) => ({ code, name: meta?.roleNames[code] ?? code, skills: meta?.roles[code]?.length ?? 0 }))
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [meta, query]);

  let body: React.ReactNode;
  if (isLoading && !meta) body = <div className="trs-spinner"><IonSpinner name="crescent" /></div>;
  else if ((meta?.roleCodes.length ?? 0) === 0) body = <p className="trs-note" data-testid="target-picker-no-roles">{t(k('noRoles'))}</p>;
  else if (roles.length === 0) body = <p className="trs-note">{t(k('noRoleMatch'))}</p>;
  else {
    body = (
      <ul className="trs-list" data-testid="target-picker-roles">
        {roles.map((r) => {
          let state = '';
          if (r.code === currentRole) state = t(k('current'));
          else if (added.has(r.code)) state = t(k('added'));
          return (
            <li key={r.code}>
              <button
                type="button"
                className="trs-row"
                onClick={() => onPick(r.code)}
                disabled={Boolean(state) || disabled}
                data-testid={`target-picker-role-${r.code}`}
              >
                <span className="trs-row-text">
                  <span className={`trs-row-title${state ? ' trs-row-title--muted' : ''}`}>{r.name}</span>
                  <span className="trs-row-sub">{t(k('skillCount'), { count: r.skills })}</span>
                </span>
                {state ? <span className="trs-badge">{state}</span> : <span className="trs-plus" aria-hidden="true">+</span>}
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <>
      <input
        type="search"
        className="trs-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t(k('searchRoles'))}
        aria-label={t(k('searchRoles'))}
        data-testid="target-picker-role-search"
      />
      <div className="trs-body">{body}</div>
    </>
  );
};

export default TargetRoleSheet;

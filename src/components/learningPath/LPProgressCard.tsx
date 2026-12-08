import React from 'react';
import type { LPTFunction } from './lpTFunction';
import type { LearningPathModel, LearningPathPolicy } from '../../types/learningPathTypes';
import type { RoleReadiness } from '../../services/learningPath/pathSkillStatus';

const POLICY_LABEL_KEY: Record<LearningPathPolicy, string> = {
  Fixed: 'learningPath.policy.fixed',
  Diagnostic: 'learningPath.policy.diagnostic',
  PriorLearning: 'learningPath.policy.priorLearning',
};

interface LPProgressCardProps {
  model: LearningPathModel;
  progressPct: number;
  doneLevels: number;
  batchEndDate?: string;
  /**
   * Gained / (gained + pending) for this path by the My Skills rule (see `usePathSkills`), so
   * the number matches My Skills. Absent while the profile loads - the stat then shows scope.
   */
  skillCounts?: { held: number; total: number };
  /**
   * Readiness for the path's target role (see `usePathSkills`); omitted - and nothing role-related
   * shown - when the path names no role or the role requires no skills.
   */
  role?: { name: string } & RoleReadiness;
  /** Names the role's skills that no course here teaches. */
  skillName?: (code: string) => string;
  t: LPTFunction;
}

/** Overview hero: path progress bar plus a 2x2 stat grid (Policy / Levels / Courses / Skills). */
export const LPProgressCard: React.FC<LPProgressCardProps> = ({ model, progressPct, doneLevels, batchEndDate, skillCounts, role, skillName, t }) => {
  return (
    <div className="lp-progress-card">
      <div className="lp-progress-card-header">
        <span className="lp-progress-card-pct">{progressPct}%</span>
        <span className="lp-progress-card-levels">
          {t('learningPath.levelsDone', { done: doneLevels, total: model.levels.length })}
        </span>
      </div>
      <div className="lp-progress-bar-track">
        <div className="lp-progress-bar-fill" style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }} />
      </div>
      <div className="lp-progress-stat-grid">
        <div className="lp-progress-stat">
          <span className="lp-progress-stat-label">{t('learningPath.policy.label')}</span>
          <span className="lp-progress-stat-value">{t(POLICY_LABEL_KEY[model.policy])}</span>
        </div>
        <div className="lp-progress-stat">
          <span className="lp-progress-stat-label">{t('learningPath.levels')}</span>
          <span className="lp-progress-stat-value">{model.levels.length}</span>
        </div>
        <div className="lp-progress-stat">
          <span className="lp-progress-stat-label">{t('learningPath.courses')}</span>
          <span className="lp-progress-stat-value">{model.courseTotal}</span>
        </div>
        <div className="lp-progress-stat">
          <span className="lp-progress-stat-label">{t('learningPath.skills')}</span>
          <span className="lp-progress-stat-value" data-testid="lp-progress-skills">
            {skillCounts ? `${skillCounts.held}/${skillCounts.total}` : model.allSkillCodes.length || model.allSkills.length}
          </span>
        </div>
      </div>
      {role && (
        <div className="lp-progress-role" data-testid="lp-progress-role">
          <div className="lp-progress-role-head">
            <span className="lp-progress-role-title">{t('learningPath.progressTowardRole', { role: role.name })}</span>
            <span className="lp-progress-role-pct">{role.readiness}%</span>
          </div>
          <div className="lp-progress-bar-track">
            <div className="lp-progress-bar-fill" style={{ width: `${role.readiness}%` }} />
          </div>
          <span className="lp-progress-role-met">
            {t('mySkills.metOf', { met: role.held, required: role.required })}
          </span>
          {/* The role needs these but nothing on this path teaches them - finishing here is not enough. */}
          {role.notTaught.length > 0 && (
            <p className="lp-progress-role-gap" data-testid="lp-progress-role-gap">
              {t('learningPath.notOnThisPath', { skills: role.notTaught.map((c) => (skillName ? skillName(c) : c)).join(', ') })}
            </p>
          )}
        </div>
      )}
      {batchEndDate && (
        <p className="lp-progress-batch-end">
          {t('learningPath.batchEndsOn', { date: new Date(batchEndDate).toLocaleDateString() })}
        </p>
      )}
    </div>
  );
};

export default LPProgressCard;

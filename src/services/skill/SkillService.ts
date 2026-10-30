import { getClient, ApiResponse } from '../../lib/http-client';
import type {
  SkillProfileResponse,
  SkillGapResponse,
  RecommendResponse,
  CompetencyFrameworkResponse,
} from '../../types/skillServiceTypes';

/**
 * Thin client over the competency framework v2 skill APIs, ported from the portal's
 * `services/skill/SkillService.ts`. Reached via Kong's mobile/Bearer-token gateway exactly
 * like `services/viewer/ViewerService.ts` (NOT the portal webapp's session-cookie-only
 * `/portal/...` proxy, which 401s for a Bearer token).
 *
 * ROUTING: Kong fronts each action under a per-category prefix BEFORE its own `/v1/...`
 * (`/skill/v1/profile/read`, not `/v1/skill/profile/read`) and rewrites onto the service's
 * own `/v1/skill/...`. The resolved-framework read keeps the `competency` prefix because it
 * describes the framework rather than a learner.
 *
 *   POST /skill/v1/profile/read
 *   POST /skill/v1/gap/read
 *   POST /skill/v1/recommend
 *   POST /skill/v1/role/update
 *   GET  /competency/v1/framework/read/:frameworkId
 *
 * LEARNER-FACING ONLY. The portal also wires `competency/v1/role/assign`, an admin action with
 * no mobile screen. The `/private/*` admin routes are never wired here.
 *
 * NO userId IN THE BODY - every learner-facing operation reads the user from the token.
 */
const SKILL = '/skill/v1';
const COMPETENCY = '/competency/v1';

export class SkillService {
  /** The learner's held skills. `evidence: true` expands what proved each one. */
  public profileRead(options?: { evidence?: boolean }): Promise<ApiResponse<SkillProfileResponse>> {
    return getClient().post<SkillProfileResponse>(`${SKILL}/profile/read`, {
      request: { evidence: options?.evidence ?? false },
    });
  }

  /**
   * Readiness against the learner's assigned role AND each target role.
   *
   * Passing `role` explicitly returns that single role as `current` - a preview of a role the
   * learner has not saved as a target.
   */
  public gapRead(request?: { frameworkId?: string; role?: string }): Promise<ApiResponse<SkillGapResponse>> {
    return getClient().post<SkillGapResponse>(`${SKILL}/gap/read`, { request: request ?? {} });
  }

  /** Outstanding skills plus the courses and paths that close them, best first. */
  public recommend(request?: { frameworkId?: string; role?: string }): Promise<ApiResponse<RecommendResponse>> {
    return getClient().post<RecommendResponse>(`${SKILL}/recommend`, { request: request ?? {} });
  }

  /**
   * Saves the learner's target roles. The server REPLACES the stored set with `targetRoles`, and
   * drops `currentRole` on this route - the assigned role is an admin's.
   */
  public updateTargetRoles(request: { frameworkId: string; targetRoles: string[] }): Promise<ApiResponse<unknown>> {
    return getClient().post(`${SKILL}/role/update`, { request });
  }

  /** Resolved framework: tier labels, the flat leaf list, and each role's required set. */
  public frameworkRead(frameworkId: string): Promise<ApiResponse<CompetencyFrameworkResponse>> {
    return getClient().get<CompetencyFrameworkResponse>(
      `${COMPETENCY}/framework/read/${encodeURIComponent(frameworkId)}`
    );
  }
}

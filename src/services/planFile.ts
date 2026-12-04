import { decodeShareState, encodeShareState } from "./share";
import type { ShareState } from "./share";

const PLAN_FORMAT = "wealth-freedom-plan";
const PLAN_VERSION = 1;
const MAX_PLAN_CHARS = 64 * 1024;

/** 序列化为可独立保存的计划文件；载荷复用分享契约，避免第二套校验逻辑。 */
export function serializePlanFile(state: ShareState): string {
  return JSON.stringify(
    {
      format: PLAN_FORMAT,
      version: PLAN_VERSION,
      payload: encodeShareState(state),
    },
    null,
    2,
  );
}

/** 解析计划文件并返回已验证的分享载荷；任何不符返回 null。 */
export function parsePlanFile(text: string): string | null {
  if (!text || text.length > MAX_PLAN_CHARS) return null;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (record["format"] !== PLAN_FORMAT || record["version"] !== PLAN_VERSION) return null;
  const payload = record["payload"];
  if (typeof payload !== "string" || payload.length === 0 || payload.length > 8192) return null;
  return decodeShareState(payload) ? payload : null;
}

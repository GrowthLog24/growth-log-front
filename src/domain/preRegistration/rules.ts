/**
 * 사전등록 입력 검증 규칙
 *
 * 공개 API(`/api/pre-registration`)로 들어온 요청 본문을 저장 가능한 형태로 검증합니다.
 * 필드별 필수 여부·형식 검증은 폼 화면에서 하고, 여기서는 저장소를 보호하기 위한
 * 타입과 크기 상한만 확인합니다.
 */

/** 이름 최대 길이 */
export const PRE_REGISTRATION_NAME_MAX_LENGTH = 50;

/** 폼 응답 최대 항목 수 */
export const PRE_REGISTRATION_MAX_FIELDS = 50;

/** 폼 응답 키(필드 ID) 최대 길이 */
export const PRE_REGISTRATION_FIELD_ID_MAX_LENGTH = 100;

/** 폼 응답 값 최대 길이 */
export const PRE_REGISTRATION_VALUE_MAX_LENGTH = 2000;

/** 허용하는 최대 기수 */
export const PRE_REGISTRATION_MAX_GENERATION = 1000;

/**
 * 검증을 통과한 사전등록 입력
 */
export interface PreRegistrationInput {
  generation: number;
  name: string;
  formData: Record<string, string>;
}

/**
 * 사전등록 입력 검증 결과
 */
export type PreRegistrationParseResult =
  | { ok: true; value: PreRegistrationInput }
  | { ok: false; error: string };

function fail(error: string): PreRegistrationParseResult {
  return { ok: false, error };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * 요청 본문을 사전등록 입력으로 검증·정규화합니다.
 *
 * - generation: 1 이상 PRE_REGISTRATION_MAX_GENERATION 이하의 정수
 * - name: 앞뒤 공백 제거 후 1자 이상 PRE_REGISTRATION_NAME_MAX_LENGTH자 이하
 * - formData: 문자열 값만 가진 객체, 항목 수·키 길이·값 길이 상한 이하
 *
 * @param {unknown} body - 요청 본문
 * @returns {PreRegistrationParseResult} 검증 결과 (실패 시 사용자에게 보여줄 메시지)
 *
 * @example
 * parsePreRegistrationInput({ generation: 7, name: " 홍길동 ", formData: { phone: "010" } });
 * // => { ok: true, value: { generation: 7, name: "홍길동", formData: { phone: "010" } } }
 */
export function parsePreRegistrationInput(body: unknown): PreRegistrationParseResult {
  if (!isPlainObject(body)) {
    return fail("필수 데이터가 누락되었습니다.");
  }

  const { generation, name, formData } = body;

  if (
    typeof generation !== "number" ||
    !Number.isInteger(generation) ||
    generation < 1 ||
    generation > PRE_REGISTRATION_MAX_GENERATION
  ) {
    return fail("기수 정보가 올바르지 않습니다.");
  }

  if (typeof name !== "string" || !name.trim()) {
    return fail("필수 데이터가 누락되었습니다.");
  }
  const trimmedName = name.trim();
  if (trimmedName.length > PRE_REGISTRATION_NAME_MAX_LENGTH) {
    return fail(`이름은 ${PRE_REGISTRATION_NAME_MAX_LENGTH}자 이하로 입력해주세요.`);
  }

  if (!isPlainObject(formData)) {
    return fail("필수 데이터가 누락되었습니다.");
  }

  const entries = Object.entries(formData);
  if (entries.length > PRE_REGISTRATION_MAX_FIELDS) {
    return fail("입력 항목이 너무 많습니다.");
  }

  const normalized: Record<string, string> = {};
  for (const [key, value] of entries) {
    if (key.length === 0 || key.length > PRE_REGISTRATION_FIELD_ID_MAX_LENGTH) {
      return fail("입력 항목이 올바르지 않습니다.");
    }
    if (typeof value !== "string") {
      return fail("입력 값이 올바르지 않습니다.");
    }
    if (value.length > PRE_REGISTRATION_VALUE_MAX_LENGTH) {
      return fail(`각 항목은 ${PRE_REGISTRATION_VALUE_MAX_LENGTH}자 이하로 입력해주세요.`);
    }
    normalized[key] = value;
  }

  return {
    ok: true,
    value: { generation, name: trimmedName, formData: normalized },
  };
}

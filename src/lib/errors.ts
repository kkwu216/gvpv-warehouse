export type InventoryErrorCode =
  | "ERR_MOLD_REQUIRED"
  | "ERR_PLATE_REQUIRED"
  | "ERR_DATETIME_REQUIRED"
  | "ERR_ALREADY_IN_STOCK"
  | "ERR_NOT_IN_STOCK";

export type ApiErrorCode =
  | InventoryErrorCode
  | "ERR_INVALID_REQUEST"
  | "ERR_INVALID_DIRECTION"
  | "ERR_UNAUTHORIZED"
  | "ERR_FORBIDDEN"
  | "ERR_LINES_REQUIRED"
  | "ERR_DUPLICATE_MOLD"
  | "ERR_MOLD_BUSY"
  | "ERR_NOTE_REQUIRED"
  | "ERR_SIGNATORY_REQUIRED"
  | "ERR_WRONG_STATUS"
  | "ERR_NOT_FOUND"
  | "ERR_USERNAME_INVALID"
  | "ERR_USERNAME_TAKEN"
  | "ERR_PASSWORD_SHORT"
  | "ERR_LAST_ADMIN"
  | "ERR_INVALID_ROLE";

export class AppError extends Error {
  constructor(
    public code: ApiErrorCode,
    public mold?: string,
  ) {
    super(code);
  }
}

export function appErrorStatus(code: ApiErrorCode): number {
  if (code === "ERR_UNAUTHORIZED") return 401;
  if (code === "ERR_FORBIDDEN") return 403;
  if (code === "ERR_NOT_FOUND") return 404;
  if (code === "ERR_WRONG_STATUS") return 409;
  return 422;
}

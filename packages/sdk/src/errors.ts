export class RadianError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    readonly details?: unknown,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = "RadianError";
  }
  get isEligibilityRequired() {
    return (this.details as { code?: string } | undefined)?.code === "eligibility_required";
  }
}
export class WalletRejectedError extends Error {
  constructor(message = "The wallet request was declined") {
    super(message);
    this.name = "WalletRejectedError";
  }
}

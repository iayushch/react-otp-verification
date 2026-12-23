/**
 * Mock OTP service: replace verifyOtp with a call to your own API.
 * The valid code is 482916. Latency is fixed so the loader beat always lasts the same time.
 */
export const VALID_CODE = '482916'
export const VERIFY_LATENCY_MS = 600

export interface VerifyResult {
  ok: boolean
  attemptsLeft: number
}

let attempts = 3

export function verifyOtp(code: string): Promise<VerifyResult> {
  return new Promise((resolve) => {
    window.setTimeout(() => {
      const ok = code === VALID_CODE
      if (ok) attempts = 3
      else attempts = Math.max(0, attempts - 1)
      resolve({ ok, attemptsLeft: ok ? 3 : attempts })
    }, VERIFY_LATENCY_MS)
  })
}

export function resetOtpService() {
  attempts = 3
}

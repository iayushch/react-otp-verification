# React OTP Verification

An OTP verification screen with smooth success and failure animations. The right code turns the slots green and
draws a checkmark on a glossy shield. A wrong one shakes the row, turns it red and resets.

Built with React, TypeScript, GSAP and Motion, styled with Tailwind CSS v4.

## Run it

```bash
npm install
npm run dev
```

Try `482916` (right code) or any other six digits (wrong code).

## Use it in your project
Copy the `src/otp-verification/` folder, install `gsap` and `motion` (and Tailwind CSS v4), then:

```tsx
import { OtpVerification } from './otp-verification'

<OtpVerification />
```

## Connect your API
Replace `verifyOtp` in `src/otp-verification/lib/otp.ts` with a call to your server. It returns `{ ok, attemptsLeft }`.

## Props
| Prop | Default | What it does |
| --- | --- | --- |
| `theme` | `'light'` | `'light'` or `'dark'`. |
| `accent` | `#3D7BFF` | The main colour. Any CSS hex colour. |
| `particles` | `true` | Sparks at the big moments. |
| `autoFocus` | `false` | Focus the field on mount. |

Ref methods: `focus()`, `typeDigit(d)`, `backspace()`, `submit()`, `reset()`.

---

Made by [@starloom.in](https://instagram.com/starloom.in). Leave a ⭐ if you like it!

# Calculator

A full-stack calculator with a **React + TypeScript** frontend and a **Go** REST microservice. The
frontend does no math. Every operation (add, subtract, multiply, divide, power, square root and
percentage) is computed by the backend through a single `POST /calculate` endpoint.

```
sezzle-calculator/
├── backend/    Go service (standard library only)
├── frontend/   React + TypeScript app (Vite)
└── PROMPTS.md  prompts used with the AI assistant
```

## Prerequisites

- Go 1.22 or newer
- Node.js 20 or newer, with npm

## Running locally

Start the backend and the frontend in two terminals.

**Backend** (listens on `:8080`; set `PORT` to change it):

```bash
cd backend
go run ./cmd/server
```

**Frontend** (opens on http://localhost:5173):

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server proxies `/calculate` to `http://localhost:8080`, so the browser only talks to one
origin and the backend needs no CORS handling. To point the proxy at a different backend, set
`API_TARGET` (for example `API_TARGET=http://localhost:9000 npm run dev`).

## Tests and coverage

**Backend**

```bash
cd backend
go test -cover ./...
# HTML report:
go test -coverprofile=coverage.out ./... && go tool cover -html=coverage.out -o coverage.html
```

**Frontend**

```bash
cd frontend
npm test            # run once
npm run coverage    # text summary, plus an HTML report in frontend/coverage/
```

Current coverage:

| Layer | Package / area | Statements |
|---|---|---|
| Backend | `internal/calculator` | 100% |
| Backend | `internal/api` | 97.7% |
| Backend | `cmd/server` (wiring only, untested) | 0% |
| Frontend | all of `src/` except `main.tsx` | 98.5% (58 tests) |

## API

### `POST /calculate`

Performs one operation.

**Request**

```json
{ "operation": "divide", "operands": [4200, 12] }
```

| Operation | Operands | Result |
|---|---|---|
| `add` | `[a, b]` | a + b |
| `subtract` | `[a, b]` | a − b |
| `multiply` | `[a, b]` | a × b |
| `divide` | `[a, b]` | a ÷ b |
| `power` | `[a, b]` | a^b |
| `sqrt` | `[a]` | √a |
| `percentage` | `[a]` | a ÷ 100 |

**Success**: `200 OK`

```json
{ "result": 350 }
```

**Error**: `400 Bad Request` (or `500` for unexpected failures). Every error has the same shape: a
stable `code` for programs and a `message` for people.

```json
{ "error": { "code": "division_by_zero", "message": "cannot divide by zero" } }
```

| Code | When |
|---|---|
| `invalid_request` | The body isn't valid JSON, has unknown fields, has more than one JSON value, is missing `operation`, or is over 4 KiB |
| `unknown_operation` | `operation` isn't one of the operations above |
| `invalid_operand_count` | The wrong number of operands for the operation |
| `division_by_zero` | `divide` with a zero divisor |
| `negative_sqrt` | `sqrt` of a negative number |
| `non_finite_result` | The result overflows or is undefined, e.g. `power` of `[10, 400]` or `[-8, 0.5]` |
| `internal_error` | Anything unexpected; details are logged, not returned |

### Examples

```bash
curl -X POST localhost:8080/calculate -H 'Content-Type: application/json' \
  -d '{"operation":"add","operands":[2,3]}'
# {"result":5}

curl -X POST localhost:8080/calculate -H 'Content-Type: application/json' \
  -d '{"operation":"sqrt","operands":[144]}'
# {"result":12}

curl -X POST localhost:8080/calculate -H 'Content-Type: application/json' \
  -d '{"operation":"divide","operands":[1,0]}'
# {"error":{"code":"division_by_zero","message":"cannot divide by zero"}}

curl -X POST localhost:8080/calculate -H 'Content-Type: application/json' \
  -d '{"operation":"add","operands":[1]}'
# {"error":{"code":"invalid_operand_count","message":"invalid number of operands: add expects 2, got 1"}}
```

## Design decisions

### Backend

- **One endpoint, operation in the body.** `POST /calculate` takes the operation name and an
  `operands` array. An array (rather than `a`/`b` fields) means unary operations like `sqrt` fit
  the same contract, and new operations don't change the API shape.
- **Domain separate from transport.** `internal/calculator` is pure Go with no HTTP; `internal/api`
  only decodes, validates the request shape, and maps errors to status codes. The handler depends
  on a small `Calculator` interface, which is how the 500 path is tested.
- **Operation registry.** Each operation is a `Registry` entry with an arity and an apply function.
  Operand counts are checked once, centrally, and every result goes through one NaN/Infinity guard.
  Adding an operation is one new entry; the handler and the API contract stay the same.
- **Sentinel errors mapped to stable codes.** Domain errors are `errors.Is`-comparable values; the
  API layer translates them to `code` strings the frontend can rely on, and never leaks unexpected
  error details.
- **Strict input.** Unknown fields, trailing data and oversized bodies are rejected. JSON can't carry
  NaN or Infinity, so operands are always finite.
- **Standard library only.** Go 1.22's `net/http` routing (`"POST /calculate"`) covers method
  matching, so no router dependency is needed. The server has timeouts and shuts down gracefully.

### Frontend

- **Phone-calculator model, one backend call per operation.** Operations chain left to right
  (`4,200 ÷ 12 + √144 = 362`) without operator precedence: when an operator follows a pending
  operation, the frontend asks the backend for that result and carries it forward. This keeps the
  backend a simple, stateless microservice.
- **Pure reducer plus a thin hook.** `calculator/state.ts` is a pure reducer that owns number entry,
  the pending operator and the expression line, so it's tested without React or a network.
  `calculator/useCalculator.ts` decides when a backend call is needed and feeds the result back in.
- **Injected API client.** `createCalculatorClient()` returns a `CalculateFn`; the hook and `App`
  take it as a parameter, so tests use a fake instead of mocking `fetch` globally. The client turns
  API, HTTP and network failures into one `CalculatorApiError` type.
- **Input validation in the UI.** One decimal point per number, no leading zeros, at most 15 digits
  (within float64 precision). The keypad is disabled while a request is in flight. Backend errors
  appear in a banner, and the input is kept so it can be corrected.
- **Display formatting.** Numbers are grouped (`4,200`); results are rounded to 10 decimal places to
  hide floating-point noise (`0.1 + 0.2` shows `0.3`), and very large or small values use exponential
  notation.

### Assumptions

- **Percentage** is unary, `x% = x ÷ 100`, as on most phone calculators.
- **The + key.** The mockup's keypad had no addition key, so the operator column is
  `÷ × − + =`, one row taller than the mockup.
- **`=` with nothing pending** does nothing (no "repeat last operation" behaviour).
- **The ± key, digits, `.`, `⌫` and AC** only edit local input and make no API call.
  Results can't be edited with `⌫`, only replaced.
- **Logo.** The header uses a text wordmark and a CSS gradient shape, not an official logo file.

## Not included yet

A Dockerfile for running both services together is planned but not part of this version.

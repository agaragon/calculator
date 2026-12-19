# Calculator

A full-stack calculator with a **React + TypeScript** frontend and a **Go** REST microservice.

**Live demo: https://calculator-ovm4.onrender.com/**. It runs on Render's free tier, which sleeps
when idle, so the first load can take up to a minute.

The user edits an arithmetic expression, such as `4200 ÷ 12 + √144`, as one line. They can use the
on-screen keypad, the keyboard or paste, and place the caret anywhere in it. Pressing **=** or
**Enter** sends the whole expression to the backend. The backend parses it into a syntax tree,
validates it, and evaluates it. The frontend never calculates anything.

The app was built with an AI assistant; [PROMPTS.md](PROMPTS.md) holds the prompts used in this repo.
The full session transcript, exported from Claude Code, is in
[`docs/transcript/claude-code-session.zip`](docs/transcript/claude-code-session.zip): `transcript.jsonl`
has every message and command, one JSON record per line.

```
sezzle-calculator/
├── backend/    Go service (standard library only)
├── frontend/   React + TypeScript app (Vite)
├── docs/       screenshots, coverage reports and the session transcript
└── PROMPTS.md  prompts used with the AI assistant
```

## Screenshots

Taken at phone size (375 × 812) against the running backend.

### Successful calculations

<table>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/01-typing.png" width="230" alt="Typing an expression. Nothing is sent until = or Enter."><br>
      <sub>Typing an expression. Nothing is sent until = or Enter.</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/02-result.png" width="230" alt="After Enter: the result becomes the expression, and the evaluated one moves above it."><br>
      <sub>After Enter: the result becomes the expression, and the evaluated one moves above it.</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/03-continue.png" width="230" alt="Continuing from the result. Clicking the line above would bring the old expression back."><br>
      <sub>Continuing from the result. Clicking the line above would bring the old expression back.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/04-long-expression.png" width="230" alt="A 60-character expression, the maximum, wraps onto four lines."><br>
      <sub>A 60-character expression, the maximum, wraps onto four lines.</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/05-long-result.png" width="230" alt="Its result, with precedence, parentheses, √, ^ and % applied."><br>
      <sub>Its result, with precedence, parentheses, √, ^ and % applied.</sub>
    </td>
  </tr>
</table>

### Rejected calculations

The banner shows the backend's message, and the caret moves to the problem (the amber underline marks
the field as invalid).

<table>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/06-division-by-zero.png" width="230" alt="Division by zero: 1 ÷ (2 − 2)"><br>
      <sub>Division by zero: 1 ÷ (2 − 2)</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/07-syntax-error.png" width="230" alt="Syntax error: an operator where a number should be"><br>
      <sub>Syntax error: an operator where a number should be</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/08-negative-sqrt.png" width="230" alt="Square root of a negative number (no complex results)"><br>
      <sub>Square root of a negative number (no complex results)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/09-not-real.png" width="230" alt="A power with no real result: (−8) ^ 0.5"><br>
      <sub>A power with no real result: (−8) ^ 0.5</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/10-too-large.png" width="230" alt="Beyond the range of a 64-bit float: 8^8^8^8^8^8^8"><br>
      <sub>Beyond the range of a 64-bit float: 8^8^8^8^8^8^8</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/11-result-too-long.png" width="230" alt="A result with more than 60 digits: 10^100"><br>
      <sub>A result with more than 60 digits: 10^100</sub>
    </td>
  </tr>
</table>

## Limitations

What this version can't do, and what it does at its edges:

- **Real numbers only.** There are no complex numbers, even where the mathematics allows them.
  `√-4` is `2i` and `(-8) ^ 0.5` is about `2.83i`, but both are rejected (`negative_sqrt` and
  `undefined_result`).
- **No odd roots of negative numbers through `^`.** `(-8) ^ (1/3)` has the real answer `-2`, but it
  is rejected as `undefined_result`. Floating-point powers treat any negative base with a fractional
  exponent as having no real result, and `1/3` isn't exactly a third in floating point anyway.
- **64-bit floating point.**
  - Results beyond about ±1.8 × 10³⁰⁸ are rejected (`result_too_large`).
  - Results too small to represent, below about 5 × 10⁻³²⁴, become `0` (`10 ^ -400` is `0`).
  - Only about 15–17 significant digits are exact: the backend computes `12345678901234567 + 1` as
    `12345678901234568`, and the screen shows it rounded to `12345678901234600` (see the next point).
- **Results are rounded to 15 significant digits** before they become the next expression. This hides
  floating-point noise (`0.1 + 0.2` shows `0.3`) but also rounds long results.
- **60 characters per expression**, counted as characters, not bytes. Input past the limit is cut
  off, and the backend rejects longer expressions with `expression_too_long`. A result with more than
  60 digits (for example `10 ^ 100`) can't become the next expression, so it is reported as an error.
- **No exponential notation**, in input or results: `1e5` is an invalid character, and large results
  are written out in full (hence the 60-digit limit above).
- **Only these operators:** `+ − × ÷ ^ √ %` and parentheses. There are no functions (`sin`, `log`),
  constants (`π`, `e`) or factorials.
- **`%` always means `÷ 100`**, so `200 + 10%` is `200.1`, not `220` as on some phone calculators.
- **No implicit multiplication:** write `2 × (3)`, not `2(3)`.
- **`0 ^ 0` is rejected** (`zero_to_the_zero`), because it has no agreed value. Many languages and
  calculators return `1` by convention; this one doesn't.
- **One previous expression.** Only the last successful expression is kept; there is no longer
  history.

## Run with Docker

The quickest way to try the app. Only Docker is needed:

```bash
docker build -t sezzle-calculator .
docker run --rm -p 8080:8080 sezzle-calculator
```

Then open http://localhost:8080.

The [`Dockerfile`](Dockerfile) builds in three stages:
1. Node builds the frontend into static files.
2. Go builds the backend into a static binary.
3. The final image holds only that binary and those files, on `distroless/static` as a non-root
   user (about 8 MB).

There is one container and one process: the Go server answers `/evaluate` and serves the frontend
from `STATIC_DIR` for every other path. The page and the API share an origin, so there's no CORS
or proxy to configure.

The live demo is this same image, deployed to Render's free tier by [`render.yaml`](render.yaml). It
redeploys on every push to `main`.

## Prerequisites (local development)

- Go 1.22 or newer
- Node.js 20 or newer, with npm

## Running locally

Start the backend and the frontend in two terminals.

**Backend** (listens on `:8080`; set `PORT` to change it). Without `STATIC_DIR` it serves only the
API:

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

The Vite dev server proxies `/evaluate` to `http://localhost:8080`, so the browser only talks to one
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
| Backend | `internal/expression` (lexer, parser, evaluation) | 100% |
| Backend | `internal/api` | 97.1% |
| Backend | `cmd/server` (routing tested; startup and shutdown not) | 29% |
| Frontend | all of `src/` except `main.tsx` | 97.3% (99 tests) |

The full reports are committed in [`docs/coverage/`](docs/coverage), as the challenge lists a
coverage report as a deliverable.

## API

### `POST /evaluate`

The API has a single endpoint that evaluates a whole expression, rather than one endpoint per
operation (`/add`, `/divide`, ...). This was a deliberate choice: one request can combine any
operations, with precedence and parentheses, and the backend stays the only place that validates
and calculates.

Parses and evaluates one expression of up to **60 characters** (counted as characters, not bytes).

**Request**

```json
{ "expression": "4200 ÷ 12 + √144" }
```

**Success**: `200 OK`

```json
{ "result": 362 }
```

**Error**: `400 Bad Request` (or `500` for unexpected failures). Errors in the expression include a
`position`: the index, in characters, where the problem was found. The frontend moves the caret there.

```json
{ "error": { "code": "unexpected_token", "message": "unexpected \"×\"", "position": 4 } }
```

| Code | When | Example |
|---|---|---|
| `expression_too_long` | More than 60 characters; `position` is 60 | 61 digits |
| `empty_expression` | Nothing to evaluate | `""` |
| `invalid_character` | A character that isn't part of the syntax | `2 + a` |
| `invalid_number` | A malformed or out-of-range number | `1.2.3` |
| `unexpected_token` | A token where it can't go, including implicit multiplication | `4 + × 2`, `2(3)` |
| `unexpected_end` | The expression stops in the middle | `4 +` |
| `missing_closing_parenthesis` | A `(` is never closed | `(1 + 2` |
| `unmatched_closing_parenthesis` | A `)` has no `(` | `1 + 2)` |
| `division_by_zero` | Dividing by zero, including zero to a negative power | `1 ÷ (2 − 2)`, `0 ^ -1` |
| `negative_sqrt` | The square root of a negative number | `√-4` |
| `zero_to_the_zero` | Zero raised to zero, which has no agreed value | `0 ^ 0`, `(1 − 1) ^ (2 − 2)` |
| `result_too_large` | A result beyond about 1.8 × 10³⁰⁸, the largest number a 64-bit float holds | `10 ^ 400`, `8^8^8^8^8^8^8` |
| `undefined_result` | A result that isn't a real number | `(-8) ^ 0.5` |
| `invalid_request` | The body isn't one valid JSON object with only `expression`, or is over 4 KiB (no `position`) | |
| `internal_error` | Anything unexpected; details are logged, not returned (no `position`) | |

### Syntax

| Precedence | Syntax | Meaning | Notes |
|---|---|---|---|
| 1 (highest) | `( … )` | grouping | |
| 2 | `√x` | square root | binds tightly: `√4^2` = `(√4)^2`; `√-4` is parsed (and rejected as `negative_sqrt`) |
| 3 | `x%` | percent, `x ÷ 100` | `200 × 10%` = 20 |
| 4 | `x ^ y` | power | right-associative: `2^3^2` = `2^(3^2)`; `2^-1` is allowed |
| 5 | `−x`, `+x` | sign | `-2^2` = `-(2^2)` = −4 |
| 6 | `x × y`, `x ÷ y` | multiply, divide | left-associative |
| 7 (lowest) | `x + y`, `x − y` | add, subtract | left-associative |

- Numbers look like `12`, `1.5` or `.5`.
- Spaces are ignored.
- The ASCII aliases `-`, `*` and `/` are accepted for `−`, `×` and `÷`.

### Examples

```bash
curl -X POST localhost:8080/evaluate -H 'Content-Type: application/json' \
  -d '{"expression":"4200 ÷ 12 + √144"}'
# {"result":362}

curl -X POST localhost:8080/evaluate -H 'Content-Type: application/json' \
  -d '{"expression":"(2+3)*4"}'
# {"result":20}

curl -X POST localhost:8080/evaluate -H 'Content-Type: application/json' \
  -d '{"expression":"-2^2"}'
# {"result":-4}

curl -X POST localhost:8080/evaluate -H 'Content-Type: application/json' \
  -d '{"expression":"4 + × 2"}'
# {"error":{"code":"unexpected_token","message":"unexpected \"×\"","position":4}}

curl -X POST localhost:8080/evaluate -H 'Content-Type: application/json' \
  -d '{"expression":"1/0"}'
# {"error":{"code":"division_by_zero","message":"cannot divide by zero","position":1}}
```

## Domain model

The **expression** is the central concept on both sides, but each side does something different
with it. The frontend only writes to it and erases from it. The backend parses and evaluates it.

**Frontend.** Every way of entering input is a `Source`. Each one edits the `Expression` through
the same commands, and only `=` and Enter send it to the backend.

```mermaid
classDiagram
    direction TB

    class Source {
        <<interface>>
    }
    class Keypad
    class Keyboard
    class Clipboard
    class History
    class Expression {
        -text string
        -selection Selection
        +insert(text)
        +remove(direction)
        +select(start, end)
        +clear()
    }
    class Selection {
        +start int
        +end int
    }
    class ExpressionClient {
        +evaluate(expression) number
    }

    Keypad ..|> Source
    Keyboard ..|> Source
    Clipboard ..|> Source
    History ..|> Source
    Source ..> Expression : insert / remove / select
    Expression *-- Selection : caret
    Expression ..> ExpressionClient : text sent on = or Enter
```

**Backend.** `ExpressionClient` posts the expression text to `POST /evaluate`. The backend parses it
into a syntax tree of operations, which evaluates itself from the root down.

```mermaid
classDiagram
    direction TB

    class Expression["Expression (text)"]
    class Parser {
        +Parse(text) SyntaxTree
    }
    class SyntaxTree {
        +Text string
        +Root Operation
        +Evaluate() number
    }
    class Operation {
        <<interface>>
        +Evaluate() number
    }
    class NumberLiteral
    class UnaryOperation
    class BinaryOperation
    class Error {
        +Code string
        +Message string
        +Position int
    }

    Expression --> Parser : parsed by
    Parser ..> SyntaxTree : produces
    Parser ..> Error : raises
    SyntaxTree o-- Operation : root
    Operation <|.. NumberLiteral
    Operation <|.. UnaryOperation
    Operation <|.. BinaryOperation
    UnaryOperation o-- Operation : operand
    BinaryOperation o-- Operation : left, right
```

### Backend: [`internal/expression`](backend/internal/expression)

- **The backend doesn't know about calculators.** It receives expression text and returns a value
  or an error.
- **Lexer, parser, tree.**
  - `lexer.go` turns text into tokens and records each token's character position.
  - `parser.go` is a recursive-descent parser. It has one function per precedence level, and its
    grammar is documented at the top of the file.
  - The parser builds a `SyntaxTree` of `Operation` nodes using the Composite pattern: a
    `BinaryOperation`'s operands are themselves `Operation`s. So `4200 ÷ 12 + √144` becomes
    `(+ (÷ 4200 12) (√ 144))`.
  - Precedence and parentheses decide the tree's shape. Evaluation walks the tree from the leaves up.
- **Operators are data.** `operators.go` declares each operator with its symbol and `Apply` function.
  The precedence tables map tokens to operators. Adding an operator means one declaration plus its
  place in the grammar.
- **Errors carry a position.** Parsing errors point at the offending token. Evaluation errors, such
  as division by zero, point at the operator that failed. Every result goes through a single
  NaN/Infinity check.
- **Thin HTTP layer.** `internal/api` decodes the request strictly, calls an `Evaluator` interface,
  and maps `*expression.Error` to a 400 response with code, message and position. Anything else
  becomes a 500 that doesn't leak details. It uses only the standard library: Go 1.22's
  `"POST /evaluate"` route pattern handles method matching.

### Frontend: [`src/`](frontend/src)

- **[`Expression`](frontend/src/expression/Expression.ts)** is an immutable value: the text plus a
  [`Selection`](frontend/src/expression/Selection.ts), which is a caret or a range. It has
  `insert(text)`, `remove(direction)`, `select(start, end)` and `clear()`, and it never calculates.
  `insert` replaces the selection, maps ASCII aliases (`*` → `×`) and drops characters an expression
  can't contain, so pasted text is cleaned the same way as typed text.
- **Sources** ([`src/sources/`](frontend/src/sources)) turn raw input into commands: `insert`,
  `remove`, `select`, `clear` and `evaluate`.
  - **Keypad:** each key is a command.
  - **Keyboard:** keys become commands. Arrows, Home/End and Ctrl/Cmd shortcuts are left to the
    browser.
  - **Clipboard:** paste becomes an insert, and cut copies the selection and removes it. Browser
    edits that arrive without those events, such as undo or autocorrect, are turned into the same
    commands by diffing the text.
  - **History:** clicking the previous expression replaces the current one with it, as a `select`
    of everything, a `remove` and an `insert`.
- **Only `evaluate` reaches the backend.** [`useCalculator`](frontend/src/calculator/useCalculator.ts)
  sends edit commands to a pure reducer, [`state.ts`](frontend/src/calculator/state.ts). Only `=` and
  Enter call the API client.
  - A successful evaluation replaces the expression with its result, so the user keeps working from
    it. The evaluated expression moves to the line above.
  - Changing the text clears the error. Moving the caret keeps it.
  - An error with a position moves the caret to it.
- **The whole expression is in focus.** [`ExpressionInput`](frontend/src/components/ExpressionInput.tsx)
  is one `<textarea>` whose value and caret follow the model. It wraps at any character and grows
  to at most four lines; its font is sized to the screen's width so four lines hold the 60-character
  limit, which `Expression.insert` enforces by cutting off whatever would go past it.
  - The browser draws the caret, so clicking or using the arrow keys places it naturally.
  - `inputMode="none"` keeps phones from opening their own keyboard; the keypad is the input there.
  - Keypad buttons don't take focus, so the caret stays where the user put it.
- **Injected API client.** `App` and `useCalculator` take an `EvaluateFn`, so tests use a fake
  instead of mocking `fetch` globally.

### Assumptions

- **No ± key.** To negate a number, type a minus sign, as in `5 × -1`.
- **Parentheses keys** take the place of ± in the keypad's top row: `AC ( ) % √ ^`. The mockup had
  no + key either, so the operator column is `÷ × − + =`.
- **Percentage** is `x ÷ 100` wherever it appears, so `200 + 10%` is `200.1`, not `220`.
- **No implicit multiplication.** `2(3)` and `2√9` are errors, so input stays unambiguous.
- **After =, the result becomes the expression**, so typing `× 2` continues from it. The evaluated
  expression shows above it, smaller and on a lighter chip; clicking it brings it back to edit and
  evaluate again. Only the last expression is kept. A failed evaluation leaves both unchanged.
- **The expression text has no thousands separators or exponential notation**, so the caret maps
  one-to-one onto characters and a result can always be parsed again. Results are rounded to 15
  significant digits, which drops floating-point noise (`0.1 + 0.2` gives `0.3`).
- **Logo.** The header uses a text wordmark and a CSS gradient shape, not an official logo file.

## Design note: why one container

Built, the frontend is just static files, so it needs no server of its own. Serving them from the
Go binary keeps setup to one command and one process, with no CORS. To deploy and scale the two
independently, for example behind a CDN, the same `dist/` could move to its own nginx container
with a reverse proxy to the API. For this assignment that adds configuration without a benefit.

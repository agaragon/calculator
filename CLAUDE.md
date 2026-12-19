# CLAUDE.md

A take-home assignment for Sezzle: a calculator with a React + TypeScript frontend and a Go REST
backend. The user edits a whole arithmetic expression; the backend parses and evaluates it.
[README.md](README.md) is the reference for the API, syntax, error codes and design decisions; read
the relevant part before changing behaviour, and keep it in step with the code.

## Working rules

- **No extra features.** Build what is asked, and keep the design open to extension, but don't add
  operators, UI or endpoints nobody asked for.
- **Log every prompt in [PROMPTS.md](PROMPTS.md).** The assignment requires sharing the prompts used.
  Append each user request that leads to a change as a new numbered section, quoted word for word
  (typos included), with a one-line note of any decision made along the way.
- **Update the README** when behaviour, error codes, commands or coverage numbers change (the
  coverage table is in "Tests and coverage").
- Small commits, one change each, with a message that explains why.

## Commands

```bash
# Backend (Go 1.22+, standard library only, no dependencies)
cd backend
go vet ./... && go test -cover ./...
go run ./cmd/server                 # API on :8080 (PORT to change)

# Frontend (Node 20+)
cd frontend
npm install
npm test                            # Vitest, once
npm run coverage
npm run build                       # tsc -b, then vite build
npm run lint                        # oxlint
npm run dev                         # http://localhost:5173, proxies /evaluate to :8080 (API_TARGET to change)

# Whole app in one container
docker build -t sezzle-calculator . && docker run --rm -p 8080:8080 sezzle-calculator
```

Before committing, run the backend and frontend checks above that cover what you touched: tests,
`tsc -b` and oxlint must be clean.

## Architecture

The central concept is the **expression**. The frontend only writes to it and erases from it; the
backend parses and evaluates it. The frontend never calculates.

### Backend: `backend/`

- `internal/expression/`: the domain, with no HTTP code.
  - `lexer.go`: text → tokens. Positions are **rune** indexes (not bytes), because the frontend
    uses them as caret positions in text with `×`, `÷`, `√`, `−`. ASCII aliases (`* / -`) are
    accepted.
  - `parser.go`: recursive descent into a `SyntaxTree`. The grammar and its precedence are in the
    comment at the top; each precedence level is one function.
  - `ast.go`: `SyntaxTree{Text, Root}` and the `Operation` nodes (`NumberLiteral`,
    `UnaryOperation`, `BinaryOperation`), each evaluating itself (Composite pattern). `checkResult`
    attaches the operator's position to errors and turns ±Inf into `result_too_large` and NaN into
    `undefined_result`.
  - `operators.go`: operator values and the tables for each precedence level. A new operator is a
    value here, a token in the lexer, and a place in the grammar.
  - `errors.go`: error codes and `MaxLength` (60 characters, checked in `Parse`). **The frontend's
    `MAX_LENGTH` in `Expression.ts` must match it.** A result too long to fit as an expression is
    reported as an error by the frontend's reducer rather than cut off.
  - Error codes **are part of the API contract**: renaming one is a breaking
    change and must be reflected in the README's error table.
- `internal/api/handler.go`: `POST /evaluate`, `{"expression": "..."}` → `{"result": n}` or
  `400 {"error": {code, message, position}}`. Strict decoding (unknown fields, 4 KiB cap, trailing
  data). Request errors have no `position`; unexpected errors become a logged `500 internal_error`.
  The handler takes an `Evaluator` interface so tests can stub it.
- `cmd/server/main.go`: wiring, timeouts, graceful shutdown. With `STATIC_DIR` set it also serves
  the built frontend (the Docker setup). **A new API path must be added in three places:** the
  `api` handler, the `STATIC_DIR` mux in `newHandler`, and the dev proxy in
  `frontend/vite.config.ts`.

Tests are table-driven. Parser tests check tree shape through `Operation.String()` (prefix form,
e.g. `(+ (÷ 4200 12) (√ 144))`) and check every error's code and position.
`internal/expression` is at 100% coverage; keep it there.

### Frontend: `frontend/src/`

- `expression/Expression.ts`: an **immutable** value of text plus a `Selection` (caret or range),
  with `insert`, `remove(direction)`, `select`, `clear`. `insert` normalizes aliases and drops
  characters an expression can't contain, and cuts off text past `MAX_LENGTH` (60). It is the
  single source of truth for the field's text and caret.
- `sources/`: each input path is a **Source** that turns raw input into `Command`s
  (`insert | remove | select | clear | evaluate`, in `commands.ts`): `keypad.ts`, `keyboard.ts`,
  `clipboard.ts` (paste, cut, and `diffCommands` for edits the browser makes by itself), and
  `history.ts` (clicking the previous expression: select all, remove, insert). "Source" was chosen
  over "input" to avoid name clashes.
- `calculator/state.ts`: a pure reducer over `{expression, previous, error, loading}`. On success
  the **result replaces the expression** (the user keeps working from it) and the evaluated text
  becomes `previous`. An error with a position moves the caret there. Edits are ignored while
  loading.
- `calculator/useCalculator.ts`: applies commands; **only `evaluate` calls the API**, and only `=`
  and Enter produce it.
- `components/ExpressionInput.tsx`: one controlled `<textarea inputMode="none">` that grows to four
  lines; the font scales with the screen width (`cqi` units in `index.css`) so four lines hold
  60 characters. Keydown, paste and
  cut are intercepted and turned into commands; `useLayoutEffect` puts the browser caret where the
  model says. Keypad and history buttons call `preventDefault` on mousedown so focus and the caret
  stay in the input.
- `format.ts`: `resultText` writes a result as expression text the backend can parse again: no
  thousands separators, no exponential notation, 15 significant digits. Don't format results for
  display in a way that breaks re-parsing.
- `api/expressionClient.ts`: `createExpressionClient` returns an `EvaluateFn`. `App` and
  `useCalculator` take it as a parameter, so tests inject a fake instead of mocking `fetch`.

Tests use Vitest, React Testing Library and user-event on jsdom. Pure logic (expression, sources,
reducer) is tested directly; `App.test.tsx` covers the flows through the UI.

## Decisions already made (don't undo without asking)

- One endpoint, `POST /evaluate`, with no version segment in the path.
- No ± key: users type a minus sign. `( )` keys sit in the top row: `AC ( ) % √ ^`.
- `%` is always `x ÷ 100` (`200 + 10%` is `200.1`). No implicit multiplication (`2(3)` is an error).
- `0 ^ -n` is reported as `division_by_zero`, and `0 ^ 0` is an error (`zero_to_the_zero`,
  "zero raised to zero is unspecified"), not `1`.
- The UI follows the user's phone mockup (dark screen, purple operator column). The header logo is
  a text wordmark and a CSS shape, not an official logo file.

## Known open issue

The user once saw an erased expression reappear after pressing buttons, and it hasn't been
reproduced. The main suspect is the `onChange` → `diffCommands` fallback in `ExpressionInput`,
which accepts text the browser restores by itself (for example native undo). Treat a fix there with
care: the `Expression` model should stay the only source of truth.

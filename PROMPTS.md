# Prompts

The assignment allows any AI tooling and asks for the prompts used. This project was built with
Claude Code (Claude Opus 5.5). The prompts below are listed in the order they were sent.

## 1. Kick-off

> So, I am going over a hiring process and got the email below: *(the full assignment email was
> pasted here)*. I want you to help me get started with the project for this. What do you need for that?

Claude proposed a stack: Go with only the standard library, and React + TypeScript built with Vite.
It then asked where the project should live, which UI style to use, and which parts I wanted to write myself.

## 2. Scope and UI direction

> A few things:
>
> Do not add extra features. The architecture should be extensible, so that we could support extra
> features, but lets not think about it now.
> Also, we will eventually use docker indeed, but lets not think about it now as well.
>
> Regarding the endpoint: `POST /api/v1/add`. I don't want the 'v1 path segment', and for calculation,
> there should be a single 'calculate' endpoint, not several endpoints.
>
> Also, I attached an image of the UI I want. *(a phone mockup: a Sezzle header, a dark display with an
> expression line and a large result, an error banner, and a keypad with AC ± % √ ^, digits, ⌫ and ÷ × − =)*

Follow-up questions Claude asked, and my answers:

- *How should the single `/calculate` endpoint handle chained input?* One operation per call; the
  frontend carries the running result forward, left to right.
- *The mockup has no + key. Where should it go?* Add a fifth operator row (÷ × − + =).
- *Where should the project live?* `~/code/sezzle-calculator`.

I then approved the implementation plan.

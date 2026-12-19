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

## 3. Reviewing the domain model

> Can you show me the domain model you created?

Claude explained v1: the Go `Registry` of operations and the frontend state machine that sent one
operation at a time to the backend.

## 4. Redesign: expressions on both sides

> I didn't like the user experience and I believe better modeling should help us solve that. Also, i
> believe we will after all need some kind of parser. So, we are going to make some changes (breaking
> ones) to this app.
>
> I believe the backend doesn't exactly have to know about the concept of a calculator. It should be
> aware of the fact that it is going to receive an expression, and that this expression would have to
> be parsed so we can properly know the operations that we are receiving, and check if we are not
> receiving any invalid operations (then we return a meaningful response to the user).
>
> One concept that will be present both on the frontend and backend is the concept of an expression,
> however they will be have different behaviors/functionalities on frontend and backend. On the
> frontend, we won't calculate the expression, we will only write to it and erase from it. Also,
> someone might simply paste the whole input, or type a few characters on a keyboard, paste a few
> others. I believe 'insert' and 'remove' methods on the interface of the expression would be able to
> handle that. For the different the different inputs could be modeled as 'input', but this can cause
> name clashes, so lets avoid that and use the name 'source'. This should be easy to change if needed.
>
> Can you draw a mermaid diagram of what I just explained to you, properly representing this model?

## 5. Refinements

> A few more things:
>
> 1. remove the 'plus minus', and the button, that seems like an unnecessary convenience that will
>    make things much harder (users can multiply by minus one if needed).
> 2. We currently leave in focus only the operand that is currently being written. We should have the
>    whole expression in focus on the frontend, so that the user can, for instance properly place the
>    caret in the place where he wants to type
> 3. Calculation will only be executed when the either the equal sign is pressed on the calculator, or
>    when enter is pressed on the keyboard.

## 6. The parse result

> Is the parser returning a single operation? Shouldn't it return something like a tree of execution?
> can it execute complex sequences operations?

Claude explained that operations nest (the Composite pattern), so the returned operation is the root
of a tree. It suggested a `SyntaxTree` type to make that explicit.

## 7. Implementation

> Please, implement this.

Follow-up questions Claude asked, and my answers:

- *What should the expression field show after = or Enter?* Keep the expression, with the result
  below it.
- *Endpoint name?* `POST /evaluate` with `{"expression": "..."}`.
- *Should the keypad get ( and ) keys?* Yes, in place of ±.

I then approved the implementation plan.

## 8. A bug report

> I found a bug while testing th calculator. I calculated an expression, then I erased it, and then I
> just started pressing buttons around. After pressing a few buttons, the old, erased expression,
> appeared again on the screen. Any idea what might be causing this?

Claude couldn't reproduce it and named a suspect (the input accepting text the browser restores by
itself, such as undo). I decided to leave it until I can reproduce it again.

## 9. Continue from the result

> Leat's leave it for this now. If I am able to reproduce the issue again, I will let you know. One
> more thing:
>
> I enter an expression, and then it is evluated, but I can only keep modifying the old expression.
> However, the user will probably want to keep working from the previous result, instead of
> modifying the old expression. Change the current user experience so that the user, by default,
> modifies the result from the last expression, and not the old expression. The old expression will
> be shown above the current expression, on a smaller size, and maybe a background color slightly
> different, so that the user knows it is clickable. When the old expression is clicked, in should
> fully replace the old expression (this could be done calling the remove and insert methods of the
> expression in a sequence).

## 10. A clearer overflow error

> An expression like this one
>
> 8^8^8^8^8^8^8
>
> is returning 'Result is not a finite number', which is technically wrong. Is there a way we could
> return another error that would express that the result is an extremely large number that we
> can't calculate?

## 11. Docker

> Ok, this version is good. Now, lets focus on making the setup easy. I thing docker is a must have.
> The one think I am not that sure, is whether we should also run the frontend inside docker, and if
> we should run it in the same container. What are your thoughts on that:

Claude recommended one image with one process: build the frontend to static files and have the Go
server serve them alongside the API.

> regarding this:
>
> * the optional static serving in `main.go`, with a test
>
> Your idea is to build the application and then make the file be served by the go application, is
> that it? This sounds good. Implement this:
>
> * the multi-stage `Dockerfile` and a `.dockerignore`
> * the optional static serving in `main.go`, with a test
> * a "Run with Docker" section at the top of the README

## 12. Publishing

> now, I installed the gh tool, can you create a repository for me on github and push this project
> to it?

I chose a public repository named `calculator`.

## 13. Notes for future agents

> Add a CLAUDE.md file to it to help future agents make changes to this project.

## 14. Vertical diagrams

> In the domain model you added diagrams, which is good, however they got quite hard to see
> horizontally. Write it vertically, so that the user can view it better on github's visualization.

## 15. A longer expression

> I find the input I can give to the calculator quite short to be honest. Double its size, also
> remembering to update how much the backend will accept, if needed.

Claude found no length limit: the field only showed about 15 characters before scrolling sideways.
Asked how to show more, I answered:

> ok, then, accept up to 60 characters and just go wrapping onto up to 4 lines.

## 16. Screenshots and limitations

> Also, add a screenshots of the calculator in different states. Representing both successful
> calculations and forbidden calculations. Also, in the readme, make the limitations of the
> calculator clear. For instance, we are not dealing with complex numbers, although this would be
> mathematically allowed.

## 17. Zero to the zero

> This:
>
> * `0 ^ 0` is `1`, the usual convention for floating-point powers.
>
> I don't want this, this is not a valid calculation and should not return 1. The error should be:
>
> Zero raised to zero is unspecified

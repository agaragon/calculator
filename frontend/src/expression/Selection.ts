/**
 * A range of character positions in an expression. When start equals end it is
 * a caret: the point where the next character goes.
 */
export class Selection {
  readonly start: number
  readonly end: number

  constructor(start: number, end: number = start) {
    this.start = Math.min(start, end)
    this.end = Math.max(start, end)
  }

  static caret(position: number): Selection {
    return new Selection(position)
  }

  isCaret(): boolean {
    return this.start === this.end
  }

  equals(other: Selection): boolean {
    return this.start === other.start && this.end === other.end
  }
}

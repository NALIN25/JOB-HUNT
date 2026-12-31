/** An error whose message is safe and useful to show to the person. */
export class Say extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

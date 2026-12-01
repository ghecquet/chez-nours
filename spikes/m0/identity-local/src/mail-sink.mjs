export class LocalMailSink {
  #messages = [];

  deliver(message) {
    this.#messages.push(Object.freeze({ ...message }));
  }

  latestFor(normalizedEmail) {
    return this.#messages.filter((message) => message.to === normalizedEmail).at(-1) ?? null;
  }

  all() {
    return structuredClone(this.#messages);
  }

  clear() {
    this.#messages = [];
  }
}

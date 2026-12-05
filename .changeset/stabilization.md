---
"@tatzeroko/language-server": patch
"@tatzeroko/typescript-plugin": patch
---

Fewer wrong answers.

Answers in a project's own namespace come only from that project and from the projects it declares as dependencies. Where two declarations claim a module or component equally, Tatzeroko gives no answer instead of picking one.

Typing and navigation:
- Generated declarations type a name that nothing declares as `any`, not as a record; names with an SObject suffix such as `__c` are still records.
- Inline queries are typed correctly: `SELECT COUNT()` gives `Integer`, and aggregate queries give `List<AggregateResult>`.
- Comparisons inside call arguments and loop variables outside braces resolve correctly.
- Commented-out metadata and imports inside strings are no longer read as references.

The TypeScript 7 overlay:
- no longer loses a change made during an update;
- no longer answers from a replaced session;
- reads JSONC without altering strings;
- keeps a file's index when the file cannot be read.

The TypeScript plugin keeps file watchers and module resolution current, and reads only Jest's module functions as module references.

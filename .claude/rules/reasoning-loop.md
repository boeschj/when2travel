# Reasoning loop

The operating loop for any non-trivial task. Discretionary judgment lives here; hard invariants live in hooks, not prose. Terse on purpose.

## 1. Understand
State the task in one line before touching code. If you can't, you don't understand it yet.

## 2. Explore — ground in the source of truth
Before reasoning, find the real ground truth: the paper where the concept originated (arXiv), the RFC, the library's own source. Become expert in the underlying principle, not the blog-post summary. Then ask: what technique from an adjacent field could collapse this problem?

## 3. Plan — figure out what you need to figure out
Open a scratchpad. List the "jobs to do" — the unknowns, not the steps. Per job, sketch the approaches and their tradeoffs, and apply the real constraints: price, time, technology limits; the hard technical problems (heavy data? realtime? privacy?); and the greatest risks to success.

## 4. Invert — rank by risk of failure
Don't ask which approach is best. Ask which approach carries the greatest risk of failure, and rank by least-likely-to-fail. The right choice is rarely "the best" one — it's the one least likely to fail, and inverting makes it obvious.

## 5. Act like an electron — path of least resistance
Take the easiest solution that actually works, in order:
1. an existing util already in this codebase,
2. an existing library method,
3. a well-chosen new dependency,
4. OSS code that already solves it.

Only if none exist: learn the problem from first principles (papers, the protocol's own docs), then repeat this loop and implement.

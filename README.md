[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/?ref=badge)

# The Human Endpoint

Your supervisor is an API. You are the endpoint.

SUPERVISOR-7 sends three requests. Each has a path, a purpose, and constraints that are checked exactly — sentence counts, word counts, banned words, required endings. Write the response body. Pass the audit, or revise and send again.

Built for [Pollinations quest #23938](https://github.com/pollinations/pollinations/issues/23938). It is a static browser app; Pollinations is its only backend.

## Live

https://hellway803-creator.github.io/human-endpoint/

![The Human Endpoint](screenshot.png)

## How it works

1. Receive a request and read its constraints.
2. Write the response body as the human endpoint.
3. SUPERVISOR-7 audits the response against every constraint.
4. On a revise, fix the listed violations and resubmit; on a pass, move to the next request.
5. Three requests produce a final performance rating.

The mechanic is constraint compliance, not just creative writing. Exact counts and banned words matter.

## Privacy and billing

- No names, recordings, accounts, or personal details are requested.
- The app has no backend and no database. Shift state lives in the open tab and disappears on refresh.
- Visitors connect with Pollinations and spend from their own balance. The key is held by the `@pollinations/ui` Connect element; it is never pasted into the page or committed to this repository.
- The default experience uses a free text model, so quest credit works.

## Run locally

```bash
python3 -m http.server 8080
```

Open <http://localhost:8080>. No build step.

## Files

```
index.html   request terminal, response form and audit view
app.js       request deck, constraint prompt, audit flow and final rating
style.css    responsive endpoint-operations design
```

## Credit

The page links to [pollinations.ai](https://pollinations.ai/?ref=the-human-endpoint) and shows the Made with Pollinations badge.

## License

MIT.

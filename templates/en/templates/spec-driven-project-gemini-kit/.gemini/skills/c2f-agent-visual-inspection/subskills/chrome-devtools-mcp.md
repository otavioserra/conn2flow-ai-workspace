# Chrome DevTools MCP 1.14+

## 1. Configuration, privacy, and isolated sessions

- Use `chrome-devtools-mcp@^1.14.0` with a compatible Node version (20.19+, 22.12+, or 23+ per the package).
- Point `--config` to `.gemini/cd4a.config.json` and enable `--watchConfig`.
  Automatic discovery reads user configuration and skips the workspace root.
- Default to `blockedUrlPattern` for known production hosts, including ports and subdomains where applicable.
  Never combine `blockedUrlPattern` with `allowedUrlPattern`. Reserve `allowedUrlPattern` for strict localhost isolation without CDN or SSH.
- URL changes affect future requests. Close already-open targets that have become blocked.
- Set `performanceCrux: false` and `usageStatistics: false` in JSON.
  The CLI equivalent for statistics is `--no-usage-statistics`. Version 1.14.0 rejects the JSON key `noUsageStatistics`.
- Set `--filesystemRoot` to the absolute workspace path. Keep scripts and evidence within that boundary.
- In the matrix, `scripts/mcp/launch-devtools-chrome.ps1 -Headless` (or `-Visible`) opens an isolated profile at `%TEMP%/conn2flow-chrome-sandbox`.
  Add `--browser-url=http://127.0.0.1:9222` to connect to it. The MCP uses its own browser without that argument.
- Navigate only in the test environment. For the `c2f auth:cookie` jar, authenticate through the test flow or inject it via CDP/Playwright in the isolated context, preserving `HttpOnly`, domain, and path.

## 2. Runtime logpoints

- Use `set_logpoints` to inspect expressions without modifying source or the `git diff`.
- The expression runs before the line executes. Use `JSON.stringify` for objects and retrieve details with `get_console_message`.
- When finished, remove all logpoints on the page with `logpoints: []` and the same `pageId`.

## 3. Scripts and evidence files

- Follow [Save scripts](../SKILL.md#save-scripts) and store the script in `memory/validation/`.
- Use `evaluate_script` with `sourcePath` to load the local function and `filePath` to save the result. Prefer files for large results.
- Limit evaluation to reads such as `getBoundingClientRect()`, `getComputedStyle()`, and `getAnimations()`. Return serializable values.
- With `--no-javascript-evaluation`, use a snapshot, a screenshot, or `c2f page:inspect`, and record the limitation.

## 4. Routing and concurrency

- Get the `pageId` from `list_pages` and pass it to every page tool.
- Use tools marked `concurrency: 'page'` for parallel execution across distinct pages.
  These include `navigate_page`, `wait_for`, `take_snapshot`, `take_screenshot`, `click`, `fill`, `set_logpoints`, and `list_network_requests`.
- `evaluate_script`, `resize_page`, `lighthouse_audit`, `performance_*`, and `screencast_*` are `exclusive` and run serially in the global queue.

## 5. Visible waits and interaction

- Use `wait_for` with `text: [...]` (case-sensitive array) and `visible: true` for admin modals, toasts, and tabs.
- Use `take_snapshot` to find accessibility tree UIDs before interacting. Refresh it after dynamic changes.
- Use `take_screenshot` before and after, on desktop and mobile. Check overflow, alignment, readability, and controls.
- For modals, check overlay, focus, scroll, closing, and reopening. For previews, check the iframe and respect cross-origin rules and CSP. For Quill, check the toolbar, container, and hidden input.

## 6. Native screencast

- When still captures miss a transition, call `screencast_start({ pageId, filePath })` with an `.mp4` destination and finish with `screencast_stop({ pageId })`.
- Use the native recorder, which works without `ffmpeg`. Stop recording before closing the sandbox.

## 7. Audits and performance

- `lighthouse_audit` covers Accessibility, Best Practices, SEO, and *Agentic Browsing*. Its result can include up to 10 inline DOM selectors and omits the Performance category.
- For performance, with `performanceCrux: false`, call `performance_start_trace({ pageId, reload: true, ignoreCache: true })` and finish the trace.

Record the URL, viewport, action, result, and evidence paths in the checklist. Mask tokens and cookies before saving console or network evidence. Close only the sandbox instance used for the run.

[Official tool reference](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/tool-reference.md)

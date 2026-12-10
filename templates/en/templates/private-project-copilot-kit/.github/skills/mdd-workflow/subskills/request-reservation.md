## 🔒 Concurrency & Atomic Request Reserve (`req-XXX.md`)

1. **Absolute Prohibition of `git add -A` and `git commit -a`**:
   - The agent MUST execute `git add <caminho-1> <caminho-2>` by listing strictly the files played in your approved batch, preventing commits from dragging concurrent code or files from other agents.
2. **Atomic Reserve Protocol for Creation of `req-XXX.md`**:
   - Any agent (Architect or Executor) is allowed to create new `req-XXX.md` files when instructed by the user in the chat or when raising an essential technical demand, strictly following:
     1. Run `git pull origin <branch>` to get the latest status.
     2. Atomically reload the `memory/human-requests/` directory to identify the next vague sequential number.
     3. Create `req-XXX.md` file, update `memory/human-requests/CURRENT.md` and commit/pull immediately:
        ```bash
        git add memory/human-requests/req-XXX.md memory/human-requests/CURRENT.md
        git commit -m "docs(mdd): reserve REQ-XXX for <titulo>"
        git push origin <branch>
        ```
3. **Mandatory identification of Repository in Handoffs**:
   - Every human-agent handoff or inter-agent shall state at the top of the message the identifier and absolute path of the root of the target repository:
     * **Project**: `<nome-do-projeto>`
     * **Root Path**: `<caminho-absoluto-da-raiz>`
     * **Request**: `REQ-XXX` | **Batch**: `BATCH-YYY`
   - Prevents execution agents or reviewers operating in the incorrect repository in environments with multiple open workspaces.

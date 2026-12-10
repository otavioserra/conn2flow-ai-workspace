## 🔎 Rule #9: Output 0 does not prove that content has arrived

Real case (2026-10-01): Pipeline with 0, `publisher_pages` output with 76 updates and `paginas` with zero. The recording of `PaginasData.json` had failed silently (file locked in a synchronized folder). The core began to interrupt the compilation in this case, but the conference remains mandatory.

After publishing a content change, check **three points** in this order:

1. **The compiled data**: `grep` of new text in `gestor/db/data/PaginasData.json` of project. The resource (`resources/.../pagina.html`) file is not enough.
2. **The database log**: the `SYNC_FIM tabela=<tabela> +i ~u =s` line of step 5. `~0` in a table you changed is a problem sign.
3. **The page in the air**: the new text in HTTP response. Test that only compares the title does not perceive an ancient body.

`SKIP_NO_CHECKSUM_CHANGE tabela=<t>` means the table was not even compared. To exercise a synchronization rule that changed:

```bash
bash ai-workspace/en/scripts/dev-environment/updates-manager-database.sh --project <id> --tables <tabela> --force-all
```

---

## 🚦 Rule #10: One deploy at a time in the same environment

The SSH pipeline has no lock. Two agents publishing in the same environment generate 500/503 passenger responses and false validations.

- Before publishing and before validating, check if the environment is idle: date of modification of the `logs/atualizacoes-bd-<data>.log` log and the `resources/` folder in the destination. Less than two minutes: wait.
- Intermittent 500/503 failure on a route that responded 200 is, first of all, a deploy sign concurrent. Repeat with the idle environment before investigating the code.
- Tree shared with batch of other agent in progress is not pipeline origin: his unfinished work goes along. Preserve the origin and coordinate the agents; a worktree is only admitted with proven concurrency, human registration and consultation in case of doubt.

---

### Local integration branch with hash verification

1. To consolidate or validate deliveries without mixing working-tree changes, create or update a local integration branch from the verified remote base (`git fetch origin`).
2. Record and check the hashes (`git rev-parse HEAD`, `git rev-parse origin/main` and the approved commit hash) before and after the integration.
3. Proceed to `git push` or deploy only after confirming that the integration `HEAD` is exactly the expected hash, with no stray commits and no dirty changes outside the scope.

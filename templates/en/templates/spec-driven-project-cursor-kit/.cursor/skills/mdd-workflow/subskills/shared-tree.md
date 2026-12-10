## 🧯 Shared tree: what to check before each commit

Another agent can change the branch of the tree and leave files in stage without warning. Before **all** commit to a tree that is not just yours:

```bash
git branch --show-current          # é a branch em que você pretende commitar?
git diff --cached --name-only      # há stage que não é seu?
```

If the branch is not expected, or there are others' stages, **does not commit to the tree**. Mount the commit by separate index without touching the files or branch:

```bash
export GIT_INDEX_FILE="$TEMP/idx-meu-lote"
git read-tree origin/main
git add -- <caminho-1> <caminho-2>
commit=$(git commit-tree "$(git write-tree)" -p origin/main -F mensagem.txt)
unset GIT_INDEX_FILE
git push origin "$commit:refs/heads/main"
```

Shared file (`pages.json`, MDD indexes) enters this commit as "`main` version plus my entries", never as the copy of the tree, which loads the work of the other.

### Forbidden in Shared Tree

- `git checkout -- <arquivo>` and `git restore <arquivo>`: delete change without commit from any batch, not just its editing. To undo the change itself, do the reverse editing.
- `git reset` move the branch, `git stash` and `git clean`.
- `git add -N` and any `git add` without path list.

### Two agents in the same file-source

When two batches need to write in the same content file, separate by file (one channel, one folder) and let the generator join. When not, the editing tool rereads the file at the time of recording and swaps only the blocks that are yours.

### Leave a sign where the other one will read

Coordination between agents is written in the request of the other batch (a block "Coordination", with date and author), not only said in the chat.

---

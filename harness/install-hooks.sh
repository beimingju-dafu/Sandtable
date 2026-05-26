#!/bin/sh
# Install sandtable git hooks into the current repo
# Usage: sh harness/install-hooks.sh [project-root]

ROOT="${1:-$(pwd)}"
HOOKS_DIR="$ROOT/.git/hooks"

if [ ! -d "$HOOKS_DIR" ]; then
  echo "Error: not a git repository (no .git/hooks)"
  exit 1
fi

cp harness/post-commit "$HOOKS_DIR/post-commit.sandtable"
cp harness/post-merge "$HOOKS_DIR/post-merge.sandtable"
chmod +x "$HOOKS_DIR/post-commit.sandtable"
chmod +x "$HOOKS_DIR/post-merge.sandtable"

# Append to existing hook or create wrapper
for hook in post-commit post-merge; do
  HOOK_PATH="$HOOKS_DIR/$hook"
  SANDBOX_PATH="$HOOKS_DIR/$hook.sandtable"

  if [ -f "$HOOK_PATH" ]; then
    if ! grep -q "sandtable" "$HOOK_PATH" 2>/dev/null; then
      echo "" >> "$HOOK_PATH"
      echo "# Sandtable auto rebuild" >> "$HOOK_PATH"
      echo "sh $SANDBOX_PATH" >> "$HOOK_PATH"
    fi
  else
    ln -sf "$SANDBOX_PATH" "$HOOK_PATH" 2>/dev/null || cp "$SANDBOX_PATH" "$HOOK_PATH"
  fi
done

echo "Sandtable hooks installed: $HOOKS_DIR/post-commit, post-merge"

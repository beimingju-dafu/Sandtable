#!/bin/sh
# Install sandtable git hooks into the current repo
# Usage: sh harness/install-hooks.sh [project-root] [--force]

ROOT=""
FORCE=0
for arg in "$@"; do
  case "$arg" in
    --force) FORCE=1 ;;
    *) ROOT="$arg" ;;
  esac
done
ROOT="${ROOT:-$(pwd)}"

HOOKS_DIR="$ROOT/.git/hooks"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

if [ ! -d "$HOOKS_DIR" ]; then
  echo "Error: not a git repository (no .git/hooks)"
  exit 1
fi

# ---- Conflict detection: check for existing non-sandtable hooks ----
CONFLICTS=""
for hook in post-commit post-merge; do
  HOOK_PATH="$HOOKS_DIR/$hook"
  if [ -f "$HOOK_PATH" ] && ! grep -q "sandtable" "$HOOK_PATH" 2>/dev/null; then
    CONFLICTS="$CONFLICTS $hook"
  fi
done

if [ -n "$CONFLICTS" ] && [ "$FORCE" != "1" ]; then
  echo "Error: 已有非 sandtable hook 存在:$CONFLICTS"
  echo ""
  echo "sandtable 不会覆盖已有 hook，以免破坏其他工具链。选项："
  echo "  1. 手动合并: 在现有 hook 末尾添加以下行："
  echo "     sh .git/hooks/<hook>.sandtable"
  echo "  2. 强制覆盖: sh $(basename "$0") --force"
  echo ""
  echo "已有 hook 内容预览:"
  for hook in $CONFLICTS; do
    echo "  --- $hook ---"
    sed 's/^/  | /' "$HOOKS_DIR/$hook"
    echo "  -------------"
  done
  exit 1
fi

cp "$SCRIPT_DIR/post-commit" "$HOOKS_DIR/post-commit.sandtable"
cp "$SCRIPT_DIR/post-merge" "$HOOKS_DIR/post-merge.sandtable"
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

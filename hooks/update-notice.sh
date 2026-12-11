#!/bin/sh
# Tell the agent, at session start, that this plugin's version changed.
#
# Claude Code runs this as a SessionStart hook. It compares the version in the
# plugin's manifest with the version it recorded earlier, and prints a notice
# only when the two differ:
#   - for a conversation it has seen before, the version that conversation last
#     started under. A resumed conversation still holds the earlier version's
#     skill text, so the notice tells the agent to read the skills again;
#   - for a new conversation, the version of the last session on this machine.
# The first run after installation records the version and prints nothing.
#
# It reads the manifest and its own state files, writes only inside the
# plugin's data directory, and uses no network. Every failure ends silently
# with exit 0: a notice is never a reason to hold up a session.

root=${CLAUDE_PLUGIN_ROOT:-}
data=${CLAUDE_PLUGIN_DATA:-}
[ -n "$root" ] && [ -n "$data" ] || exit 0
manifest=$root/.claude-plugin/plugin.json
[ -f "$manifest" ] || exit 0

# Keep only the characters a semantic version can hold, so that a version is
# safe to print inside JSON and to compare as text.
clean_version() {
  tr -cd '0-9A-Za-z.+-' | cut -c 1-64
}

# The first line of a state file, cleaned the same way.
stored_version() {
  [ -f "$1" ] || return 0
  head -n 1 "$1" 2>/dev/null | clean_version
}

# Escape a value for a JSON string: drop control characters, then escape
# backslashes and double quotes.
json_string() {
  printf '%s' "$1" | tr -d '\000-\037' | sed 's/\\/\\\\/g; s/"/\\"/g'
}

version=$(sed -n 's/^[[:space:]]*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$manifest" 2>/dev/null |
  head -n 1 | clean_version)
[ -n "$version" ] || exit 0

# The session id comes from the hook input on stdin. It becomes a file name, so
# anything but letters, digits, '-' and '_' leaves it empty.
input=
[ -t 0 ] || input=$(cat 2>/dev/null)
session=$(printf '%s' "$input" | tr -d '\n\r' |
  sed -n 's/.*"session_id"[[:space:]]*:[[:space:]]*"\([0-9A-Za-z_-]\{1,128\}\)".*/\1/p')

sessions=$data/sessions
mkdir -p "$sessions" 2>/dev/null || exit 0
last_file=$data/last-version

previous=
since=
if [ -n "$session" ] && [ -f "$sessions/$session" ]; then
  previous=$(stored_version "$sessions/$session")
  since=conversation
elif [ -f "$last_file" ]; then
  previous=$(stored_version "$last_file")
  since=machine
fi

printf '%s\n' "$version" >"$last_file" 2>/dev/null
[ -n "$session" ] && printf '%s\n' "$version" >"$sessions/$session" 2>/dev/null

# Forget conversations that haven't started a session for 60 days.
find "$sessions" -type f -mtime +60 -exec rm -f {} + 2>/dev/null

[ -n "$previous" ] && [ "$previous" != "$version" ] || exit 0

if [ "$since" = conversation ]; then
  detail="This conversation last started under $previous. Text of this plugin's skills and their references that was loaded before now is out of date: read a skill and its references again before the next operation they cover."
else
  detail="The last session on this machine ran $previous. Work in progress that was written under $previous, such as issues, pull requests, and run logs, followed the earlier text."
fi
changelog=$(json_string "$root/CHANGELOG.md")
context="The github-loop-engineering plugin changed from version $previous to $version. $detail When this work uses the plugin's skills, read what changed in $changelog, in the sections above [$previous], and tell the user about a change that affects work in progress."
message="github-loop-engineering changed from $previous to $version"

printf '{"systemMessage":"%s","hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"%s"}}\n' "$message" "$context"
exit 0

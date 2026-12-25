#!/usr/bin/env bash
# Fails on an email address in the index whose domain is not listed below: this
# repo is public. An allowlist, so no private domain has to be named here.
# CI runs it; a local .git/hooks/pre-commit runs the current worktree's copy.
# No \b in the patterns: `git grep -E` on macOS silently matches nothing with it.

# A domain also allows its subdomains. 2x.png and view.id are not addresses.
allowed='anthropic[.]com|rulkens[.]com|example|test|example[.]org|example[.]com'
allowed="$allowed|malmo[.]se|noirlab[.]edu|stsci[.]edu|usgs[.]gov|sdss[.]org|esa[.]int|aas[.]org"
allowed="$allowed|2x[.]png|view[.]id"

cd "$(git rev-parse --show-toplevel)" || exit 2

hits=$(git grep --cached --no-color -nIoE \
  '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+([.][A-Za-z0-9-]+)*[.][A-Za-z]{2,}' \
  -- . ':!package-lock.json')
status=$?
[ "$status" -gt 1 ] && exit "$status"

bad=$(printf '%s\n' "$hits" | grep -viE "@([A-Za-z0-9-]+[.])*($allowed)\$")
status=$?
[ "$status" -gt 1 ] && exit "$status"
[ -z "$bad" ] && exit 0

# CI logs are public: print the domain, never the address.
printf '%s\n' "$bad" | sed -E 's/:[^:]*@([^:@]*)$/: \1/'
echo 'Remove the address, or add the domain to tools/dev/check-emails.sh if it is a public contact.'
exit 1

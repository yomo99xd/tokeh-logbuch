#!/bin/bash
# Legt den Inhalt eines Ordners als neuen Stand in einen Zweig, ohne den Arbeitsordner anzufassen.
# Aufruf: ablegen.sh <Ordner> <Zweig> <Beschreibung>
set -euo pipefail
[ -d "$1" ] || exit 0
git_ordner=$(git rev-parse --absolute-git-dir)
export GIT_INDEX_FILE="$git_ordner/ablegen-index"
rm -f "$GIT_INDEX_FILE"
(cd "$1" && git --git-dir="$git_ordner" --work-tree=. add -A -f .)
davor=()
if git fetch -q --depth 1 origin "$2" 2>/dev/null; then davor=(-p FETCH_HEAD); fi
stand=$(git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
  commit-tree "$(git write-tree)" ${davor[@]+"${davor[@]}"} -m "$3")
git push -q origin "$stand:refs/heads/$2"
echo "Liegt im Zweig $2"

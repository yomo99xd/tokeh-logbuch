#!/bin/bash
# Legt den Inhalt eines Ordners als neuen Stand in einen Zweig, ohne den Arbeitsordner anzufassen.
# Aufruf: ablegen.sh <Ordner> <Zweig> <Beschreibung>
set -euo pipefail
[ -d "$1" ] || exit 0
git_ordner=$(git rev-parse --absolute-git-dir)
export GIT_INDEX_FILE="$git_ordner/ablegen-index"
rm -f "$GIT_INDEX_FILE"
(cd "$1" && git --git-dir="$git_ordner" --work-tree=. add -A -f .)
for _ in 1 2 3 4; do # kommt ein anderer Lauf dazwischen, noch einmal auf dessen Stand
  davor=()
  if git fetch -q --depth 1 origin "$2" 2>/dev/null; then davor=(-p FETCH_HEAD); fi
  stand=$(git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit-tree "$(git write-tree)" ${davor[@]+"${davor[@]}"} -m "$3")
  if git push -q origin "$stand:refs/heads/$2"; then echo "Liegt im Zweig $2"; exit 0; fi
  sleep 5
done
exit 1

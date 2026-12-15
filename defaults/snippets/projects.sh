[[ $- == *i* ]] || return 0
if alias cd >/dev/null 2>&1 || typeset -f cd >/dev/null 2>&1; then
  return 0
fi

cd() {
  if (( $# != 1 )) || [[ -z $1 || $1 == [-+./]* || $1 == */* || -e $1 || -L $1 || ! -r "$HOME/.config/zana/repos.json" ]]; then
    builtin cd "$@"
    return
  fi

  # Let the shell resolve CDPATH and named directories before trying a bookmark.
  builtin cd "$@" 2>/dev/null && return 0
  local destination
  if destination=$(command node "$HOME/.config/zana/repos.mts" resolve "$1" 2>/dev/null); then
    builtin cd -- "$destination"
  else
    builtin cd "$@"
  fi
}

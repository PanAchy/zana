[[ $- == *i* ]] || return 0
if alias cd >/dev/null 2>&1; then
  return 0
fi

# mise wraps Bash's cd to run directory-change hooks. Keep that behavior on both paths.
if [[ -n ${BASH_VERSION:-} && $(typeset -f cd) == *'__zsh_like_cd cd "$@"'* ]]; then
  _zana_cd() { __zsh_like_cd cd "$@"; }
elif typeset -f cd >/dev/null 2>&1; then
  return 0
else
  _zana_cd() { builtin cd "$@"; }
fi

cd() {
  if (( $# != 1 )) || [[ -z $1 || $1 == [-+./]* || $1 == */* || -e $1 || -L $1 || ! -r "$HOME/.config/zana/repos.json" ]]; then
    _zana_cd "$@"
    return
  fi

  # Let the shell resolve CDPATH and named directories before trying a bookmark.
  _zana_cd "$@" 2>/dev/null && return 0
  local destination runtime
  # The checkout we're leaving may pin a Node version that cannot run TypeScript.
  runtime=$(MISE_OFFLINE=1 command mise -C "$HOME" which node 2>/dev/null) || runtime=node
  if destination=$(command "$runtime" "$HOME/.config/zana/repos.mts" resolve "$1" 2>/dev/null); then
    _zana_cd -- "$destination"
  else
    _zana_cd "$@"
  fi
}

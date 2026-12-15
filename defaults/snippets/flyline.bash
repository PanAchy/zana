if [[ -r "$HOME/.config/flyline/init.bash" ]]; then
  source -- "$HOME/.config/flyline/init.bash"
elif ! type -t flyline >/dev/null 2>&1 && enable flyline 2>/dev/null; then
  flyline mouse --mode disabled
  flyline --show-animations false --enable-easter-eggs false
  flyline set-cursor --backend terminal --interpolate none
  flyline editor --show-inline-history true --show-inline-history-metadata false
fi

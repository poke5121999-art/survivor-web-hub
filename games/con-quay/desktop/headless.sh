#!/bin/bash
# headless.sh <command...> : run a command inside a private headless GNOME compositor (real GPU, nothing on any monitor).
# Needs gnome-shell; where there is no root and no Xvfb this is the way to get a display. Kills only what it started.
W=${CQ_MON:-1920x1080}
R=$(mktemp -d /tmp/cqk-XXXXXX); chmod 700 "$R"
export XDG_RUNTIME_DIR=$R XDG_CONFIG_HOME=$R/config XDG_DATA_HOME=$R/data XDG_CACHE_HOME=$R/cache NO_AT_BRIDGE=1 GTK_USE_PORTAL=0
unset DISPLAY WAYLAND_DISPLAY DBUS_SESSION_BUS_ADDRESS
# A session bus that can activate nothing: portals and friends answer "unknown" at once instead of timing out for 25 s.
cat > "$R/bus.conf" <<XML
<busconfig><type>session</type><listen>unix:dir=$R</listen><auth>EXTERNAL</auth>
<policy context="default"><allow send_destination="*" eavesdrop="true"/><allow eavesdrop="true"/><allow own="*"/></policy></busconfig>
XML
# Some sessions come up with a compositor that accepts the socket and never answers (every client then hangs, Chrome
# as well as Electron). Ask it for one round trip and start another compositor if there is none.
cat > "$R/ping.py" <<PY
import socket, struct, sys, os
s = socket.socket(socket.AF_UNIX); s.settimeout(5); s.connect(os.environ["XDG_RUNTIME_DIR"] + "/cqk-0")
s.sendall(struct.pack("<III", 1, 12 << 16, 2)); sys.exit(0 if s.recv(64) else 1)
PY
dbus-run-session --config-file="$R/bus.conf" -- bash -c '
  ok=
  for try in 1 2 3 4; do
    rm -f "$XDG_RUNTIME_DIR"/cqk-0*
    gnome-shell --headless --wayland-display cqk-0 --virtual-monitor '"$W"' >"$XDG_RUNTIME_DIR/shell.log" 2>&1 & G=$!
    for i in $(seq 150); do [ -S "$XDG_RUNTIME_DIR/cqk-0" ] && break; sleep 0.2; done
    sleep 5
    python3 -I "$XDG_RUNTIME_DIR/ping.py" 2>/dev/null && { ok=1; break; }
    echo "compositor $try does not answer, restarting" >&2; kill -9 $G; wait $G 2>/dev/null
  done
  [ -n "$ok" ] || { tail -20 "$XDG_RUNTIME_DIR/shell.log"; exit 1; }
  WAYLAND_DISPLAY=cqk-0 "$@"; rc=$?; kill $G; sleep 1; kill -9 $G 2>/dev/null; exit $rc' cqk "$@"
rc=$?; rm -rf "$R"; exit $rc

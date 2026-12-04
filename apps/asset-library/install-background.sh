#!/bin/bash
# Makes the Asset Library start by itself when you log in to your Mac, and keeps it running.
# Run from the asset-library folder:  ./install-background.sh
# Undo with:                          ./uninstall-background.sh
set -e
cd "$(dirname "$0")"
APP_DIR="$(pwd)"
LABEL="com.assetlibrary.app"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"

if [ ! -x "$APP_DIR/.venv/bin/python" ]; then echo "Run ./setup.sh first."; exit 1; fi
LOG_DIR="$HOME/Library/Logs/AssetLibrary"
mkdir -p "$HOME/Library/LaunchAgents" "$LOG_DIR"

cat > "$PLIST" <<PLISTEOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>$APP_DIR/.venv/bin/python</string>
    <string>-m</string>
    <string>app.server</string>
  </array>
  <key>WorkingDirectory</key><string>$APP_DIR</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>ProcessType</key><string>Background</string>
  <key>StandardOutPath</key><string>$LOG_DIR/app.log</string>
  <key>StandardErrorPath</key><string>$LOG_DIR/app.log</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin</string>
    <key>PYTHONUNBUFFERED</key><string>1</string>
  </dict>
</dict>
</plist>
PLISTEOF

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
sleep 1
launchctl bootstrap "gui/$(id -u)" "$PLIST"
launchctl kickstart -k "gui/$(id -u)/$LABEL" 2>/dev/null || true
PORT=$(grep -E '^PORT=' .env 2>/dev/null | cut -d= -f2 | tr -d ' "')
PORT=${PORT:-8765}
sleep 8
if curl -s -o /dev/null "http://localhost:$PORT/api/stats"; then
  echo "Done. The Asset Library now runs in the background and starts when you log in."
  echo "Open it at http://localhost:$PORT"
else
  echo "The app did not start. Details:"
  echo "--- status ---"
  launchctl print "gui/$(id -u)/$LABEL" 2>/dev/null | grep -E "state =|last exit code|last exit reason|spawn" || echo "not loaded"
  echo "--- last log lines ---"
  tail -15 "$LOG_DIR/app.log" 2>/dev/null || echo "(no log)"
  echo "--- python used ---"
  "$APP_DIR/.venv/bin/python" -c "import os,sys; print(os.path.realpath(sys.executable))"
fi

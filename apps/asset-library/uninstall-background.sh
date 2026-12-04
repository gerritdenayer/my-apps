#!/bin/bash
# Stops the background Asset Library and removes the automatic start.
LABEL="com.assetlibrary.app"
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null && echo "Stopped." || echo "It was not running."
rm -f "$HOME/Library/LaunchAgents/$LABEL.plist" && echo "Automatic start removed."

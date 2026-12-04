#!/bin/bash
# Restarts the background Asset Library, for example after an update.
launchctl kickstart -k "gui/$(id -u)/com.assetlibrary.app" && echo "Restarted. Give it a few seconds, then reload the page."

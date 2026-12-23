#!/bin/zsh
set -e
cd "${0:A:h:h}"
if [[ -f node_modules/.package-lock.json ]]; then
  if curl -fsS 'http://127.0.0.1:5183/' 2>/dev/null | grep -q '<title>Afterform'; then
    open 'http://127.0.0.1:5183/'
    exit
  fi
else
  npm ci
fi
( for attempt in {1..40}; do
    if curl -fsS 'http://127.0.0.1:5183/' 2>/dev/null | grep -q '<title>Afterform'; then
      open 'http://127.0.0.1:5183/'
      break
    fi
    sleep 1
  done ) &
npm start

#!/usr/bin/env bash
# Fetches an access token from the local Keycloak using the test user (raul / password).
# Usage:  export TOKEN=$(./scripts/token.sh)
#         curl -H "Authorization: Bearer $TOKEN" ...
set -euo pipefail

KEYCLOAK_URL="${KEYCLOAK_URL:-http://localhost:8088}"
REALM="${REALM:-quickbite}"
CLIENT_ID="${CLIENT_ID:-quickbite-app}"
USERNAME="${USERNAME:-raul}"
PASSWORD="${PASSWORD:-password}"

curl -s -X POST \
  "${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=password" \
  -d "client_id=${CLIENT_ID}" \
  -d "username=${USERNAME}" \
  -d "password=${PASSWORD}" \
  | sed -n 's/.*"access_token":"\([^"]*\)".*/\1/p'

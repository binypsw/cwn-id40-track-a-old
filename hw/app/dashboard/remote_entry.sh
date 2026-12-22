#!/usr/bin/env bash
# fake rented machine for the rehearsal (container `remote`)
set -e
mkdir -p /run/sshd /root/.ssh /keys
[ -f /keys/id ] || ssh-keygen -q -t ed25519 -N '' -f /keys/id
cp /keys/id.pub /root/.ssh/authorized_keys && chmod 600 /root/.ssh/authorized_keys
/usr/sbin/sshd -e
exec node /app/mock_remote.mjs --home /root --phases "${MOCK_PHASES}"

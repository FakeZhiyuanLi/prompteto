#!/bin/sh
# Publish a committed revision of the site to vps1 (no sudo needed after the
# one-time setup.sh). Run from a machine that can SSH to both the repo host
# and vps1 (the Mac), e.g.:
#   sh deploy/release.sh <rev>            # defaults: REPO_HOST=ms1, WEB_HOST=vps1
# A release is `git archive` of the site files at <rev> plus a REVISION file,
# unpacked into releases/<UTC time>; `current` is switched last. Roll back by
# pointing `current` at an earlier release.
set -eu
REV=${1:?usage: release.sh <git revision>}
REPO_HOST=${REPO_HOST:-ms1}
REPO_DIR=${REPO_DIR:-code/prompteto}
WEB_HOST=${WEB_HOST:-vps1}
SITE=/home/betanine/sites/prompteto.betanine.dev
STAMP=$(date -u +%Y%m%dT%H%M%SZ)

SHA=$(ssh "$REPO_HOST" "git -C $REPO_DIR rev-parse --verify '$REV^{commit}'")
echo "Releasing $SHA as $STAMP"
ssh "$REPO_HOST" "git -C $REPO_DIR archive --format=tar $SHA index.html assets data" |
  ssh "$WEB_HOST" "set -eu
    mkdir -p $SITE/releases/$STAMP $SITE/acme $SITE/setup
    tar -x -C $SITE/releases/$STAMP
    echo $SHA > $SITE/releases/$STAMP/REVISION
    test -f $SITE/releases/$STAMP/index.html
    ln -sfn $SITE/releases/$STAMP $SITE/current.new && mv -T $SITE/current.new $SITE/current
    echo current: \$(readlink $SITE/current)"
ssh "$REPO_HOST" "git -C $REPO_DIR archive --format=tar $SHA deploy" |
  ssh "$WEB_HOST" "set -eu; tmp=\$(mktemp -d); tar -x -C \$tmp; cp \$tmp/deploy/setup.sh \$tmp/deploy/*.conf $SITE/setup/; chmod 755 $SITE/setup/setup.sh; rm -rf \$tmp"

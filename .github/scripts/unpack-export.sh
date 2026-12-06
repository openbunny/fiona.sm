#!/usr/bin/env bash
set -euo pipefail
if (($# != 3)); then
  echo "usage: unpack-export.sh <tarball> <sha-256> <new-directory>" >&2
  exit 2
fi
tarball=$1
expected=$2
directory=$3
if [[ ! $expected =~ ^[0-9a-f]{64}$ ]]; then
  echo "::error::refusing to unpack $tarball: the release job reported no SHA-256 (got '$expected')" >&2
  exit 2
fi
actual=$(sha256sum -- "$tarball")
actual=${actual%% *}
if [[ $actual != "$expected" ]]; then
  echo "::error::refusing to unpack $tarball: its SHA-256 is $actual, the release job packed $expected" >&2
  exit 1
fi
mkdir -- "$directory"
tar -xf "$tarball" -C "$directory"
echo "$tarball matches $expected; unpacked into $directory"

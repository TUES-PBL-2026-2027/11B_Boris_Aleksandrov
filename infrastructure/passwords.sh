#!/bin/sh
# Creates .env.school with random passwords, once. Git ignores the file.
set -eu
cd "$(dirname "$0")/.."
[ ! -f .env.school ] || exit 0
umask 077
printf 'SCHOOL_DB_PASSWORD=%s\nSTAFF_PASSWORD=%s\n' "$(openssl rand -hex 24)" "$(openssl rand -hex 12)" > .env.school

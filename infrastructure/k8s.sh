#!/bin/sh
# Runs CallNine in a local Kubernetes cluster (kind) on http://localhost:8090.
#   ./infrastructure/k8s.sh up              create the cluster and run this checkout in it
#   ./infrastructure/k8s.sh deploy <tag>    run the images CI published under this tag
#   ./infrastructure/k8s.sh delete          remove the cluster and its database
set -eu
cd "$(dirname "$0")/.."
registry=ghcr.io/tues-pbl-2026-2027/11b_boris_aleksandrov
kube() { kubectl --context kind-callnine -n callnine "$@"; }

deploy() {
    kubectl kustomize k8s | sed "s|\($registry-[a-z]*\):latest|\1:$1|" | kube apply -f -
    for part in statefulset/db deployment/api deployment/web deployment/gateway; do
        kube rollout status "$part" --timeout=300s
    done
    echo "Version $1 is on http://localhost:8090"
}

case "${1:-}" in
up)
    ./infrastructure/passwords.sh
    kind get clusters 2> /dev/null | grep -qx callnine || kind create cluster --config k8s/kind.yaml --wait 120s
    kube apply -f k8s/namespace.yaml
    # The passwords go from the file straight to the cluster, never through the command line or Git.
    grep -E '^(SCHOOL_DB_PASSWORD|STAFF_PASSWORD)=' .env.school \
        | kube create secret generic callnine-secrets --from-env-file=/dev/stdin --dry-run=client -o yaml \
        | kube apply -f -
    # A new tag every time, so Kubernetes sees a change and replaces the pods.
    IMAGE_TAG=dev-$(date +%Y%m%d%H%M%S)
    export IMAGE_TAG
    docker compose --env-file .env.school build api web
    kind load docker-image --name callnine "$registry-api:$IMAGE_TAG" "$registry-web:$IMAGE_TAG"
    deploy "$IMAGE_TAG" ;;
deploy)
    deploy "${2:?Which tag? For example the SHA of a commit on main}" ;;
delete)
    kind delete cluster --name callnine ;;
*)
    echo "Usage: $0 up | deploy <tag> | delete" >&2
    exit 1 ;;
esac
